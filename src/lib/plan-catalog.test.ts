import { expect, it } from "vitest";
import { PLAN_CATALOG, matchingPaymentLink } from "./plan-catalog";
it("uses the owner's confirmed monthly and yearly prices", () => { expect(PLAN_CATALOG.map(p => p.price)).toEqual(["₹99", "₹249", "₹999", "₹2,499"]); });
it("never attaches an old ₹319 payment link to the ₹249 offer", () => {
 const p = PLAN_CATALOG[1]!;
 expect(matchingPaymentLink({ price: "₹319", plan: "business", duration_days: 30, payment_link: "https://example.com/old" }, p)).toBeNull();
 expect(matchingPaymentLink({ price: "₹249", plan: "business", duration_days: 30, payment_link: "https://example.com/current" }, p)).toBe("https://example.com/current");
});
