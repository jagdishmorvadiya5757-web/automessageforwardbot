import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/lib/oracle-auth-middleware";
import { z } from "zod";
import { DEFAULT_TIMEZONE, isKnownTimezone } from "@/lib/timezones";
import { isRealName, NAME_MAX, NAME_MIN } from "@/lib/display-name";

export type MyProfile = {
  name: string | null;
  email: string | null;
  avatarUrl: string | null;
  phone: string | null;
  /** Public account ID (FF-XXXXXXXX); null until 11_public_id_and_name.sql has run. */
  publicId: string | null;
};

export const getMyProfile = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<MyProfile> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const userId = (context as any).userId as string;
    let p = await supabaseAdmin
      .from("profiles")
      .select("display_name, email, avatar_url" as never)
      .eq("id", userId)
      .maybeSingle();
    if (p.error) {
      // Columns not migrated yet — fall back to name only.
      p = await supabaseAdmin.from("profiles").select("display_name").eq("id", userId).maybeSingle() as never;
    }
    const row = (p.data ?? {}) as { display_name?: string; email?: string; avatar_url?: string };
    const { data: ses } = await supabaseAdmin
      .from("telegram_sessions")
      .select("phone")
      .eq("user_id", userId)
      .limit(1)
      .maybeSingle();
    let publicId: string | null = null;
    try {
      const { ensurePublicId } = await import("./public-id.server");
      publicId = await ensurePublicId(supabaseAdmin, userId);
    } catch {
      publicId = null;
    }
    return {
      name: row.display_name ?? null,
      email: row.email ?? null,
      avatarUrl: row.avatar_url ?? null,
      phone: (ses as { phone: string | null } | null)?.phone ?? null,
      publicId,
    };
  });

export const updateMyProfile = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        name: z
          .string()
          .trim()
          .refine(isRealName, `Enter your name (${NAME_MIN}-${NAME_MAX} characters, not a phone number)`),
        email: z.string().trim().email().max(255).or(z.literal("")).optional(),
        // Small resized data URL from the browser (max ~300KB).
        avatarUrl: z.string().max(400_000).startsWith("data:image/").or(z.literal("")).nullable().optional(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const userId = (context as any).userId as string;
    const patch: Record<string, unknown> = { id: userId, display_name: data.name };
    if (data.email !== undefined) patch["email"] = data.email || null;
    if (data.avatarUrl !== undefined) patch["avatar_url"] = data.avatarUrl || null;
    let { error } = await supabaseAdmin.from("profiles").upsert(patch as never, { onConflict: "id" });
    if (error && /column|schema cache/i.test(error.message)) {
      // Optional columns not migrated yet: still save the name.
      ({ error } = await supabaseAdmin
        .from("profiles")
        .upsert({ id: userId, display_name: data.name } as never, { onConflict: "id" }));
    }
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/** Returns the set of blocked user IDs; empty if the column is not migrated yet. */
export async function getBlockedUserIds(supabaseAdmin: any): Promise<Set<string>> {
  const { data, error } = await supabaseAdmin.from("profiles").select("id").eq("is_blocked", true);
  if (error) return new Set();
  return new Set((data ?? []).map((r: { id: string }) => r.id));
}

export type MySettings = {
  globalPaused: boolean;
  timezone: string;
};

const SETTINGS_MIGRATION_HINT =
  "This setting needs the latest database update (10_user_settings.sql).";

/** Pause-all switch and saved time zone, stored on the user's own profiles row. */
export const getMySettings = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<MySettings> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const userId = (context as any).userId as string;
    const { data, error } = await supabaseAdmin
      .from("profiles")
      .select("global_paused, timezone" as never)
      .eq("id", userId)
      .maybeSingle();
    // Columns not migrated yet, or no row: behave as "not paused, India time".
    const row = (error ? {} : (data ?? {})) as { global_paused?: boolean; timezone?: string };
    return {
      globalPaused: row.global_paused === true,
      timezone: row.timezone || DEFAULT_TIMEZONE,
    };
  });

export const updateMySettings = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        globalPaused: z.boolean().optional(),
        timezone: z.string().refine(isKnownTimezone, "Unknown time zone").optional(),
      })
      .refine((v) => v.globalPaused !== undefined || v.timezone !== undefined, "Nothing to save")
      .parse(d),
  )
  .handler(async ({ data, context }): Promise<{ ok: true }> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const userId = (context as any).userId as string;
    const patch: Record<string, unknown> = { id: userId };
    if (data.globalPaused !== undefined) patch["global_paused"] = data.globalPaused;
    if (data.timezone !== undefined) patch["timezone"] = data.timezone;
    const { error } = await supabaseAdmin
      .from("profiles")
      .upsert(patch as never, { onConflict: "id" });
    if (error) {
      throw new Error(/column|schema cache/i.test(error.message) ? SETTINGS_MIGRATION_HINT : error.message);
    }
    return { ok: true };
  });
