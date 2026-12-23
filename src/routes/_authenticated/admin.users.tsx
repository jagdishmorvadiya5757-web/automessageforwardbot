import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { listUsersAdmin, setUserPlan, setUserBlocked } from "@/lib/license.functions";
import { matchesUserSearch } from "@/lib/admin-search";
import { pageHead } from "@/lib/page-head";
import { planLabel } from "@/lib/plan-display";
import { UserPlanEditor, type AdminPlan } from "@/components/admin/UserPlanEditor";
import { PublicIdChip } from "@/components/account/PublicIdChip";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AdminTestSandbox } from "@/components/admin/AdminTestSandbox";
import { deleteUserAdmin } from "@/lib/admin-testing.functions";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/admin/users")({
  validateSearch: (s: Record<string, unknown>): { q?: string } => typeof s["q"] === "string" ? { q: s["q"] } : {},
  head: () => pageHead("Admin users", "Search accounts by name, phone or public ID and manage access and plans."),
  component: UsersPage,
});
function UsersPage() {
  const { q = "" } = Route.useSearch();
  const navigate = Route.useNavigate();
  const qc = useQueryClient();
  const usersFn = useServerFn(listUsersAdmin);
  const planFn = useServerFn(setUserPlan);
  const deleteFn = useServerFn(deleteUserAdmin);
  const deletion = useMutation({ mutationFn: (userId: string) => deleteFn({ data: { userId, confirmation: "DELETE" } }), onSuccess: () => { changed(); toast.success("Account deleted"); }, onError: e => toast.error(e.message) });
  const blockFn = useServerFn(setUserBlocked);
  const users = useQuery({ queryKey: ["admin-users"], queryFn: () => usersFn(), retry: false });
  const changed = () => { qc.invalidateQueries({ queryKey: ["admin-users"] }); qc.invalidateQueries({ queryKey: ["admin-overview"] }); qc.invalidateQueries({ queryKey: ["admin-user"] }); };
  const change = useMutation({
    mutationFn: (data: { userId: string; plan: AdminPlan; days: number }) => planFn({ data }),
    onSuccess: () => { changed(); toast.success("Plan updated"); },
    onError: (e) => toast.error(e.message),
  });
  const block = useMutation({
    mutationFn: (data: { userId: string; blocked: boolean }) => blockFn({ data }),
    onSuccess: (_, data) => { changed(); toast.success(data.blocked ? "User blocked" : "User unblocked"); },
    onError: (e) => toast.error(e.message),
  });
  const all = users.data ?? [];
  const shown = all.filter((u) => matchesUserSearch(u, q));
  return <div className="space-y-4">
    <div><h1 className="text-2xl font-semibold">Users</h1><p className="text-sm text-muted-foreground">Search by name, phone number or public account ID.</p></div>
    <AdminTestSandbox />
    <div className="grid grid-cols-3 gap-2">{[["Users", all.length], ["Active", all.filter((u) => u.isActive && !u.blocked).length], ["Blocked", all.filter((u) => u.blocked).length]].map(([label, value]) =>
      <Card key={label}><CardContent className="p-3"><p className="text-xs text-muted-foreground">{label}</p><p className="text-xl font-semibold">{value}</p></CardContent></Card>)}
    </div>
    <Input aria-label="Search users" placeholder="Name, phone or FF-XXXXXXXX" value={q} onChange={(e) => navigate({ to: ".", search: { q: e.target.value || undefined }, replace: true })} />
    {users.isPending && <p className="text-sm text-muted-foreground">Loading users…</p>}
    {users.isError && <p role="alert" className="text-sm text-destructive">Could not load users. <button onClick={() => users.refetch()} className="underline">Retry</button></p>}
    {shown.map((u) => <Card key={u.userId} className={u.blocked ? "border-destructive/50" : ""}><CardContent className="space-y-3 p-4">
      <div className="flex flex-wrap items-center gap-2"><Link to="/admin/users/$id" params={{ id: u.publicId ?? u.userId }} className="font-semibold text-primary underline-offset-4 hover:underline">{u.name ?? "Account"}</Link><PublicIdChip publicId={u.publicId} />{u.blocked && <Badge variant="destructive">Blocked</Badge>}</div>
      <p className="text-sm text-muted-foreground">{u.phone ?? "No phone"}</p>
      <div className="flex flex-wrap gap-2"><Badge variant={u.isActive ? "default" : "destructive"}>{planLabel(u.plan)} · {u.isActive ? "Active" : "Expired"}</Badge><Badge variant="secondary">Rules: {u.activeRuleCount}/{u.ruleCount} on</Badge><Badge variant="outline">Telegram: {u.telegramStatus}</Badge></div>
      <p className="text-xs text-muted-foreground">Expiry: {(u.plan === "trial" ? u.trialEndsAt : u.subscriptionEndsAt) ? new Date((u.plan === "trial" ? u.trialEndsAt : u.subscriptionEndsAt)!).toLocaleDateString() : "—"}</p>
      <UserPlanEditor currentPlan={u.plan} onApply={async (plan, days) => { await change.mutateAsync({ userId: u.userId, plan, days: plan === "expired" ? 0 : days }).catch(() => {}); }} />
      <div className="flex flex-wrap gap-2"><Button size="sm" disabled={block.isPending} variant={u.blocked ? "outline" : "destructive"} onClick={() => {
        if (!u.blocked && !confirm("Block this user? Their sign-in and forwarding will stop.")) return;
        block.mutate({ userId: u.userId, blocked: !u.blocked });
      }}>{u.blocked ? "Unblock" : "Block user"}</Button><Button asChild variant="outline" size="sm"><Link to="/admin/users/$id" params={{ id: u.publicId ?? u.userId }}>View account</Link></Button><Button variant="destructive" size="sm" disabled={deletion.isPending} onClick={() => { if (prompt("Permanently delete this user’s rules and Telegram session? Payment/audit records and a blocked identity are retained. Type DELETE to confirm.") === "DELETE") deletion.mutate(u.userId); }}>Delete user</Button></div>
    </CardContent></Card>)}
    {!users.isPending && !users.isError && shown.length === 0 && <p className="text-sm text-muted-foreground">No matching users.</p>}
    {all.length >= 500 && <p className="text-xs text-muted-foreground">Showing the latest 500 accounts.</p>}
  </div>;
}
