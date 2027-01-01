import { createFileRoute } from "@tanstack/react-router";
import { resolveWorkerUser } from "@/integrations/supabase/worker-auth.server";
import { loadEntitlements, gateRule } from "@/lib/plan-limits.server";
import { liveScheduleOffset } from "@/lib/timezones";

const BASE_RULE_COLUMNS =
  "id, name, source, source_type, destination, destination_type, enabled, include_keywords, exclude_keywords, forwarded_count, max_forward_count, forward_delay";

const SCHEDULE_COLUMNS =
  "schedule_enabled, schedule_start, schedule_end, schedule_days, schedule_tz_offset";

const BACKFILL_COLUMNS =
  "only_video_with_caption, backfill_from, backfill_to, backfill_status, backfill_done_count";

const EXTRA_COLUMNS = "header_text, footer_text, replacements, media_filter";

const COLUMN_SETS = [
  `${BASE_RULE_COLUMNS}, ${SCHEDULE_COLUMNS}, ${BACKFILL_COLUMNS}, ${EXTRA_COLUMNS}, clone_mode, regex_cleaner, regex_replacement`,
  `${BASE_RULE_COLUMNS}, ${SCHEDULE_COLUMNS}, ${BACKFILL_COLUMNS}, ${EXTRA_COLUMNS}`,
  `${BASE_RULE_COLUMNS}, ${SCHEDULE_COLUMNS}, ${BACKFILL_COLUMNS}`,
  `${BASE_RULE_COLUMNS}, ${SCHEDULE_COLUMNS}`,
  BASE_RULE_COLUMNS,
];

const DEFAULTS = {
  schedule_enabled: false,
  schedule_start: null,
  schedule_end: null,
  schedule_days: [] as number[],
  schedule_tz_offset: 0,
  only_video_with_caption: false,
  backfill_from: null,
  backfill_to: null,
  backfill_status: "idle",
  backfill_done_count: 0,
  header_text: null,
  footer_text: null,
  replacements: [] as unknown[],
  media_filter: "all",
  clone_mode: false,
  regex_cleaner: false,
  regex_replacement: "",
};

const isMissingColumn = (message?: string | null) =>
  !!message && message.includes("does not exist");

// GET /api/public/worker/rules — external worker pulls enabled rules for its user.
export const Route = createFileRoute("/api/public/worker/rules")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const auth = await resolveWorkerUser(request);
        if (!auth) return new Response("Unauthorized", { status: 401 });

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const ent = await loadEntitlements(auth.userId);
        // An unpaid account may connect Telegram for sign-in, never forward.
        if (ent.tier === "expired") return Response.json({ rules: [], global_paused: true, watermark: "" });
        // Account-wide settings for the worker; defaults apply until 10_user_settings.sql is run.
        const settings = await supabaseAdmin
          .from("profiles")
          .select("global_paused, timezone" as never)
          .eq("id", auth.userId)
          .maybeSingle();
        const settingsRow = (settings.error ? {} : (settings.data ?? {})) as {
          global_paused?: boolean;
          timezone?: string;
        };
        const { getPlatformPause, getWatermarkText } = await import("@/lib/system.server");
        // The admin's emergency switch pauses every account, on top of the user's own switch.
        const global_paused = settingsRow.global_paused === true || (await getPlatformPause());
        const timezone = settingsRow.timezone || "Asia/Kolkata";
        const watermark = ent.watermark ? await getWatermarkText() : "";
        let lastError = "Failed to load rules";
        for (const columns of COLUMN_SETS) {
          const { data, error } = await supabaseAdmin
            .from("forwarding_rules")
            .select(columns)
            .eq("user_id", auth.userId)
            .eq("enabled", true);
          if (!error) {
            const rules = (data ?? []).map((rule) => {
              const gated = gateRule({ ...DEFAULTS, ...(rule as unknown as Record<string, unknown>) }, ent);
              // Recomputed on every poll so daylight-saving changes need no rule edit.
              gated.schedule_tz_offset = liveScheduleOffset(settingsRow.timezone, Number(gated.schedule_tz_offset) || 0);
              return gated;
            });
            return Response.json({ rules, global_paused, timezone, watermark });
          }
          lastError = error.message;
          if (!isMissingColumn(error.message)) break;
        }
        return new Response(lastError, { status: 500 });
      },
    },
  },
});
