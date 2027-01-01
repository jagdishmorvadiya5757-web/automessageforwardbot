import { resolveWorkerUser as resolveToken } from "@/integrations/supabase/worker-auth.server";
import { assertAccountNotDeleted } from "./account-lifecycle.server";

export async function resolveWorkerUser(request: Request, options?: { requireUserId?: boolean }) {
  const auth = await resolveToken(request, options);
  if (!auth?.userId) return auth;
  try { await assertAccountNotDeleted(auth.userId); } catch { return null; }
  return auth;
}