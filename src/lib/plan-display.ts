// Display-only wording for plans. Limits and entitlements stay in plan-limits.ts.
import { ENTITLEMENTS } from "./plan-limits";

export type PlanStatus = "Active" | "Expired";

export function planLabel(plan: string | null | undefined): string {
  if (plan === "pro" || plan === "business") return ENTITLEMENTS[plan].label;
  return "No active plan";
}

export function planStatus(_plan: string | null | undefined, isActive: boolean): PlanStatus {
  return isActive ? "Active" : "Expired";
}

export function planEndDate(sub: { plan: string; subscriptionEndsAt: string | null }): string | null {
  return sub.plan === "pro" || sub.plan === "business" ? sub.subscriptionEndsAt : null;
}
