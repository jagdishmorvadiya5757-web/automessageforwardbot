import { describe, expect, it } from "vitest";
import { featureLocked, featuresOfRule, keepSelected, toggleFeature } from "./rule-features";
import { DEFAULT_WATERMARK, ENTITLEMENTS, entitlementsFor, isPlanActive } from "./plan-limits";
import { gateRule } from "./plan-limits.server";

const saved = {
  include_keywords: ["btc"], exclude_keywords: [], max_forward_count: 50, forward_delay: 2,
  schedule_enabled: false, backfill_from: null, header_text: "Hi", footer_text: null, replacements: [],
};
const typed = {
  include_keywords: ["btc"], exclude_keywords: ["ad"], max_forward_count: 50, forward_delay: 2, schedule_enabled: true,
  header_text: "Hi", footer_text: "Bye", replacements: [{ from: "a", to: "b" }], run_backfill: false, backfill_from: null, backfill_to: null,
};

describe("optional rule features", () => {
  it("editing a rule shows the features it already has", () =>
    expect(featuresOfRule(saved)).toEqual(["allow", "limit", "delay", "header"]));
  it("adding a new feature keeps the old ones", () =>
    expect(toggleFeature(featuresOfRule(saved), "block")).toEqual(["allow", "limit", "delay", "header", "block"]));
  it("the same feature cannot be added twice", () => expect(toggleFeature(["allow"], "allow")).toEqual([]));
  it("saving keeps chosen settings and clears the rest", () => {
    const out = keepSelected(typed, ["allow", "header"]);
    expect(out.include_keywords).toEqual(["btc"]);
    expect(out.header_text).toBe("Hi");
    expect(out.exclude_keywords).toEqual([]);
    expect(out.max_forward_count).toBeNull();
    expect(out.forward_delay).toBe(0);
    expect(out.schedule_enabled).toBe(false);
    expect(out.replacements).toEqual([]);
  });
  it("no feature chosen means basic forwarding", () =>
    expect(keepSelected(typed, [])).toMatchObject({ include_keywords: [], exclude_keywords: [], max_forward_count: null, forward_delay: 0 }));
});

describe("plan locks", () => {
  it("Premium: 10 rules, 50k posts a month, allow and block words only", () => {
    const p = ENTITLEMENTS.pro;
    expect([p.maxRules, p.monthlyForwards, p.price]).toEqual([10, 50_000, "₹99"]);
    expect(featureLocked("allow", p)).toBe(false);
    expect(featureLocked("block", p)).toBe(false);
    for (const k of ["limit", "delay", "schedule", "history", "header", "links"] as const) expect(featureLocked(k, p)).toBe(true);
  });
  it("Premium forwards text-only or photo-only posts", () => expect(ENTITLEMENTS.pro.mediaFilters).toEqual(["text", "photo"]));
  it("Premium Pro: 30 rules, 150k posts a month, every feature and filter", () => {
    const b = ENTITLEMENTS.business;
    expect([b.maxRules, b.monthlyForwards, b.price]).toEqual([30, 150_000, "₹249"]);
    for (const k of ["limit", "delay", "schedule", "history", "header", "links"] as const) expect(featureLocked(k, b)).toBe(false);
    expect(b.mediaFilters).toContain("all");
    expect(b.mediaFilters).toContain("video");
  });
  it("clone and username cleaner stay admin-only for now", () => {
    expect(ENTITLEMENTS.pro.cloneRegex).toBe(false);
    expect(ENTITLEMENTS.business.cloneRegex).toBe(false);
    expect(ENTITLEMENTS.admin.cloneRegex).toBe(true);
  });
  it("there is no free trial", () => {
    const future = "2999-01-01T00:00:00Z";
    expect(isPlanActive({ plan: "trial", is_active: true, subscription_ends_at: future }, "2026-12-24T00:00:00Z")).toBe(false);
    expect(entitlementsFor("trial", true, false).tier).toBe("expired");
    expect(isPlanActive({ plan: "pro", is_active: true, subscription_ends_at: future }, "2026-12-24T00:00:00Z")).toBe(true);
    expect(isPlanActive({ plan: "pro", is_active: true, subscription_ends_at: "2026-01-01T00:00:00Z" }, "2026-12-24T00:00:00Z")).toBe(false);
  });
  it("the server strips settings Premium does not include", () => {
    const out = gateRule({ media_filter: "all", max_forward_count: 5, forward_delay: 3, header_text: "x", footer_text: "y",
      replacements: [{ from: "a", to: "b" }], schedule_enabled: true, clone_mode: true, regex_cleaner: true, regex_replacement: "@me" }, ENTITLEMENTS.pro);
    expect(out).toMatchObject({ media_filter: "text", max_forward_count: null, forward_delay: 0, header_text: null, footer_text: null,
      replacements: [], schedule_enabled: false, clone_mode: false, regex_cleaner: false });
  });
  it("the server keeps every setting on Premium Pro except clone", () => {
    const out = gateRule({ media_filter: "video", max_forward_count: 5, forward_delay: 3, header_text: "x", schedule_enabled: true, clone_mode: true }, ENTITLEMENTS.business);
    expect(out).toMatchObject({ media_filter: "video", max_forward_count: 5, forward_delay: 3, header_text: "x", schedule_enabled: true, clone_mode: false });
  });
});

it('only Premium posts have the website watermark', () => {
  expect(ENTITLEMENTS.pro.watermark).toBe(true);
  expect(ENTITLEMENTS.business.watermark).toBe(false);
  expect(ENTITLEMENTS.admin.watermark).toBe(false);
  expect(ENTITLEMENTS.expired.watermark).toBe(false);
});

it("uses the owner's EaseMyChannel credit line", () => { expect(DEFAULT_WATERMARK).toBe("⚡ Forwarded via EaseMyChannel"); });
