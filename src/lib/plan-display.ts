// Display-only wording for plans. Limits and entitlements stay in plan-limits.ts.
import { ENTITLEMENTS } from "./plan-limits";

export type PlanStatus = "Active" | "Trial" | "Expired";

export function planLabel(plan: string | null | undefined): string {
  if (plan === "trial" || plan === "pro" || plan === "business") return ENTITLEMENTS[plan].label;
  return "No active plan";
}

export function planStatus(plan: string | null | undefined, isActive: boolean): PlanStatus {
  if (!isActive) return "Expired";
  return plan === "trial" ? "Trial" : "Active";
}

export function planEndDate(sub: {
  plan: string;
  trialEndsAt: string | null;
  subscriptionEndsAt: string | null;
}): string | null {
  return sub.plan === "trial" ? sub.trialEndsAt : (sub.subscriptionEndsAt ?? sub.trialEndsAt);
}
