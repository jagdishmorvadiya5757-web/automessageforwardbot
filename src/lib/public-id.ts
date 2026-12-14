// Human-friendly public account ID: FF- plus 8 characters, without 0, O, 1 and I.
export const PUBLIC_ID_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const PUBLIC_ID_RE = /^FF-[A-HJ-NP-Z2-9]{8}$/;

/** Builds one ID from 8 random bytes (the 32-character alphabet keeps it unbiased). */
export function generatePublicId(bytes: Uint8Array = crypto.getRandomValues(new Uint8Array(8))): string {
  let out = "FF-";
  for (let i = 0; i < 8; i++) {
    out += PUBLIC_ID_ALPHABET[(bytes[i] ?? 0) & 31] ?? "A";
  }
  return out;
}

/** Accepts "ff-7k3q9x2m" or "7K3Q9X2M" as typed by a person; null when it is not an ID. */
export function normalizePublicId(input: string): string | null {
  const raw = input.trim().toUpperCase().replace(/\s+/g, "");
  const candidate = raw.startsWith("FF-") ? raw : `FF-${raw}`;
  return PUBLIC_ID_RE.test(candidate) ? candidate : null;
}
