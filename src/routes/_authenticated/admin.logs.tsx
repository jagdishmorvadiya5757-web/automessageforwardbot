import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { listAllForwardingLogs } from "@/lib/admin.functions";
import { pageHead } from "@/lib/page-head";
import { AuditCard, LogCleanupCard, AdminSetupNotice } from "@/components/admin/AdminTools";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/_authenticated/admin/logs")({
  validateSearch: (s: Record<string, unknown>): { status?: string; view?: string; before?: string; cursorId?: string; windowEnd?: string } => Object.fromEntries(["status", "view", "before", "cursorId", "windowEnd"].flatMap(k => typeof s[k] === "string" ? [[k, s[k]]] : [])),
  head: () => pageHead("Forwarding logs & audit", "Review forwarding results, flood limits from the last 24 hours and admin actions."),
  component: AdminLogsPage,
});
function AdminLogsPage() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const flood = search.view === "flood";
  const safeStatus = search.status && ["forwarded", "skipped", "error", "waiting"].includes(search.status) ? search.status : "";
  const fn = useServerFn(listAllForwardingLogs);
  const q = useQuery({ queryKey: ["admin-forwarding-logs", search], queryFn: () => fn({ data: {
    ...(safeStatus && !flood ? { status: safeStatus } : {}), flood,
    ...(search.before && search.cursorId ? { before: search.before, cursorId: search.cursorId } : {}),
    ...(search.windowEnd ? { windowEnd: search.windowEnd } : {}),
  } }), refetchInterval: search.before ? false : 30000, retry: false });
  const last = q.data?.at(-1);
  function openView(value: boolean) { navigate({ to: ".", search: value ? { view: "flood", windowEnd: new Date().toISOString() } : {}, resetScroll: false }); }
  return <div className="space-y-5">
    <div><h1 className="text-2xl font-semibold">Forwarding logs &amp; audit</h1><p className="text-sm text-muted-foreground">100 results per page. First page refreshes every 30 seconds.</p></div>
    <div className="flex flex-wrap gap-2"><Button variant={!flood ? "default" : "outline"} onClick={() => openView(false)}>All forwarding logs</Button><Button variant={flood ? "default" : "outline"} onClick={() => openView(true)}>Flood limit · Last 24 hours</Button></div>
    {flood ? <Card><CardContent className="space-y-2 p-4"><h2 className="font-semibold">Flood limits in the last 24 hours</h2><p className="text-sm text-muted-foreground">Telegram flood warnings only, across all users. Older pages stay in the same 24-hour window. Deleted or unrecorded logs cannot be recovered.</p><Button size="sm" variant="outline" onClick={() => openView(true)}>Refresh 24-hour window</Button></CardContent></Card> :
      <div className="space-y-1.5"><Label htmlFor="admin-log-status">Status</Label><select id="admin-log-status" className="h-10 w-full rounded-lg border bg-card px-3 text-sm sm:max-w-xs" value={safeStatus} onChange={e => navigate({ to: ".", search: e.target.value ? { status: e.target.value } : {}, resetScroll: false })}><option value="">All statuses</option><option value="forwarded">Forwarded</option><option value="skipped">Skipped</option><option value="error">Errors</option><option value="waiting">Waiting</option></select></div>}
    {q.isPending && <p className="text-sm text-muted-foreground">Loading logs…</p>}
    {q.isError && <p role="alert" className="text-sm text-destructive">Could not load logs. <button className="underline" onClick={() => q.refetch()}>Retry</button></p>}
    {q.data?.length === 0 && <Card><CardContent className="p-5 text-sm text-muted-foreground">{flood ? "No recorded flood limits in this window on this page." : "No matching forwarding logs."}</CardContent></Card>}
    {q.data?.map(l => <Card key={l.id}><CardContent className="space-y-2 p-3"><div className="flex flex-wrap items-center gap-2 text-xs"><Badge variant={l.status === "error" ? "destructive" : "secondary"}>{l.status}</Badge><Link className="font-medium text-primary underline" to="/admin/users/$id" params={{ id: l.user_ref }}>{l.user_public_id ?? l.user_name ?? "Account"}</Link><span>{l.rule_name ?? "Deleted rule"}</span><time className="text-muted-foreground">{new Date(l.created_at).toLocaleString()}</time></div><p className="break-words text-sm">{l.detail ?? "—"}</p></CardContent></Card>)}
    <div className="flex flex-wrap gap-2">{search.before && <Button variant="outline" onClick={() => navigate({ to: ".", search: { ...(flood ? { view: "flood", windowEnd: search.windowEnd } : safeStatus ? { status: safeStatus } : {}) }, resetScroll: false })}>Newest results</Button>}
    {last && <Button variant="outline" disabled={q.isFetching} onClick={() => navigate({ to: ".", search: { ...search, before: last.created_at, cursorId: last.id }, resetScroll: false })}>Older results</Button>}</div>
    <AdminSetupNotice /><AuditCard /><LogCleanupCard />
  </div>;
}
