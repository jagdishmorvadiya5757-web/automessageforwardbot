import { applyAdminLogFilters } from "./admin-log-filters";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/lib/oracle-auth-middleware";
import { normalizePublicId } from "@/lib/public-id";
import { tallyByRule } from "@/lib/activity-tally";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type AdminUserDetail = {
  /** Internal id, used only to address admin actions; never shown on screen. */
  userId: string;
  publicId: string | null;
  name: string | null;
  email: string | null;
  avatarUrl: string | null;
  blocked: boolean;
  joinedAt: string | null;
  globalPaused: boolean;
  timezone: string | null;
  phone: string | null;
  telegramStatus: string;
  plan: string;
  isActive: boolean;
  trialEndsAt: string | null;
  subscriptionEndsAt: string | null;
  credits: number;
  rules: {
    id: string;
    name: string;
    enabled: boolean;
    forwarded: number;
    skipped: number;
    errors: number;
  }[];
  logs: { id: string; status: string; detail: string | null; rule_name: string | null; created_at: string }[];
};

/** Admin: one user's full picture. Accepts a public ID (FF-XXXXXXXX) or an internal id. */
export const getAdminUserDetail = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().trim().min(1).max(64) }).parse(d))
  .handler(async ({ data, context }): Promise<AdminUserDetail | null> => {
    const { assertAdmin } = await import("./admin-guard.server");
    await assertAdmin(context as any);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const db = supabaseAdmin as any;
    const { ensurePublicId, userIdFromPublicId } = await import("./public-id.server");

    let userId: string | null = null;
    if (UUID_RE.test(data.id)) userId = data.id.toLowerCase();
    else {
      const pid = normalizePublicId(data.id);
      userId = pid ? await userIdFromPublicId(db, pid) : null;
    }
    if (!userId) return null;

    const now = new Date().toISOString();
    // select("*") keeps this working while newer profile columns are not migrated yet.
    const [profile, session, sub, wallet, rules, logs, tallyRes] = await Promise.all([
      db.from("profiles").select("*").eq("id", userId).maybeSingle(),
      db.from("telegram_sessions").select("status, phone").eq("user_id", userId).limit(1).maybeSingle(),
      db.from("subscriptions").select("plan, trial_ends_at, subscription_ends_at, is_active").eq("user_id", userId).maybeSingle(),
      db.from("wallets").select("balance").eq("user_id", userId).maybeSingle(),
      db.from("forwarding_rules").select("id, name, source, destination, enabled, forwarded_count").eq("user_id", userId).order("created_at", { ascending: true }),
      db.from("forwarding_logs").select("id, rule_id, status, detail, created_at").eq("user_id", userId).order("created_at", { ascending: false }).limit(50),
      db.from("forwarding_logs").select("rule_id, status").eq("user_id", userId).in("status", ["skipped", "error"]).order("created_at", { ascending: false }).limit(1000),
    ]);
    if (!profile.data && !sub.data) return null;

    const p = (profile.data ?? {}) as Record<string, any>;
    const s = (sub.data ?? null) as Record<string, any> | null;
    let isActive = !!s?.["is_active"];
    if (s?.["plan"] === "pro" || s?.["plan"] === "business")
      isActive = isActive && !!s["subscription_ends_at"] && s["subscription_ends_at"] > now;
    else isActive = false;

    const tally = tallyByRule((tallyRes.data ?? []) as { rule_id: string | null; status: string }[]);
    const ruleList = ((rules.data ?? []) as any[]).map((r) => ({
      id: r.id as string,
      name: (r.name as string | null)?.trim() || `${r.source} → ${r.destination}`,
      enabled: !!r.enabled,
      forwarded: (r.forwarded_count as number | null) ?? 0,
      skipped: tally[r.id]?.skipped ?? 0,
      errors: tally[r.id]?.errors ?? 0,
    }));
    const ruleNames = Object.fromEntries(ruleList.map((r) => [r.id, r.name]));

    return {
      userId,
      publicId: profile.data ? await ensurePublicId(db, userId) : null,
      name: p["display_name"] ?? null,
      email: p["email"] ?? null,
      avatarUrl: p["avatar_url"] ?? null,
      blocked: p["is_blocked"] === true,
      joinedAt: p["created_at"] ?? null,
      globalPaused: p["global_paused"] === true,
      timezone: p["timezone"] ?? null,
      phone: session.data?.phone ?? null,
      telegramStatus: session.data?.status ?? "logged_out",
      plan: s?.["plan"] ?? "expired",
      isActive,
      trialEndsAt: s?.["trial_ends_at"] ?? null,
      subscriptionEndsAt: s?.["subscription_ends_at"] ?? null,
      credits: wallet.data?.balance ?? 0,
      rules: ruleList,
      logs: ((logs.data ?? []) as any[]).map((l) => ({
        id: l.id,
        status: l.status,
        detail: l.detail ?? null,
        rule_name: l.rule_id ? (ruleNames[l.rule_id] ?? null) : null,
        created_at: l.created_at,
      })),
    };
  });

export type AdminLogRow = {
  id: string;
  status: string;
  detail: string | null;
  created_at: string;
  rule_name: string | null;
  user_name: string | null;
  /** Public ID when available; used to open the user's page. */
  user_ref: string;
  user_public_id: string | null;
};

const LOG_STATUSES = ["forwarded", "skipped", "error", "waiting"] as const;

/** Admin: recent forwarding logs across every user, optionally one status. */
export const listAllForwardingLogs = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ status: z.string().max(20).optional(), flood: z.boolean().optional(), before: z.string().datetime().optional(), cursorId: z.string().uuid().optional(), windowEnd: z.string().datetime().optional() }).parse(d ?? {}))
  .handler(async ({ data, context }): Promise<AdminLogRow[]> => {
    const { assertAdmin } = await import("./admin-guard.server");
    await assertAdmin(context as any);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const db = supabaseAdmin as any;

    let q = db
      .from("forwarding_logs")
      .select("id, user_id, rule_id, status, detail, created_at")
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(100);
    q = applyAdminLogFilters(q, data);
    const { data: rows, error } = await q;
    if (error) throw new Error(error.message);
    const list = (rows ?? []) as any[];

    const userIds = [...new Set(list.map((l) => l.user_id as string))];
    const ruleIds = [...new Set(list.map((l) => l.rule_id as string | null).filter(Boolean))] as string[];
    const [profiles, rules] = await Promise.all([
      userIds.length ? db.from("profiles").select("*").in("id", userIds) : { data: [] },
      ruleIds.length ? db.from("forwarding_rules").select("id, name, source, destination").in("id", ruleIds) : { data: [] },
    ]);
    const users = Object.fromEntries(((profiles.data ?? []) as any[]).map((p) => [p.id, p]));
    const ruleNames = Object.fromEntries(
      ((rules.data ?? []) as any[]).map((r) => [r.id, r.name?.trim() || `${r.source} → ${r.destination}`]),
    );

    return list.map((l) => {
      const u = users[l.user_id] as Record<string, any> | undefined;
      const publicId = (u?.["public_id"] as string | null | undefined) ?? null;
      return {
        id: l.id,
        status: l.status,
        detail: l.detail ?? null,
        created_at: l.created_at,
        rule_name: l.rule_id ? (ruleNames[l.rule_id] ?? null) : null,
        user_name: (u?.["display_name"] as string | null | undefined) ?? null,
        user_ref: publicId ?? l.user_id,
        user_public_id: publicId,
      };
    });
  });
