import { generatePublicId } from "./public-id";

/**
 * Returns the user's public ID, creating one (with collision retry) when missing.
 * Returns null while the public_id column is not migrated yet (11_public_id_and_name.sql).
 */
export async function ensurePublicId(db: any, userId: string): Promise<string | null> {
  const read = async (): Promise<{ ok: boolean; id: string | null; exists: boolean }> => {
    const { data, error } = await db.from("profiles").select("public_id").eq("id", userId).maybeSingle();
    if (error) return { ok: false, id: null, exists: false };
    return { ok: true, id: (data?.public_id as string | null) ?? null, exists: !!data };
  };

  let cur = await read();
  if (!cur.ok) return null;
  if (cur.id) return cur.id;

  for (let attempt = 0; attempt < 6; attempt++) {
    const candidate = generatePublicId();
    const res = cur.exists
      ? await db.from("profiles").update({ public_id: candidate }).eq("id", userId).is("public_id", null)
      : await db.from("profiles").insert({ id: userId, public_id: candidate });
    if (res.error && res.error.code !== "23505") return null;
    // On a unique clash (or a parallel request winning), re-read and try again if still empty.
    cur = await read();
    if (!cur.ok) return null;
    if (cur.id) return cur.id;
  }
  return null;
}

/** Resolves a public ID to the internal user id; null when unknown or not migrated. */
export async function userIdFromPublicId(db: any, publicId: string): Promise<string | null> {
  const { data, error } = await db.from("profiles").select("id").eq("public_id", publicId).maybeSingle();
  if (error) return null;
  return (data?.id as string | undefined) ?? null;
}
