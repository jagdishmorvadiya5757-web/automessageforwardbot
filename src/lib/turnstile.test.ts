import { afterEach, describe, expect, it, vi } from "vitest";
import { acceptedTurnstileResult, verifyPhoneChallenge } from "./turnstile.server";

afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });
describe("phone security challenge", () => {
  it("requires success, matching action and an allowed host", () => {
    const good = { success: true, hostname: "example.com", action: "phone_login" };
    expect(acceptedTurnstileResult(good, ["example.com"])).toBe(true);
    expect(acceptedTurnstileResult({ ...good, success: false }, ["example.com"])).toBe(false);
    expect(acceptedTurnstileResult({ ...good, action: "other" }, ["example.com"])).toBe(false);
    expect(acceptedTurnstileResult(good, ["other.com"])).toBe(false);
  });
  it("requires a token when configured; partial configuration cannot bypass", async () => {
    vi.stubEnv("TURNSTILE_SITE_KEY", "site"); vi.stubEnv("TURNSTILE_SECRET_KEY", "secret");
    await expect(verifyPhoneChallenge(undefined)).rejects.toThrow("Complete");
    vi.stubEnv("TURNSTILE_SECRET_KEY", "");
    await expect(verifyPhoneChallenge("token")).rejects.toThrow("not configured");
  });
  it("calls siteverify and rejects a replayed or expired token", async () => {
    vi.stubEnv("TURNSTILE_SITE_KEY", "site"); vi.stubEnv("TURNSTILE_SECRET_KEY", "secret");
    const call = vi.fn().mockResolvedValue(new Response(JSON.stringify({ success: false })));
    vi.stubGlobal("fetch", call);
    await expect(verifyPhoneChallenge("expired")).rejects.toThrow("expired");
    expect(call.mock.calls[0]?.[0]).toBe("https://challenges.cloudflare.com/turnstile/v0/siteverify");
  });
  it("fails closed on provider timeout/error", async () => {
    vi.stubEnv("TURNSTILE_SITE_KEY", "site"); vi.stubEnv("TURNSTILE_SECRET_KEY", "secret");
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("timeout")));
    await expect(verifyPhoneChallenge("token")).rejects.toThrow("failed");
  });
});