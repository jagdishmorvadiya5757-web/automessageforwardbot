import { z } from "zod";

export const loginStatusSchema = z.object({
  status: z.enum(["logged_out", "code_requested", "awaiting_code", "password_needed", "logged_in", "error"]),
  detail: z.string().max(500).nullable().optional(),
  pending_action: z.string().max(50).nullable().optional(),
  phone_code_hash: z.string().max(500).nullable().optional(),
});

const LOGIN_ACTIONS = new Set(["request_code", "submit_code", "submit_password", "send_web_code", "logout"]);
export function shouldServicePendingLogin(active: boolean, action: string | null): boolean {
  return active || LOGIN_ACTIONS.has(action ?? "");
}