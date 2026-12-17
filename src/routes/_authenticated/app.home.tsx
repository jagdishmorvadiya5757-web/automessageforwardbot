import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { getMyProfile, getMySettings } from "@/lib/profile.functions";
import { getMySubscription } from "@/lib/subscription.functions";
import { getTelegramConnectionState } from "@/lib/telegram.functions";
import { doDailyCheckin, getRewardState } from "@/lib/rewards.functions";
import { isRealName } from "@/lib/display-name";
import { planLabel, planStatus, planEndDate } from "@/lib/plan-display";
import { pageHead } from "@/lib/page-head";
import { UserAvatar } from "@/components/account/UserAvatar";
import { PublicIdChip } from "@/components/account/PublicIdChip";
import { MaskedPhone } from "@/components/account/MaskedPhone";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Plus, Gift, CreditCard, Settings, Rocket, CheckCircle2, Users, Coins, Flame, KeyRound } from "lucide-react";

export const Route = createFileRoute("/_authenticated/app/home")({
  component: HomePage,
  head: () => pageHead("Home", "Your account, current plan, Telegram connection and rewards."),
});
const quickActions = [
  { label: "Create Task", icon: Plus, to: "/app" },
  { label: "Reward Center", icon: Gift, to: "/app/rewards" },
  { label: "Settings", icon: Settings, to: "/app/profile" },
  { label: "Upgrade", icon: Rocket, to: "/app/plan" },
] as const;

function HomePage() {
  const qc = useQueryClient();
  const fetchProfile = useServerFn(getMyProfile);
  const fetchSub = useServerFn(getMySubscription);
  const fetchTg = useServerFn(getTelegramConnectionState);
  const fetchRewards = useServerFn(getRewardState);
  const fetchSettings = useServerFn(getMySettings);
  const checkin = useServerFn(doDailyCheckin);
  const profileQ = useQuery({ queryKey: ["my-profile"], queryFn: () => fetchProfile() });
  const subQ = useQuery({ queryKey: ["my-subscription"], queryFn: () => fetchSub(), refetchInterval: 60000 });
  const tgQ = useQuery({ queryKey: ["telegram-state"], queryFn: () => fetchTg(), refetchInterval: 15000 });
  const rewardQ = useQuery({ queryKey: ["rewards"], queryFn: () => fetchRewards({}) });
  const settingsQ = useQuery({ queryKey: ["my-settings"], queryFn: () => fetchSettings() });
  const profile = profileQ.data;
  const sub = subQ.data;
  const tg = tgQ.data;
  const rewards = rewardQ.data;
  const active = sub?.isActive === true;
  const expiry = sub ? planEndDate(sub) : null;
  const missions = rewards?.missions ?? [];
  const done = missions.filter((m) => m.done).length;
  const checkinMut = useMutation({
    mutationFn: () => checkin({}),
    onSuccess: (r) => {
      if (r.success) toast.success(`Checked in: +${r.credits} credits`, { description: `Streak ${r.streak} days · balance ${r.balance} credits` });
      else if (/already/i.test(r.message)) toast.info("Already claimed today");
      else toast.error(r.message);
      qc.invalidateQueries({ queryKey: ["rewards"] }); qc.invalidateQueries({ queryKey: ["wallet"] }); qc.invalidateQueries({ queryKey: ["wallet-txs"] });
    },
    onError: (e) => toast.error("Check-in failed", { description: e.message }),
  });
  return <div className="space-y-6">
    <header className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3">
      <UserAvatar name={profile?.name} src={profile?.avatarUrl} className="h-14 w-14 text-xl" />
      <div className="min-w-0 space-y-1"><p className="text-xs text-muted-foreground">Welcome back</p><h1 className="truncate text-2xl font-semibold">Hi, {isRealName(profile?.name) ? profile.name : "there"}</h1><PublicIdChip publicId={profile?.publicId} /></div>
    </header>
    <Card className="border-sky-line shadow-paper">
      <CardHeader className="grid grid-cols-[minmax(0,1fr)_auto] gap-3">
        <div className="min-w-0"><CardTitle>{sub ? planLabel(sub.plan) : subQ.isError ? "Plan unavailable" : "Loading plan…"}</CardTitle>
          <CardDescription className="mt-2">{!sub ? "" : !active || settingsQ.data?.globalPaused ? "Forwarding is paused" : sub.daysLeft != null ? `${sub.daysLeft} ${sub.daysLeft === 1 ? "day" : "days"} remaining` : "Your plan is active"}</CardDescription></div>
        {sub && <Badge className="h-fit" variant={active ? "default" : "destructive"}>{planStatus(sub.plan, active)}</Badge>}
      </CardHeader>
      <CardContent className="space-y-4"><dl><dt className="text-xs text-muted-foreground">{sub?.plan === "trial" ? "Trial expiry" : "Next renewal / expiry"}</dt><dd className="mt-1 text-sm font-medium">{expiry ? new Date(expiry).toLocaleDateString() : "—"}</dd></dl>
        <div className="grid grid-cols-2 gap-2 sm:flex"><Button asChild><Link to="/app/plan"><CreditCard className="mr-2 h-4 w-4" />Renew</Link></Button><Button asChild variant="outline"><Link to="/app/plan" hash="activate"><KeyRound className="mr-2 h-4 w-4" />Activate key</Link></Button></div>
      </CardContent>
    </Card>
    <Card><CardHeader className="pb-3"><CardTitle className="text-base">Your account</CardTitle></CardHeader><CardContent className="space-y-4">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-3"><span className="text-sm text-muted-foreground">Phone</span><MaskedPhone phone={profile?.phone ?? tg?.phone} /></div>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-3"><span className="text-sm text-muted-foreground">Telegram</span><Badge variant={tg?.status === "logged_in" ? "default" : "secondary"}>{tgQ.isPending ? "Checking…" : tgQ.isError ? "Unavailable" : tg?.status === "logged_in" ? "Connected" : "Not connected"}</Badge></div>
      {tg && tg.status !== "logged_in" && <Button asChild variant="outline" size="sm"><Link to="/app/login">Connect Telegram</Link></Button>}
    </CardContent></Card>
    <section className="space-y-3"><h2 className="text-sm font-medium text-muted-foreground">Quick actions</h2><div className="grid grid-cols-2 gap-3 sm:grid-cols-4">{quickActions.map((a) => <Link key={a.label} to={a.to} className="flex flex-col items-center gap-2 rounded-xl border bg-card p-4 text-center transition-colors hover:bg-accent"><a.icon className="h-5 w-5 text-primary" /><span className="text-xs font-medium">{a.label}</span></Link>)}</div></section>
    <Card><CardHeader className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 pb-3"><CardTitle className="flex items-center gap-2 text-base"><Gift className="h-4 w-4 text-primary" />Reward center</CardTitle><Badge variant="secondary" className="gap-1"><Coins className="h-3 w-3" />{rewards?.balance ?? "—"} credits</Badge></CardHeader>
      <CardContent className="space-y-4">
        {rewardQ.isError && <p className="text-sm text-destructive">Rewards are unavailable. <button className="underline" onClick={() => rewardQ.refetch()}>Retry</button></p>}
        <p className="flex items-center gap-2 text-sm"><Flame className="h-4 w-4 text-primary" />{rewards ? `${rewards.streak} day check-in streak` : "Loading rewards…"}</p>
        <div className="space-y-2"><div className="flex justify-between text-xs text-muted-foreground"><span>Missions completed</span><span>{done}/{missions.length}</span></div><Progress value={missions.length ? done / missions.length * 100 : 0} /></div>
        <ul className="space-y-1">{missions.map((m) => <li key={m.id} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-lg border bg-muted/30 px-3 py-2"><CheckCircle2 className={`h-4 w-4 ${m.done ? "text-success" : "text-muted-foreground/40"}`} /><span className="text-sm">{m.label}</span><span className="text-xs text-muted-foreground">+{m.reward}</span></li>)}</ul>
        <div className="flex flex-wrap gap-2"><Button size="sm" disabled={checkinMut.isPending} onClick={() => rewards?.checkedInToday ? toast.info("Already claimed today") : checkinMut.mutate()}><CheckCircle2 className="mr-2 h-4 w-4" />{checkinMut.isPending ? "Checking in…" : "Daily check-in"}</Button><Button asChild size="sm" variant="outline"><Link to="/invite-friends"><Users className="mr-2 h-4 w-4" />Refer a friend</Link></Button></div>
      </CardContent>
    </Card>
  </div>;
}
