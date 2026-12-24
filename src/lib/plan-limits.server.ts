import { entitlementsFor, isPlanActive, defaultMediaFilter, type Entitlements } from "@/lib/plan-limits";

export async function loadEntitlements(userId: string): Promise<Entitlements> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const [{ data: sub }, { data: roles }] = await Promise.all([
    supabaseAdmin
      .from("subscriptions")
      .select("plan, trial_ends_at, subscription_ends_at, is_active")
      .eq("user_id", userId)
      .maybeSingle(),
    supabaseAdmin.from("user_roles").select("role").eq("user_id", userId),
  ]);
  const isAdmin = (roles ?? []).some((r: any) => r.role === "admin");
  return entitlementsFor(sub?.plan, isPlanActive(sub, new Date().toISOString()), isAdmin);
}

/** Blank out fields the plan does not unlock (also covers downgrades). */
export function gateRule<T extends Record<string, any>>(rule: T, ent: Entitlements): T {
  const out: Record<string, any> = { ...rule };
  if (!ent.headerFooter) {
    out.header_text = null;
    out.footer_text = null;
  }
  if (!ent.linkReplace) out.replacements = [];
  if (!ent.mediaFilters.includes(out.media_filter ?? "all")) out.media_filter = defaultMediaFilter(ent);
  out.only_video_with_caption = out.media_filter === "video_caption";
  if (!ent.schedule) out.schedule_enabled = false;
  if (!ent.forwardLimit) out.max_forward_count = null;
  if (!ent.delay) out.forward_delay = 0;
  if (!ent.cloneRegex) {
    out.clone_mode = false;
    out.regex_cleaner = false;
    out.regex_replacement = "";
  }
  return out as T;
}
