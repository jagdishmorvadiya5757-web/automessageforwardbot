import { createHmac } from "node:crypto";

export function phoneIdentityHash(phone: string, secret: string): string {
  const digits = phone.replace(/\D/g, "");
  if (!/^[1-9]\d{6,14}$/.test(digits) || !secret) throw new Error("Could not verify account identity.");
  return createHmac("sha256", secret).update(`easemychannel:trial:v1:${digits}`).digest("hex");
}

export function trialEligible(history: { trial_used?: boolean } | null, previousCustomer: boolean): boolean {
  return !previousCustomer && history?.trial_used !== true;
}

export function assertSelfDeletionAllowed(isAdmin: boolean, activePaid: boolean): void {
  if (isAdmin) throw new Error("Admin accounts cannot be deleted from the user panel.");
  if (activePaid) throw new Error("Your paid plan is still active. Contact support to stop any billing before deleting your account.");
}

export async function assertAccountNotDeleted(userId: string): Promise<void> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await (supabaseAdmin as any).from("deleted_accounts").select("user_id").eq("user_id", userId).maybeSingle();
  if (data) throw new Error("This account was deleted. Please start a new sign-in.");
  if (error && !["42P01", "PGRST205"].includes(error.code)) throw new Error("Could not verify account access.");
}