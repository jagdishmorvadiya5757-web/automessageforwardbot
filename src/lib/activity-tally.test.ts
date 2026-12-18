import { describe, expect, it } from "vitest";
import { tallyByRule } from "./activity-tally";

describe("per-rule activity counters", () => {
  it("counts skipped and errors for each rule without mixing users' rules or forwarded rows", () => {
    expect(tallyByRule([
      { rule_id: "a", status: "skipped" }, { rule_id: "a", status: "skipped" },
      { rule_id: "a", status: "error" }, { rule_id: "a", status: "forwarded" },
      { rule_id: "b", status: "error" }, { rule_id: null, status: "error" },
    ])).toEqual({ a: { skipped: 2, errors: 1 }, b: { skipped: 0, errors: 1 } });
  });
});
