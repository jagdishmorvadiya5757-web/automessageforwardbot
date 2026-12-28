// Server-only helpers for admin tools (settings, audit log, log cleanup).
export const LOG_RETENTION_DAYS = 30;
const CLEANUP_EVERY_MS = 6 * 3600_000;

async function db() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as any;
}

export async function getSetting<T>(key: string, fallback: T): Promise<T> {
  try {
    const { data } = await (await db()).from("app_settings").select("value").eq("key", key).maybeSingle();
    return (data?.value as T) ?? fallback;
  } catch {
    return fallback;
  }
}

export async function setSetting(key: string, value: unknown) {
  const { error } = await (await db())
    .from("app_settings")
    .upsert({ key, value, updated_at: new Date().toISOString() });
  if (error) throw new Error(error.message);
}

export async function logAdminAction(adminId: string, action: string, detail: Record<string, unknown> = {}) {
  try {
    await (await db()).from("admin_audit_log").insert({ admin_id: adminId, action, detail });
  } catch {
    /* audit must never break the action itself */
  }
}

export type Maintenance = { enabled: boolean; message: string };
export const getMaintenance = () =>
  getSetting<Maintenance>("maintenance", { enabled: false, message: "" });

export const MAINTENANCE_WRITE_MESSAGE =
  "Rules are read-only during maintenance. Your forwarding keeps running; please try again shortly.";

/** Blocks rule changes for normal users while maintenance is on. */
export async function assertRulesWritable(isAdmin: boolean) {
  if (isAdmin) return;
  const m = await getMaintenance();
  if (m.enabled) throw new Error(MAINTENANCE_WRITE_MESSAGE);
}

export async function isAdminUser(userId: string): Promise<boolean> {
  try {
    const { data } = await (await db()).from("user_roles").select("role").eq("user_id", userId);
    return (data ?? []).some((r: { role: string }) => r.role === "admin");
  } catch {
    return false;
  }
}

/** Emergency switch: stops forwarding for every account until turned off. */
export const getPlatformPause = async () =>
  (await getSetting<{ enabled?: boolean }>("platform_pause", {})).enabled === true;

/** Credit line added to posts on plans that carry it. */
export async function getWatermarkText(): Promise<string> {
  const { DEFAULT_WATERMARK, WATERMARK_MAX_LENGTH } = await import("./plan-limits");
  const saved = (await getSetting<{ text?: string }>("watermark", {})).text;
  return (typeof saved === "string" && saved.trim() ? saved.trim() : DEFAULT_WATERMARK).slice(0, WATERMARK_MAX_LENGTH);
}

/** Runs log cleanup at most once every 6 hours. Cheap to call often. */
export async function maybeCleanupLogs() {
  try {
    const last = await getSetting<{ at?: string }>("log_cleanup", {});
    if (last.at && Date.now() - new Date(last.at).getTime() < CLEANUP_EVERY_MS) return;
    const client = await db();
    const { data } = await client.rpc("cleanup_old_logs", { _days: LOG_RETENTION_DAYS });
    await setSetting("log_cleanup", { at: new Date().toISOString(), deleted: data ?? 0 });
  } catch {
    /* table may not exist yet */
  }
}
