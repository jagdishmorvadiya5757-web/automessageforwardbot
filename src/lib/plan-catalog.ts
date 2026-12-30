// Display catalogue only; entitlements remain in plan-limits.ts.
export const PLAN_CATALOG = [
  { slug: "premium-monthly", name: "Premium", price: "₹99", period: "per month", duration_days: 30, plan: "pro" as const, sort_order: 1, perks: ["10 forwarding rules", "Allow / block words", "Text-only or photo-only filter", "Posts end with a short EaseMyChannel credit line"] },
  { slug: "premium-pro-monthly", name: "Premium Pro", price: "₹249", period: "per month", duration_days: 30, plan: "business" as const, sort_order: 2, perks: ["30 forwarding rules", "No EaseMyChannel credit line on posts", "All media filters", "Delay & auto-stop", "Header / footer & link replace", "Schedule & history", "Priority support"] },
  { slug: "premium-yearly", name: "Premium Yearly", price: "₹999", period: "per year", duration_days: 365, plan: "pro" as const, sort_order: 3, perks: ["All Premium features", "10 forwarding rules", "365 days"] },
  { slug: "premium-pro-yearly", name: "Premium Pro Yearly", price: "₹2,499", period: "per year", duration_days: 365, plan: "business" as const, sort_order: 4, perks: ["All Premium Pro features", "30 forwarding rules", "365 days"] },
];
export function matchingPaymentLink(row: { price: string; duration_days: number; plan: string; payment_link: string | null } | undefined, expected: { price: string; duration_days: number; plan: string }): string | null {
  if (!row || row.price.replace(/[^\d]/g, "") !== expected.price.replace(/[^\d]/g, "") || row.plan !== expected.plan || row.duration_days !== expected.duration_days) return null;
  return row.payment_link;
}
