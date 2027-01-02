import { describe, expect, it } from "vitest";
import { loginStatusSchema, shouldServicePendingLogin } from "./worker-login";
import { ENTITLEMENTS } from "./plan-limits";
import { gateRule } from "./plan-limits.server";

describe("worker sign-in", () => {
  it("handles new unpaid numbers and every login step", () => {
    for (const action of ["request_code", "submit_code", "submit_password", "send_web_code", "logout"]) {
      expect(shouldServicePendingLogin(false, action)).toBe(true);
    }
  });
  it("does not give unpaid idle/sync accounts forwarding access", () => {
    expect(shouldServicePendingLogin(false, "sync_channels")).toBe(false);
    expect(shouldServicePendingLogin(false, null)).toBe(false);
  });
  it("keeps unpaid code and 2FA entry alive after pending_action is cleared", () => {
    const now = Date.parse("2026-12-31T12:00:00Z");
    for (const status of ["awaiting_code", "password_needed"]) {
      expect(shouldServicePendingLogin(false, null, { status, updated_at: "2026-12-31T11:59:00Z" }, now)).toBe(true);
      expect(shouldServicePendingLogin(false, null, { status, updated_at: "2026-12-31T11:30:00Z" }, now)).toBe(false);
    }
  });
  it("accepts the worker's null detail without loosening other validation", () => {
    expect(loginStatusSchema.safeParse({ status: "logged_in", detail: null }).success).toBe(true);
    expect(loginStatusSchema.safeParse({ status: "logged_in", detail: 42 }).success).toBe(false);
    expect(loginStatusSchema.safeParse({ status: "logged_in", detail: "x".repeat(501) }).success).toBe(false);
  });
});

describe("admin-only Clone and Regex", () => {
  const input = { clone_mode: true, regex_cleaner: true, regex_replacement: "@mine" };
  it("strips direct requests from both paid plans", () => {
    for (const ent of [ENTITLEMENTS.pro, ENTITLEMENTS.business]) {
      expect(gateRule(input, ent)).toMatchObject({ clone_mode: false, regex_cleaner: false, regex_replacement: "" });
    }
  });
  it("retains admin testing", () => expect(gateRule(input, ENTITLEMENTS.admin)).toMatchObject(input));
});