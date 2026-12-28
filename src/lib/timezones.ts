// Client-safe time zone list and helpers for the saved user time zone.
export const DEFAULT_TIMEZONE = "Asia/Kolkata";

export const TIMEZONES: { value: string; label: string }[] = [
  { value: "Asia/Kolkata", label: "India (IST) — Asia/Kolkata" },
  { value: "Asia/Dubai", label: "Dubai — Asia/Dubai" },
  { value: "Asia/Riyadh", label: "Riyadh — Asia/Riyadh" },
  { value: "Asia/Karachi", label: "Karachi — Asia/Karachi" },
  { value: "Asia/Dhaka", label: "Dhaka — Asia/Dhaka" },
  { value: "Asia/Kathmandu", label: "Kathmandu — Asia/Kathmandu" },
  { value: "Asia/Colombo", label: "Colombo — Asia/Colombo" },
  { value: "Asia/Bangkok", label: "Bangkok — Asia/Bangkok" },
  { value: "Asia/Jakarta", label: "Jakarta — Asia/Jakarta" },
  { value: "Asia/Singapore", label: "Singapore — Asia/Singapore" },
  { value: "Asia/Hong_Kong", label: "Hong Kong — Asia/Hong_Kong" },
  { value: "Asia/Tokyo", label: "Tokyo — Asia/Tokyo" },
  { value: "Australia/Sydney", label: "Sydney — Australia/Sydney" },
  { value: "Europe/London", label: "London — Europe/London" },
  { value: "Europe/Berlin", label: "Berlin — Europe/Berlin" },
  { value: "Europe/Moscow", label: "Moscow — Europe/Moscow" },
  { value: "Europe/Istanbul", label: "Istanbul — Europe/Istanbul" },
  { value: "Africa/Lagos", label: "Lagos — Africa/Lagos" },
  { value: "Africa/Nairobi", label: "Nairobi — Africa/Nairobi" },
  { value: "America/New_York", label: "New York — America/New_York" },
  { value: "America/Chicago", label: "Chicago — America/Chicago" },
  { value: "America/Los_Angeles", label: "Los Angeles — America/Los_Angeles" },
  { value: "America/Sao_Paulo", label: "São Paulo — America/Sao_Paulo" },
  { value: "UTC", label: "UTC" },
];

/** True for any real IANA zone, so every country's zone can be saved. */
export function isKnownTimezone(zone: string): boolean {
  if (!zone || zone.length > 64) return false;
  if (TIMEZONES.some((t) => t.value === zone)) return true;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: zone });
    return /^[A-Za-z_]+(\/[A-Za-z0-9_+-]+)+$/.test(zone);
  } catch {
    return false;
  }
}

/** Common zones first, then every other zone the runtime knows. */
export function allTimezones(): { value: string; label: string }[] {
  const common = new Set(TIMEZONES.map((t) => t.value));
  let names: string[] = [];
  try {
    names = (Intl as unknown as { supportedValuesOf(key: string): string[] }).supportedValuesOf("timeZone");
  } catch {
    names = [];
  }
  return [
    ...TIMEZONES,
    ...names.filter((n) => !common.has(n)).map((n) => ({ value: n, label: n.replace(/_/g, " ") })),
  ];
}

/** "UTC+05:30" style label for a zone at the given moment. */
export function offsetLabel(zone: string, at: Date = new Date()): string {
  const minutes = tzOffsetMinutes(zone, at);
  const abs = Math.abs(minutes);
  const hh = String(Math.floor(abs / 60)).padStart(2, "0");
  const mm = String(abs % 60).padStart(2, "0");
  return `UTC${minutes < 0 ? "-" : "+"}${hh}:${mm}`;
}

/**
 * Offset the worker should use for a rule schedule right now. A saved zone
 * wins so daylight-saving changes apply by themselves; otherwise the offset
 * stored with the rule is kept.
 */
export function liveScheduleOffset(savedZone: string | null | undefined, storedOffset: number, at: Date = new Date()): number {
  if (savedZone && isKnownTimezone(savedZone)) return tzOffsetMinutes(savedZone, at);
  return storedOffset;
}

/** Minutes east of UTC for an IANA zone at the given moment (IST = 330). */
export function tzOffsetMinutes(zone: string, at: Date = new Date()): number {
  try {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: zone,
      hourCycle: "h23",
      year: "numeric",
      month: "numeric",
      day: "numeric",
      hour: "numeric",
      minute: "numeric",
      second: "numeric",
    }).formatToParts(at);
    const n = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
    const asUtc = Date.UTC(n("year"), n("month") - 1, n("day"), n("hour"), n("minute"), n("second"));
    return Math.round((asUtc - Math.floor(at.getTime() / 1000) * 1000) / 60000);
  } catch {
    return -at.getTimezoneOffset();
  }
}
