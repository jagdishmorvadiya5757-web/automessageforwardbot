import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/lib/oracle-auth-middleware";
import { z } from "zod";
import { tallyByRule } from "@/lib/activity-tally";

export type LogRow = {
  id: string;
  rule_id: string | null;
  source_msg_ref: string | null;
  status: "forwarded" | "skipped" | "error";
  detail: string | null;
  created_at: string;
};

export const listLogs = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<LogRow[]> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin
      .from("forwarding_logs")
      .select("id, rule_id, source_msg_ref, status, detail, created_at")
      .eq("user_id", context.userId)
      .order("created_at", { ascending: false })
      .limit(200);
    if (error) throw new Error(error.message);
    return (data ?? []) as LogRow[];
  });

export type ActivityRule = {
  id: string;
  name: string;
  enabled: boolean;
  forwarded: number;
  skipped: number;
  errors: number;
};

export type ActivityLog = LogRow & { rule_name: string | null };

export type MyActivity = {
  rules: ActivityRule[];
  logs: ActivityLog[];
  /** True when more skipped/error entries exist than were counted. */
  countsCapped: boolean;
};

const COUNT_CAP = 1000;

/** The signed-in user's own rules with counters, and recent log entries (optionally one rule). */
export const getMyActivity = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ ruleId: z.string().uuid().optional() }).parse(d ?? {}))
  .handler(async ({ data, context }): Promise<MyActivity> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const uid = context.userId;
    let logsQ = supabaseAdmin
      .from("forwarding_logs")
      .select("id, rule_id, source_msg_ref, status, detail, created_at")
      .eq("user_id", uid)
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(200);
    if (data.ruleId) logsQ = logsQ.eq("rule_id", data.ruleId);

    const [rulesRes, logsRes, tallyRes] = await Promise.all([
      supabaseAdmin
        .from("forwarding_rules")
        .select("id, name, source, destination, enabled, forwarded_count")
        .eq("user_id", uid)
        .order("created_at", { ascending: true }),
      logsQ,
      supabaseAdmin
        .from("forwarding_logs")
        .select("rule_id, status")
        .eq("user_id", uid)
        .in("status", ["skipped", "error"])
        .order("created_at", { ascending: false })
        .limit(COUNT_CAP),
    ]);
    if (rulesRes.error) throw new Error(rulesRes.error.message);
    if (logsRes.error) throw new Error(logsRes.error.message);
    if (tallyRes.error) throw new Error(tallyRes.error.message);

    const tallyRows = (tallyRes.data ?? []) as { rule_id: string | null; status: string }[];
    const tally = tallyByRule(tallyRows);
    const rules: ActivityRule[] = (rulesRes.data ?? []).map((r) => ({
      id: r.id,
      name: r.name?.trim() || `${r.source} → ${r.destination}`,
      enabled: r.enabled,
      forwarded: r.forwarded_count ?? 0,
      skipped: tally[r.id]?.skipped ?? 0,
      errors: tally[r.id]?.errors ?? 0,
    }));
    const names = Object.fromEntries(rules.map((r) => [r.id, r.name]));
    return {
      rules,
      logs: ((logsRes.data ?? []) as LogRow[]).map((l) => ({
        ...l,
        rule_name: l.rule_id ? (names[l.rule_id] ?? null) : null,
      })),
      countsCapped: tallyRows.length >= COUNT_CAP,
    };
  });
