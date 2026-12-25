import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getMyProfile, getMySettings } from "@/lib/profile.functions";
import { getMySubscription } from "@/lib/subscription.functions";
import { getTelegramConnectionState } from "@/lib/telegram.functions";
import { isRealName } from "@/lib/display-name";
import { planLabel, planStatus, planEndDate } from "@/lib/plan-display";
import { pageHead } from "@/lib/page-head";
import { UserAvatar } from "@/components/account/UserAvatar";
import { PublicIdChip } from "@/components/account/PublicIdChip";
import { MaskedPhone } from "@/components/account/MaskedPhone";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Plus, CreditCard, Settings, Rocket } from "lucide-react";

export const Route = createFileRoute("/_authenticated/app/home")({
  component: HomePage,
  head: () => pageHead("Home", "Your account, current plan, Telegram connection."),
});
const quickActions = [
  { label: "Create Task", icon: Plus, to: "/app" },
  { label: "Settings", icon: Settings, to: "/app/profile" },
  { label: "Upgrade", icon: Rocket, to: "/app/plan" },
] as const;

function HomePage() {
  const fetchProfile = useServerFn(getMyProfile);
  const fetchSub = useServerFn(getMySubscription);
  const fetchTg = useServerFn(getTelegramConnectionState);
  const fetchSettings = useServerFn(getMySettings);
  const profileQ = useQuery({ queryKey: ["my-profile"], queryFn: () => fetchProfile() });
  const subQ = useQuery({ queryKey: ["my-subscription"], queryFn: () => fetchSub(), refetchInterval: 60000 });
  const tgQ = useQuery({ queryKey: ["telegram-state"], queryFn: () => fetchTg(), refetchInterval: 15000 });
  const settingsQ = useQuery({ queryKey: ["my-settings"], queryFn: () => fetchSettings() });
  const profile = profileQ.data;
  const sub = subQ.data;
  const tg = tgQ.data;
  const active = sub?.isActive === true;
  const expiry = sub ? planEndDate(sub) : null;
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
      <CardContent className="space-y-4"><dl><dt className="text-xs text-muted-foreground">Next renewal / expiry</dt><dd className="mt-1 text-sm font-medium">{expiry ? new Date(expiry).toLocaleDateString() : "—"}</dd></dl>
        <div className="grid grid-cols-2 gap-2 sm:flex"><Button asChild><Link to="/app/plan"><CreditCard className="mr-2 h-4 w-4" />Renew</Link></Button></div>
      </CardContent>
    </Card>
    <Card><CardHeader className="pb-3"><CardTitle className="text-base">Your account</CardTitle></CardHeader><CardContent className="space-y-4">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-3"><span className="text-sm text-muted-foreground">Phone</span><MaskedPhone phone={profile?.phone ?? tg?.phone} /></div>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-3"><span className="text-sm text-muted-foreground">Telegram</span><Badge variant={tg?.status === "logged_in" ? "default" : "secondary"}>{tgQ.isPending ? "Checking…" : tgQ.isError ? "Unavailable" : tg?.status === "logged_in" ? "Connected" : "Not connected"}</Badge></div>
      {tg && tg.status !== "logged_in" && <Button asChild variant="outline" size="sm"><Link to="/app/login">Connect Telegram</Link></Button>}
    </CardContent></Card>
    <section className="space-y-3"><h2 className="text-sm font-medium text-muted-foreground">Quick actions</h2><div className="grid grid-cols-2 gap-3 sm:grid-cols-4">{quickActions.map((a) => <Link key={a.label} to={a.to} className="flex flex-col items-center gap-2 rounded-xl border bg-card p-4 text-center transition-colors hover:bg-accent"><a.icon className="h-5 w-5 text-primary" /><span className="text-xs font-medium">{a.label}</span></Link>)}</div></section>
  </div>;
}
