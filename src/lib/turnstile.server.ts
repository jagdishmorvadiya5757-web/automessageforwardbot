import { z } from "zod";

const resultSchema = z.object({ success: z.boolean(), hostname: z.string().optional(), action: z.string().optional() });
export function acceptedTurnstileResult(value: unknown, hosts: string[]): boolean {
  const result = resultSchema.safeParse(value);
  return !!(result.success && result.data.success && result.data.action === "phone_login"
    && result.data.hostname && hosts.includes(result.data.hostname));
}

export async function verifyPhoneChallenge(token: string | undefined): Promise<void> {
  const site = process.env["TURNSTILE_SITE_KEY"];
  const secret = process.env["TURNSTILE_SECRET_KEY"];
  // Owner has not configured protection yet: preserve the existing login.
  // A partially configured widget must fail closed, never silently bypass it.
  if (!site && !secret) return;
  if (!site || !secret) throw new Error("Security check is not configured. Please contact support.");
  if (!token) throw new Error("Complete the security check before requesting a code.");
  const hosts = (process.env["TURNSTILE_ALLOWED_HOSTS"] ||
    "automessageforwardbot.lovable.app,id-preview--204f9241-6b8e-49b4-857b-d4d169778e2a.lovable.app,localhost,127.0.0.1")
    .split(",").map(v => v.trim()).filter(Boolean);
  try {
    const response = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ secret, response: token }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok || !acceptedTurnstileResult(await response.json(), hosts)) {
      throw new Error("Challenge rejected");
    }
  } catch {
    throw new Error("Security check failed or expired. Complete a new check and try again.");
  }
}