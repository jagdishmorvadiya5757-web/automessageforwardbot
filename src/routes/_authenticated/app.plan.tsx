import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { redeemLicenseKey } from "@/lib/license.functions";
import { listPlans } from "@/lib/plans.functions";
import { ENTITLEMENTS, type Entitlements } from "@/lib/plan-limits";
import { planLabel, planStatus, planEndDate } from "@/lib/plan-display";
import { pageHead } from "@/lib/page-head";
import { getMySubscription } from "@/lib/subscription.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "sonner";
import { KeyRound, Check, ExternalLink } from "lucide-react";


export const Route = createFileRoute("/_authenticated/app/plan")({
  component: PlanPage,
  head: () => pageHead("Plan", "Current plan, expiry, limits, upgrades and license activation."),
});

function PlanPage() {
  const qc = useQueryClient();
  const subFn = useServerFn(getMySubscription);
  const redeemFn = useServerFn(redeemLicenseKey);
  const plansFn = useServerFn(listPlans);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);

  const { data: sub } = useQuery({
    queryKey: ["my-subscription"],
    queryFn: () => subFn(),
    refetchInterval: 60_000,
  });

  const { data: plans } = useQuery({ queryKey: ["public-plans"], queryFn: () => plansFn() });


  async function redeem(e: React.FormEvent) {
    e.preventDefault();
    if (!code.trim()) return;
    setBusy(true);
    try {
      const res = await redeemFn({ data: { code: code.trim() } });
      if (res.success) {
        toast.success(res.message);
        setCode("");
        await qc.invalidateQueries({ queryKey: ["my-subscription"] });
      } else {
        toast.error(res.message);
      }
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const currentLimits = ENTITLEMENTS[sub?.isActive && (sub.plan === "pro" || sub.plan === "business") ? sub.plan : "expired"];
  const expiry = sub ? planEndDate(sub) : null;
  const featureRows: { label: string; key: keyof Pick<Entitlements, "forwardLimit" | "delay" | "headerFooter" | "linkReplace" | "schedule" | "backfill"> }[] = [
    { label: "Forward limit", key: "forwardLimit" },
    { label: "Delay time", key: "delay" },
    { label: "Header / footer", key: "headerFooter" },
    { label: "Link replace", key: "linkReplace" },
    { label: "Schedule", key: "schedule" },
    { label: "Backfill", key: "backfill" },
  ];
  const tiers = [ENTITLEMENTS.pro, ENTITLEMENTS.business];
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Plan & License</h1>
        <p className="text-sm text-muted-foreground">
          Activate a license key to extend or upgrade your subscription.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{sub ? planLabel(sub.plan) : "Current plan"}</CardTitle>
          <CardDescription>
            {sub ? (
              <span className="flex items-center gap-2">
                <Badge variant={sub.isActive ? "default" : "destructive"} className="shrink-0">
                  {planStatus(sub.plan, sub.isActive)}
                </Badge>
                {sub.daysLeft !== null
                  ? `${sub.daysLeft} ${sub.daysLeft === 1 ? "day" : "days"} left`
                  : "No expiry"}
              </span>
            ) : (
              "Loading…"
            )}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <dl className="grid gap-3 sm:grid-cols-2">
            <div><dt className="text-xs text-muted-foreground">Expiry / next renewal</dt><dd className="text-sm font-medium">{expiry ? new Date(expiry).toLocaleDateString() : "—"}</dd></div>
            <div><dt className="text-xs text-muted-foreground">Rule limit</dt><dd className="text-sm font-medium">{currentLimits.maxRules} rules</dd></div>
          </dl>
          <p className="text-sm text-muted-foreground">{!sub ? "Loading your plan…" : sub.isActive ? "Your plan is active." : "Forwarding is paused. Renew or activate a key to continue."}</p>
          <Button type="button" onClick={() => document.getElementById("plans")?.scrollIntoView({ behavior: "smooth" })}>Renew / upgrade</Button>
          <form id="activate" onSubmit={redeem} className="flex scroll-mt-36 flex-col gap-3 border-t pt-4 sm:flex-row sm:items-end">
            <div className="flex-1 space-y-1.5">
              <Label htmlFor="license">License key</Label>
              <Input
                id="license"
                placeholder="FF-XXXX-XXXX-XXXX"
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                autoCapitalize="characters"
              />
            </div>
            <Button type="submit" disabled={busy}>
              <KeyRound className="mr-2 h-4 w-4" />
              {busy ? "Activating…" : "Activate"}
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">Compare plans</CardTitle><CardDescription>These limits match what ForwardFlow enforces.</CardDescription></CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full min-w-[460px] text-left text-xs sm:text-sm">
            <thead><tr><th className="py-3 pr-3">Feature</th>{tiers.map((t) => <th key={t.tier} className="px-2 py-3">{t.label}</th>)}</tr></thead>
            <tbody>
              <tr className="border-t"><th className="py-3 pr-3 font-medium">Rules</th>{tiers.map((t) => <td key={t.tier} className="px-2 py-3">{t.maxRules}</td>)}</tr>
              <tr className="border-t"><th className="py-3 pr-3 font-medium">Allow / block words</th>{tiers.map((t) => <td key={t.tier} className="px-2 py-3">Included</td>)}</tr>
              {featureRows.map((r) => <tr key={r.key} className="border-t"><th className="py-3 pr-3 font-medium">{r.label}</th>{tiers.map((t) => <td key={t.tier} className="px-2 py-3">{t[r.key] ? "Included" : "Not included"}</td>)}</tr>)}
            </tbody>
          </table>
        </CardContent>
      </Card>

      <section id="plans" className="scroll-mt-36 space-y-3">
      <h2 className="text-lg font-semibold">Renew or upgrade</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        {(plans ?? []).map((p) => (
          <Card key={p.id} className="flex flex-col">
            <CardHeader>
              <CardTitle className="text-base">{p.name}</CardTitle>
              <CardDescription>
                <span className="text-xl font-semibold text-foreground">{p.price}</span>{" "}
                <span className="text-xs">{p.period}</span>
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-1 flex-col gap-2 text-sm">
              {p.perks.map((perk) => (
                <div key={perk} className="flex items-start gap-2 text-muted-foreground">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                  <span className="min-w-0">{perk}</span>
                </div>
              ))}
              {p.payment_link && (
                <Button asChild className="mt-4 w-full">
                  <a href={p.payment_link} target="_blank" rel="noopener noreferrer">
                    Buy {p.name} <ExternalLink className="ml-2 h-4 w-4" />
                  </a>
                </Button>
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      </section>
      <p className="text-xs text-muted-foreground">
        After paying, use the claim link you receive to generate your license key, then activate it
        above.
      </p>

    </div>
  );
}
