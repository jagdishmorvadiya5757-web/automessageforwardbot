import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getMyActivity } from "@/lib/logs.functions";
import { pageHead } from "@/lib/page-head";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/_authenticated/app/logs")({
  validateSearch: (s: Record<string, unknown>): { rule?: string } => typeof s["rule"] === "string" ? { rule: s["rule"] } : {},
  component: ActivityPage,
  head: () => pageHead("Activity", "Your rule counters and recent forwarding results."),
});
function ActivityPage() {
  const { rule } = Route.useSearch();
  const navigate = Route.useNavigate();
  const ruleId = rule && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(rule) ? rule : undefined;
  const fn = useServerFn(getMyActivity);
  const q = useQuery({ queryKey: ["my-activity", ruleId ?? "all"], queryFn: () => fn({ data: ruleId ? { ruleId } : {} }), refetchInterval: 15000, retry: false });
  const rules = q.data?.rules ?? [];
  const selected = ruleId ? rules.filter((r) => r.id === ruleId) : rules;
  const logs = q.data?.logs ?? [];
  return <div className="space-y-5"><div><h1 className="text-2xl font-semibold">Activity</h1><p className="text-sm text-muted-foreground">Your forwarding results, refreshed every 15 seconds.</p></div>
    <div className="space-y-1.5"><Label htmlFor="activity-rule">Filter by rule</Label><select id="activity-rule" className="h-10 w-full rounded-lg border bg-card px-3 text-sm" value={ruleId ?? ""} onChange={(e) => navigate({ to: ".", search: e.target.value ? { rule: e.target.value } : {} })}><option value="">All rules</option>{rules.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select></div>
    {q.isPending && <p className="text-sm text-muted-foreground">Loading activity…</p>}
    {q.isError && <p role="alert" className="text-sm text-destructive">Could not load activity. <button className="underline" onClick={() => q.refetch()}>Retry</button></p>}
    {selected.length > 0 && <div className="grid gap-3 sm:grid-cols-2">{selected.map((r) => <Card key={r.id}><CardContent className="space-y-3 p-4"><div className="flex items-center justify-between gap-2"><p className="min-w-0 truncate text-sm font-medium">{r.name}</p><Badge variant="outline">{r.enabled ? "On" : "Off"}</Badge></div><div className="grid grid-cols-3 gap-2 text-center">{[["Forwarded", r.forwarded], ["Skipped", r.skipped], ["Errors", r.errors]].map(([label, value]) => <div key={label}><p className="text-xl font-semibold">{value}</p><p className="text-xs text-muted-foreground">{label}</p></div>)}</div></CardContent></Card>)}</div>}
    {q.data && <p className="text-xs text-muted-foreground">Forwarded is the saved rule counter. Skipped/errors count retained activity{q.data.countsCapped ? " (latest 1,000 entries; totals may be higher)" : ""}.</p>}
    {q.data && logs.length === 0 && <Card><CardHeader><CardTitle className="text-base">No activity yet</CardTitle><CardDescription>Results appear here when your worker forwards messages{ruleId ? " for this rule" : ""}.</CardDescription></CardHeader></Card>}
    <div className="space-y-2">{logs.map((l) => <Card key={l.id}><CardContent className="space-y-2 p-3"><div className="flex flex-wrap items-center gap-2"><Badge variant={l.status === "error" ? "destructive" : l.status === "forwarded" ? "default" : "secondary"}>{l.status}</Badge><span className="text-sm font-medium">{l.rule_name ?? "Deleted rule"}</span><time className="text-xs text-muted-foreground">{new Date(l.created_at).toLocaleString()}</time></div><p className="break-words text-sm">{l.detail ?? l.source_msg_ref ?? "—"}</p></CardContent></Card>)}</div>
  </div>;
}
