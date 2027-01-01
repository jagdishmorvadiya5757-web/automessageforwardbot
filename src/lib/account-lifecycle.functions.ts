import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "./oracle-auth-middleware";

export const deleteMyAccount = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator(d => z.object({ confirmation: z.literal("DELETE") }).parse(d))
  .handler(async ({ context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { phoneIdentityHash, assertSelfDeletionAllowed } = await import("./account-lifecycle.server");
    const { isPlanActive } = await import("./plan-limits");
    const { data: admin, error: roleError } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (roleError) throw new Error("Could not verify account permissions.");
    const { data: sub, error: subError } = await supabaseAdmin.from("subscriptions")
      .select("plan,is_active,subscription_ends_at").eq("user_id", context.userId).maybeSingle();
    if (subError) throw new Error("Could not verify billing. Please try again.");
    assertSelfDeletionAllowed(!!admin, isPlanActive(sub, new Date().toISOString()));
    const phone = typeof context.claims["phone"] === "string" ? context.claims["phone"] : "";
    const hash = phoneIdentityHash(phone, process.env["ORACLE_JWT_SECRET"] || "");
    const { error } = await (supabaseAdmin as any).rpc("delete_user_account_self", { _target: context.userId, _identity_hash: hash });
    if (error) {
      console.error("Account deletion failed", error.code);
      throw new Error("Account deletion is unavailable or billing is still active. Contact support; Oracle SQL 15 is required.");
    }
    return { ok: true };
  });

// Eligibility foundation only. Does not create a mandate or grant free access.
export const getMyTrialEligibility = createServerFn({ method: "GET" }).middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { phoneIdentityHash, trialEligible } = await import("./account-lifecycle.server");
    const phone = typeof context.claims["phone"] === "string" ? context.claims["phone"] : "";
    const hash = phoneIdentityHash(phone, process.env["ORACLE_JWT_SECRET"] || "");
    const db = supabaseAdmin as any;
    const { data: history, error } = await db.from("trial_identity_history").select("trial_used").eq("identity_hash", hash).maybeSingle();
    if (error) return { eligible: false, configured: false };
    const digits = phone.replace(/\D/g, "");
    const { count, error: paymentError } = await db.from("payment_events").select("id", { count: "exact", head: true })
      .in("phone", [phone, digits, `+${digits}`]).eq("status", "activated");
    if (paymentError) return { eligible: false, configured: false };
    return { eligible: trialEligible(history, (count ?? 0) > 0), configured: true };
  });