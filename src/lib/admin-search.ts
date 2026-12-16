/** Admin user search: matches a name, a phone number (digits only) or a public account ID. */
export function matchesUserSearch(
  user: { name: string | null; phone: string | null; publicId: string | null },
  query: string,
): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  if ((user.name ?? "").toLowerCase().includes(q)) return true;
  if ((user.publicId ?? "").toLowerCase().includes(q.replace(/\s/g, ""))) return true;
  const digits = q.replace(/\D/g, "");
  const phoneLike = /^[\d\s+().-]+$/.test(q) && digits.length >= 3;
  return phoneLike && (user.phone ?? "").replace(/\D/g, "").includes(digits);
}
