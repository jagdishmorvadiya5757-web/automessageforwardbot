export type AdminLogFilters = { flood?: boolean; status?: string; before?: string; cursorId?: string; windowEnd?: string };
/** All filters apply before the page cap so successful traffic cannot hide floods. */
export function applyAdminLogFilters<T extends { gte: (...args: any[]) => T; lte: (...args: any[]) => T; ilike: (...args: any[]) => T; or: (...args: any[]) => T; eq: (...args: any[]) => T }>(q: T, data: AdminLogFilters, now = new Date()): T {
  if (data.flood) {
    const end = data.windowEnd ? new Date(data.windowEnd) : now;
    q = q.gte("created_at", new Date(end.getTime() - 86400000).toISOString()).lte("created_at", end.toISOString()).ilike("detail", "%flood%");
  } else if (data.status && ["forwarded", "skipped", "error", "waiting"].includes(data.status)) q = q.eq("status", data.status);
  if (data.before && data.cursorId) q = q.or(`created_at.lt.${data.before},and(created_at.eq.${data.before},id.lt.${data.cursorId})`);
  return q;
}
