import { SiteHeader } from "@/components/SitePage";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { getPhoneSecurityConfig } from "@/lib/turnstile.functions";
import { PhoneSecurityCheck } from "@/components/PhoneSecurityCheck";
import { useServerFn } from "@tanstack/react-start";
import {
  checkPhoneSignIn,
  startPhoneSignIn,
  submitPhoneCode,
  submitPhonePassword,
} from "@/lib/phone-auth.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";

const COUNTRIES = [
  { code: "IN", name: "India", dial: "+91", flag: "🇮🇳" },
  { code: "US", name: "United States", dial: "+1", flag: "🇺🇸" },
  { code: "GB", name: "United Kingdom", dial: "+44", flag: "🇬🇧" },
  { code: "AE", name: "UAE", dial: "+971", flag: "🇦🇪" },
  { code: "SA", name: "Saudi Arabia", dial: "+966", flag: "🇸🇦" },
  { code: "PK", name: "Pakistan", dial: "+92", flag: "🇵🇰" },
  { code: "BD", name: "Bangladesh", dial: "+880", flag: "🇧🇩" },
  { code: "NP", name: "Nepal", dial: "+977", flag: "🇳🇵" },
  { code: "LK", name: "Sri Lanka", dial: "+94", flag: "🇱🇰" },
  { code: "NG", name: "Nigeria", dial: "+234", flag: "🇳🇬" },
  { code: "ID", name: "Indonesia", dial: "+62", flag: "🇮🇩" },
  { code: "PH", name: "Philippines", dial: "+63", flag: "🇵🇭" },
  { code: "BR", name: "Brazil", dial: "+55", flag: "🇧🇷" },
  { code: "RU", name: "Russia", dial: "+7", flag: "🇷🇺" },
  { code: "DE", name: "Germany", dial: "+49", flag: "🇩🇪" },
  { code: "FR", name: "France", dial: "+33", flag: "🇫🇷" },
  { code: "TR", name: "Turkey", dial: "+90", flag: "🇹🇷" },
  { code: "CA", name: "Canada", dial: "+1", flag: "🇨🇦" },
  { code: "AU", name: "Australia", dial: "+61", flag: "🇦🇺" },
];
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "sonner";
import { Send } from "lucide-react";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Sign in · ForwardFlow" },
      { name: "description", content: "Sign in with your phone and Telegram code to manage auto-forwarding." },
      { property: "og:title", content: "Sign in · ForwardFlow" },
      { property: "og:description", content: "Access your Telegram auto-forwarding dashboard." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

export function saveSessionAndGo(session: unknown) {
  const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
  const ref = url ? new URL(url).hostname.split(".")[0] : null;
  if (!ref) throw new Error("Session storage is unavailable in this browser.");
  window.localStorage.setItem(`sb-${ref}-auth-token`, JSON.stringify(session));
  toast.success("Welcome!");
  window.location.href = "/app/home";
}

function AuthPage() {
  return (
    <div className="sky-theme min-h-svh bg-sky-soft">
      <SiteHeader />
      <main className="mx-auto grid max-w-5xl items-center gap-8 px-4 py-10 lg:grid-cols-2 lg:py-20">
        <section className="rounded-3xl bg-sky-band p-7 text-sky-foreground shadow-paper-lg sm:p-10">
          <span className="grid size-14 place-items-center rounded-2xl bg-paper/20"><Send className="size-7" /></span>
          <p className="mt-6 text-xs font-bold uppercase tracking-[0.2em]">Your channel, on autopilot</p>
          <h1 className="mt-3 font-display text-3xl font-extrabold leading-tight sm:text-4xl">One login.<br />A lighter day.</h1>
          <p className="mt-4 text-sm leading-relaxed text-sky-foreground/90">Connect your Telegram number, choose your chats, and let your rules take care of the next post.</p>
          <div className="mt-6 space-y-3 text-sm"><p>01 · Login with your Telegram code</p><p>02 · Pick a source and destination</p><p>03 · Set your rule and relax</p></div>
          <Link to="/how-it-works" className="mt-6 inline-block text-sm font-bold underline underline-offset-4">Read the setup guide</Link>
        </section>
        <div className="order-first w-full min-w-0 lg:order-last">
          <Card className="paper-fold border-sky-line shadow-paper-lg">
            <CardHeader><CardTitle className="font-display text-2xl text-sky-ink">Login with Telegram</CardTitle><CardDescription>Sign in with your Telegram number. Choose a paid plan to start forwarding.</CardDescription></CardHeader>
            <CardContent><PhoneSignIn /><p className="mt-6 text-xs leading-relaxed text-muted-foreground">By continuing, you agree to our <Link to="/terms" className="text-sky underline">Terms</Link> and <Link to="/privacy" className="text-sky underline">Privacy Policy</Link>.</p></CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}

type Step = "phone" | "code" | "password" | "verifying";

function PhoneSignIn() {
  const start = useServerFn(startPhoneSignIn);
  const securityFn = useServerFn(getPhoneSecurityConfig);
  const security = useQuery({ queryKey: ["phone-security"], queryFn: () => securityFn(), staleTime: 60_000 });
  const [challengeToken, setChallengeToken] = useState("");
  const [challengeVersion, setChallengeVersion] = useState(0);
  const securityReady = !security.isPending && !security.isError && !security.data?.incomplete
    && (!security.data?.configured || !!challengeToken);
  const challenge = security.data?.configured ? <PhoneSecurityCheck key={challengeVersion} siteKey={security.data.siteKey} onToken={setChallengeToken} /> : null;
  const check = useServerFn(checkPhoneSignIn);
  const sendCode = useServerFn(submitPhoneCode);
  const sendPassword = useServerFn(submitPhonePassword);

  const [step, setStep] = useState<Step>("phone");
  const [country, setCountry] = useState("IN");
  const [local, setLocal] = useState("");
  const dial = COUNTRIES.find((c) => c.code === country)?.dial ?? "+91";
  const phone = `${dial}${local.replace(/\D/g, "")}`;
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [mode, setMode] = useState<"otp" | "saved">("otp");
  const [busy, setBusy] = useState(false);
  const ticket = useRef<string | null>(null);
  const [resendIn, setResendIn] = useState(0);
  const [left, setLeft] = useState<number | null>(null);

  useEffect(() => {
    if (resendIn <= 0) return;
    const t = setTimeout(() => setResendIn((n) => n - 1), 1000);
    return () => clearTimeout(t);
  }, [resendIn]);

  async function requestCode() {
    if (!securityReady) throw new Error("Complete the security check before requesting a code.");
    let r;
    try {
      r = await start({ data: { phone, ...(challengeToken ? { challengeToken } : {}) } });
    } finally {
      setChallengeToken(""); setChallengeVersion(n => n + 1);
    }
    ticket.current = r.ticket;
    setMode(r.mode);
    setLeft(r.remaining);
    setCode("");
    setResendIn(60);
    setStep("code");
  }

  async function onResend() {
    setBusy(true);
    try {
      await requestCode();
      toast.success("New code requested — check Telegram");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not resend code");
    } finally {
      setBusy(false);
    }
  }

  // Poll in the background while the code box is already visible.
  useEffect(() => {
    if (step !== "code" && step !== "verifying") return;
    let stop = false;
    const startedAt = Date.now();
    const tick = async () => {
      if (stop || !ticket.current) return;
      try {
        const r = await check({ data: { ticket: ticket.current } });
        if (stop) return;
        if (r.state === "done") return saveSessionAndGo(r.session);
        if (r.state === "password_needed") return setStep("password");
        if (r.state === "error" && "detail" in r) {
          // Keep the code box open: the code may already have been delivered.
          toast.error(r.detail);
          if (mode === "saved") return setStep("phone");
        }
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "Something went wrong");
      }
      if (Date.now() - startedAt > 90_000) {
        return; // keep the code box open; user can press Resend
      }
      setTimeout(tick, 2000);
    };
    const t = setTimeout(tick, 1500);
    return () => {
      stop = true;
      clearTimeout(t);
    };
  }, [step, mode, check]);

  async function onPhone(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await requestCode();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not send code");
    } finally {
      setBusy(false);
    }
  }

  async function onCode(e: React.FormEvent) {
    e.preventDefault();
    if (!ticket.current) return;
    setBusy(true);
    try {
      const r = await sendCode({ data: { ticket: ticket.current, code } });
      if (r.state === "done") return saveSessionAndGo(r.session);
      setStep("verifying");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Wrong code");
      if (mode === "saved") setStep("phone");
    } finally {
      setBusy(false);
    }
  }

  async function onPassword(e: React.FormEvent) {
    e.preventDefault();
    if (!ticket.current) return;
    setBusy(true);
    try {
      await sendPassword({ data: { ticket: ticket.current, password } });
      setPassword("");
      setStep("verifying");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not verify");
    } finally {
      setBusy(false);
    }
  }

  if (step === "verifying") {
    return <p className="py-6 text-center text-sm text-muted-foreground">Verifying…</p>;
  }

  if (step === "code") {
    return (
      <form onSubmit={onCode} className="space-y-4">
        <p className="text-sm text-muted-foreground">
          {mode === "otp"
            ? "For a new connection, check Telegram’s official service chat (Telegram / 777000), not Saved Messages. Delivery method is chosen by Telegram; requesting a code does not guarantee delivery."
            : "We sent a code to your Telegram “Saved Messages”. It arrives silently (no notification) — open Telegram → Saved Messages to see it."}
        </p>
        <div className="space-y-2">
          <Label htmlFor="otp">Code</Label>
          <Input
            id="otp"
            inputMode="numeric"
            autoComplete="one-time-code"
            required
            value={code}
            onChange={(e) => setCode(e.target.value)}
          />
        </div>
        <Button type="submit" className="w-full bg-sky text-sky-foreground hover:bg-sky-deep" disabled={busy}>
          {busy ? "Checking…" : "Verify & sign in"}
        </Button>
        {challenge}
        <Button
          type="button"
          variant="outline"
          className="w-full"
          disabled={busy || resendIn > 0 || left === 0 || !securityReady}
          onClick={onResend}
        >
          {left === 0
            ? "No codes left today"
            : resendIn > 0
              ? `Resend code in ${resendIn}s`
              : "Resend code"}
        </Button>
        {left !== null && (
          <p className="text-center text-xs text-muted-foreground">{left} of 5 codes left today</p>
        )}
        <Button type="button" variant="ghost" className="w-full" onClick={() => setStep("phone")}>
          Change number
        </Button>
      </form>
    );
  }

  if (step === "password") {
    return (
      <form onSubmit={onPassword} className="space-y-4">
        <p className="text-sm text-muted-foreground">Your Telegram has 2-step verification. Enter that password.</p>
        <div className="space-y-2">
          <Label htmlFor="tg-pw">Telegram password</Label>
          <Input id="tg-pw" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>
        <Button type="submit" className="w-full bg-sky text-sky-foreground hover:bg-sky-deep" disabled={busy}>
          {busy ? "Checking…" : "Continue"}
        </Button>
      </form>
    );
  }

  return (
    <form onSubmit={onPhone} className="space-y-4">
      <div className="space-y-2">
        <Label>Country</Label>
        <Select value={country} onValueChange={setCountry}>
          <SelectTrigger aria-label="Country"><SelectValue /></SelectTrigger>
          <SelectContent>
            {COUNTRIES.map((c) => (
              <SelectItem key={c.code} value={c.code}>
                {c.flag} {c.name} ({c.dial})
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-2">
        <Label htmlFor="phone">Telegram phone number</Label>
        <div className="flex items-center gap-2">
          <span className="flex h-9 shrink-0 items-center rounded-md border bg-muted px-3 text-sm text-muted-foreground">{dial}</span>
          <Input
            id="phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel-national"
            required
            value={local}
            onChange={(e) => setLocal(e.target.value.replace(/[^\d\s]/g, ""))}
            placeholder="98765 43210"
          />
        </div>
      </div>
      {challenge}
      {(security.isError || security.data?.incomplete) && <p role="alert" className="text-sm text-destructive">Security check is unavailable. Please contact support.</p>}
      <Button type="submit" className="w-full bg-sky text-sky-foreground hover:bg-sky-deep" disabled={busy || !securityReady}>
        {busy ? "Sending…" : "Send code on Telegram"}
      </Button>
      <p className="text-xs text-muted-foreground">
        Signing in also connects this Telegram account for forwarding.
      </p>
    </form>
  );
}
