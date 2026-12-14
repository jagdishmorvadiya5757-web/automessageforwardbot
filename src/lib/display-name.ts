// Name and phone display rules shared by onboarding, Home, Profile and the admin panel.
export const NAME_MIN = 2;
export const NAME_MAX = 40;

/** True when the saved name is a real name: 2-40 characters and not just a phone number. */
export function isRealName(name: string | null | undefined): name is string {
  const n = (name ?? "").trim();
  if (n.length < NAME_MIN || n.length > NAME_MAX) return false;
  return !/^\+?[\d\s().-]+$/.test(n);
}

export function initialOf(name: string | null | undefined): string {
  const n = (name ?? "").trim();
  return isRealName(n) ? n.charAt(0).toUpperCase() : "?";
}

/** "+919274126698" -> "+91 92••• ••698". Keeps the first 2 and last 3 digits of the number. */
export function maskPhone(phone: string | null | undefined): string {
  const digits = (phone ?? "").replace(/\D/g, "");
  if (digits.length < 7) return digits ? "•••" : "";
  const national = digits.length > 10 ? digits.slice(-10) : digits;
  const country = digits.length > 10 ? digits.slice(0, -10) : "";
  const masked = `${national.slice(0, 2)}••• ••${national.slice(-3)}`;
  return country ? `+${country} ${masked}` : masked;
}

/** "+919274126698" -> "+91 92741 26698". */
export function formatPhone(phone: string | null | undefined): string {
  const digits = (phone ?? "").replace(/\D/g, "");
  if (!digits) return "";
  if (digits.length <= 10) return digits;
  const national = digits.slice(-10);
  return `+${digits.slice(0, -10)} ${national.slice(0, 5)} ${national.slice(5)}`;
}
