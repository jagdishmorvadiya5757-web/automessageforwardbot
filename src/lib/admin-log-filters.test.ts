import { describe, expect, it } from "vitest";
import { applyAdminLogFilters } from "./admin-log-filters";
function query() { const calls: unknown[][] = []; const q = { gte: (...a: unknown[]) => { calls.push(["gte", ...a]); return q; }, lte: (...a: unknown[]) => { calls.push(["lte", ...a]); return q; }, ilike: (...a: unknown[]) => { calls.push(["ilike", ...a]); return q; }, or: (...a: unknown[]) => { calls.push(["or", ...a]); return q; }, eq: (...a: unknown[]) => { calls.push(["eq", ...a]); return q; } }; return { q, calls }; }
describe("admin flood logs", () => {
  it("filters a full 24 hours on the server without limiting to waiting status", () => {
    const { q, calls } = query(); applyAdminLogFilters(q, { flood: true, status: "forwarded" }, new Date("2026-12-25T08:00:00Z"));
    expect(calls).toEqual([["gte", "created_at", "2026-12-24T08:00:00.000Z"], ["lte", "created_at", "2026-12-25T08:00:00.000Z"], ["ilike", "detail", "%flood%"]]);
  });
  it("older pages keep the same window and use the id when timestamps tie", () => {
    const { q, calls } = query(); applyAdminLogFilters(q, { flood: true, windowEnd: "2026-12-25T08:00:00Z", before: "2026-12-25T07:00:00Z", cursorId: "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa" }, new Date("2026-12-25T09:00:00Z"));
    expect(calls[1]).toEqual(["lte", "created_at", "2026-12-25T08:00:00.000Z"]);
    expect(calls[3]).toEqual(["or", "created_at.lt.2026-12-25T07:00:00Z,and(created_at.eq.2026-12-25T07:00:00Z,id.lt.aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa)"]);
  });
});
