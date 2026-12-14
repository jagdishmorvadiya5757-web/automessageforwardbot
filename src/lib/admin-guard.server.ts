/**
 * Server-side admin check shared by admin server functions: the caller must hold the
 * admin role in user_roles (has_role). Never rely on what the browser shows or hides.
 */
export async function assertAdmin(context: { supabase: any; userId: string }): Promise<void> {
  const { data, error } = await context.supabase.rpc("has_role", {
    _user_id: context.userId,
    _role: "admin",
  });
  if (error || !data) throw new Error("Admin access required");
}
