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

export function isKnownTimezone(zone: string): boolean {
  return TIMEZONES.some((t) => t.value === zone);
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
