import { describe, expect, it } from "vitest";
import { assertSelfDeletionAllowed, phoneIdentityHash, trialEligible } from "./account-lifecycle.server";

describe("account lifecycle", () => {
  it("keeps the same identity through delete/rejoin and phone formatting", () => {
    expect(phoneIdentityHash("+91 98765 43210", "test-key")).toBe(phoneIdentityHash("919876543210", "test-key"));
    expect(phoneIdentityHash("+91 98765 43210", "test-key")).toMatch(/^[a-f0-9]{64}$/);
    expect(phoneIdentityHash("+919876543210", "test-key")).not.toBe(phoneIdentityHash("+449876543210", "test-key"));
  });
  it("requires a valid phone and stable signing key", () => {
    expect(() => phoneIdentityHash("bad", "test-key")).toThrow();
    expect(() => phoneIdentityHash("+919876543210", "")).toThrow();
  });
  it("only a genuinely new unused identity is eligible", () => {
    expect(trialEligible(null, false)).toBe(true);
    expect(trialEligible({ trial_used: true }, false)).toBe(false);
    expect(trialEligible(null, true)).toBe(false);
    expect(trialEligible({ trial_used: false }, true)).toBe(false);
  });
  it("protects admins and prevents deletion before billing is resolved", () => {
    expect(() => assertSelfDeletionAllowed(true, false)).toThrow("Admin");
    expect(() => assertSelfDeletionAllowed(false, true)).toThrow("billing");
    expect(() => assertSelfDeletionAllowed(false, false)).not.toThrow();
  });
});