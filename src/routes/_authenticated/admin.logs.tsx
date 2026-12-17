import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { listAllForwardingLogs } from "@/lib/admin.functions";
import { pageHead } from "@/lib/page-head";
import { AuditCard, LogCleanupCard, AdminSetupNotice } from "@/components/admin/AdminTools";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/_authenticated/admin/logs")({
  validateSearch: (s: Record<string, unknown>): { status?: string } => typeof s["status"] === "string" ? { status: s["status"] } : {},
  head: () => pageHead("Forwarding logs & audit", "Review forwarding results across users, admin actions and log cleanup."),
  component: AdminLogsPage,
});
function AdminLogsPage() {
  const { status } = Route.useSearch();
  const navigate = Route.useNavigate();
  const safeStatus = status && ["forwarded", "skipped", "error", "waiting"].includes(status) ? status : "";
  const fn = useServerFn(listAllForwardingLogs);
  const q = useQuery({ queryKey: ["admin-forwarding-logs", safeStatus], queryFn: () => fn({ data: safeStatus ? { status: safeStatus } : {} }), refetchInterval: 30000, retry: false });
  return <div className="space-y-5"><div><h1 className="text-2xl font-semibold">Forwarding logs &amp; audit</h1><p className="text-sm text-muted-foreground">Latest 200 results across users. Refreshes every 30 seconds.</p></div>
    <div className="space-y-1.5"><Label htmlFor="admin-log-status">Status</Label><select id="admin-log-status" className="h-10 w-full rounded-lg border bg-card px-3 text-sm sm:max-w-xs" value={safeStatus} onChange={(e) => navigate({ to: ".", search: e.target.value ? { status: e.target.value } : {} })}>
      <option value="">All statuses</option><option value="forwarded">Forwarded</option><option value="skipped">Skipped</option><option value="error">Errors</option><option value="waiting">Waiting</option>
    </select></div>
    {q.isPending && <p className="text-sm text-muted-foreground">Loading logs…</p>}
    {q.isError && <p role="alert" className="text-sm text-destructive">Could not load logs. <button className="underline" onClick={() => q.refetch()}>Retry</button></p>}
    {q.data?.length === 0 && <Card><CardContent className="p-5 text-sm text-muted-foreground">No matching forwarding logs.</CardContent></Card>}
    {q.data?.map((l) => <Card key={l.id}><CardContent className="space-y-2 p-3"><div className="flex flex-wrap items-center gap-2 text-xs"><Badge variant={l.status === "error" ? "destructive" : "secondary"}>{l.status}</Badge><Link className="font-medium text-primary underline" to="/admin/users/$id" params={{ id: l.user_ref }}>{l.user_public_id ?? l.user_name ?? "Account"}</Link><span>{l.rule_name ?? "Deleted rule"}</span><time className="text-muted-foreground">{new Date(l.created_at).toLocaleString()}</time></div><p className="break-words text-sm">{l.detail ?? "—"}</p></CardContent></Card>)}
    <AdminSetupNotice /><AuditCard /><LogCleanupCard />
  </div>;
}
