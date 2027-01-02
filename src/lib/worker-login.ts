import { z } from "zod";

export const loginStatusSchema = z.object({
  status: z.enum(["logged_out", "code_requested", "awaiting_code", "password_needed", "logged_in", "error"]),
  detail: z.string().max(500).nullable().optional(),
  pending_action: z.string().max(50).nullable().optional(),
  phone_code_hash: z.string().max(500).nullable().optional(),
});

const LOGIN_ACTIONS = new Set(["request_code", "submit_code", "submit_password", "send_web_code", "logout"]);
const LOGIN_STATES = new Set(["code_requested", "awaiting_code", "password_needed", "error"]);
export function shouldServicePendingLogin(active: boolean, action: string | null,
  state?: { status: string; updated_at: string }, now = Date.now()): boolean {
  if (active) return true;
  // Keep the same Telegram auth key alive during code/2FA entry. It must not
  // be reaped simply because the worker consumed and cleared pending_action.
  if (state && !(Date.parse(state.updated_at) >= now - 15 * 60_000)) return false;
  return LOGIN_ACTIONS.has(action ?? "") || !!(state && LOGIN_STATES.has(state.status));
}