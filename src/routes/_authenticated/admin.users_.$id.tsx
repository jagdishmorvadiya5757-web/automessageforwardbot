import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getAdminUserDetail } from "@/lib/admin.functions";
import { adminAdjustCredits } from "@/lib/wallet.functions";
import { setUserPlan, setUserBlocked } from "@/lib/license.functions";
import { pageHead } from "@/lib/page-head";
import { planLabel } from "@/lib/plan-display";
import { formatPhone } from "@/lib/display-name";
import { UserPlanEditor, type AdminPlan } from "@/components/admin/UserPlanEditor";
import { PublicIdChip } from "@/components/account/PublicIdChip";
import { UserAvatar } from "@/components/account/UserAvatar";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/admin/users_/$id")({
  head: () => pageHead("Admin account detail", "Account, subscription, credits and forwarding activity for one user."),
  component: UserDetailPage,
});
function UserDetailPage() {
  const { id } = Route.useParams();
  const qc = useQueryClient();
  const fn = useServerFn(getAdminUserDetail);
  const creditsFn = useServerFn(adminAdjustCredits);
  const planFn = useServerFn(setUserPlan);
  const blockFn = useServerFn(setUserBlocked);
  const q = useQuery({ queryKey: ["admin-user", id], queryFn: () => fn({ data: { id } }), retry: false });
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const refresh = () => { qc.invalidateQueries({ queryKey: ["admin-user", id] }); qc.invalidateQueries({ queryKey: ["admin-users"] }); qc.invalidateQueries({ queryKey: ["admin-overview"] }); };
  const adjust = useMutation({
    mutationFn: (data: { userId: string; amount: number; note: string }) => creditsFn({ data }),
    onSuccess: () => { refresh(); setAmount(""); setNote(""); toast.success("Credits adjusted"); },
    onError: (e) => toast.error(e.message),
  });
  const change = useMutation({
    mutationFn: (data: { userId: string; plan: AdminPlan; days: number }) => planFn({ data }),
    onSuccess: () => { refresh(); toast.success("Plan updated"); },
    onError: (e) => toast.error(e.message),
  });
  const block = useMutation({
    mutationFn: (data: { userId: string; blocked: boolean }) => blockFn({ data }),
    onSuccess: () => { refresh(); toast.success("Account access updated"); },
    onError: (e) => toast.error(e.message),
  });
  const d = q.data;
  if (q.isPending) return <p className="text-muted-foreground">Loading account…</p>;
  if (q.isError) return <p role="alert" className="text-destructive">Could not load this account. <button onClick={() => q.refetch()} className="underline">Retry</button></p>;
  if (!d) return <div className="space-y-3"><h1 className="text-xl font-semibold">Account not found</h1><Link to="/admin/users" className="text-primary underline">Back to Users</Link></div>;
  const expiry = d.plan === "trial" ? d.trialEndsAt : d.subscriptionEndsAt;
  return <div className="space-y-5">
    <Link to="/admin/users" className="text-sm text-primary underline">← Users</Link>
    <header className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3"><UserAvatar name={d.name} src={d.avatarUrl} /><div className="min-w-0"><h1 className="truncate text-2xl font-semibold">{d.name ?? "Account"}</h1><PublicIdChip publicId={d.publicId} /></div></header>
    <Card><CardHeader><CardTitle className="text-base">Account</CardTitle></CardHeader><CardContent className="space-y-2 text-sm">
      <p>Phone: {formatPhone(d.phone) || "—"}</p><p>Email: {d.email ?? "—"}</p><p>Telegram: {d.telegramStatus}</p><p>Time zone: {d.timezone ?? "Asia/Kolkata"}</p><p>Forwarding: {d.globalPaused ? "Paused by user" : "Not globally paused"}</p><p>Joined: {d.joinedAt ? new Date(d.joinedAt).toLocaleDateString() : "—"}</p>
      <Badge variant={d.blocked ? "destructive" : "secondary"}>{d.blocked ? "Blocked" : "Not blocked"}</Badge>
      <div><Button variant={d.blocked ? "outline" : "destructive"} size="sm" disabled={block.isPending} onClick={() => { if (!d.blocked && !confirm("Block this user? Their sign-in and forwarding will stop.")) return; block.mutate({ userId: d.userId, blocked: !d.blocked }); }}>{d.blocked ? "Unblock" : "Block user"}</Button></div>
    </CardContent></Card>
    <Card><CardHeader><CardTitle className="text-base">Subscription</CardTitle></CardHeader><CardContent className="space-y-2">
      <Badge variant={d.isActive ? "default" : "destructive"}>{planLabel(d.plan)} · {d.isActive ? "Active" : "Expired"}</Badge><p className="text-sm text-muted-foreground">Expiry: {expiry ? new Date(expiry).toLocaleDateString() : "—"}</p>
      <UserPlanEditor key={d.plan} currentPlan={d.plan} onApply={async (plan, days) => { await change.mutateAsync({ userId: d.userId, plan, days: plan === "expired" ? 0 : days }).catch(() => {}); }} />
    </CardContent></Card>
    <Card><CardHeader><CardTitle className="text-base">Credits · {d.credits}</CardTitle></CardHeader><CardContent>
      <form className="grid gap-3 sm:grid-cols-[1fr_2fr_auto] sm:items-end" onSubmit={(e) => { e.preventDefault(); const n = Number(amount); if (!amount || !Number.isInteger(n) || n === 0 || Math.abs(n) > 100000) { toast.error("Enter a non-zero whole number between -100000 and 100000"); return; } adjust.mutate({ userId: d.userId, amount: n, note }); }}>
        <div className="space-y-1"><Label htmlFor="adjust-amount">Amount (+ / −)</Label><Input id="adjust-amount" type="number" min={-100000} max={100000} value={amount} onChange={(e) => setAmount(e.target.value)} /></div>
        <div className="space-y-1"><Label htmlFor="adjust-note">Note</Label><Input id="adjust-note" maxLength={140} value={note} onChange={(e) => setNote(e.target.value)} /></div><Button type="submit" disabled={adjust.isPending}>Adjust credits</Button>
      </form>
    </CardContent></Card>
    <Card><CardHeader><CardTitle className="text-base">Rules ({d.rules.length})</CardTitle></CardHeader><CardContent className="space-y-2">
      {d.rules.length === 0 && <p className="text-sm text-muted-foreground">No rules yet.</p>}
      {d.rules.map((r) => <div key={r.id} className="rounded-lg border p-3"><p className="text-sm font-medium">{r.name} <Badge variant="outline">{r.enabled ? "On" : "Off"}</Badge></p><p className="mt-1 text-xs text-muted-foreground">Forwarded: {r.forwarded} · Skipped: {r.skipped} · Errors: {r.errors}</p></div>)}
      <p className="text-xs text-muted-foreground">Skipped/error counts reflect up to the latest 1,000 retained log entries.</p>
    </CardContent></Card>
    <Card><CardHeader><CardTitle className="text-base">Recent forwarding logs</CardTitle></CardHeader><CardContent className="space-y-2">
      {d.logs.length === 0 && <p className="text-sm text-muted-foreground">No forwarding activity yet.</p>}
      {d.logs.map((l) => <div key={l.id} className="space-y-1 rounded-lg border p-3"><div className="flex flex-wrap gap-2 text-xs"><Badge variant={l.status === "error" ? "destructive" : "secondary"}>{l.status}</Badge><span>{l.rule_name ?? "Deleted rule"}</span><span className="text-muted-foreground">{new Date(l.created_at).toLocaleString()}</span></div><p className="break-words text-sm">{l.detail ?? "—"}</p></div>)}
    </CardContent></Card>
  </div>;
}
