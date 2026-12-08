import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  Send,
  ArrowRight,
  ArrowLeftRight,
  Megaphone,
  Users,
  Bot,
  Bookmark,
  ShieldCheck,
  EyeOff,
  Clock,
  Layers,
  Filter,
  Timer,
  Hash,
  CalendarClock,
  Link2,
  AlignLeft,
  History,
  Image as ImageIcon,
  Check,
  Smartphone,
  ListChecks,
  Rocket,
  Gift,
  type LucideIcon,
} from "lucide-react";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { LegalFooter } from "@/components/LegalPage";
import { cn } from "@/lib/utils";
import heroSky from "@/assets/hero-sky.jpg.asset.json";

const TITLE = "ForwardFlow · Telegram Auto Forwarding on Autopilot";
const DESCRIPTION =
  "Login with your Telegram number, pick a source and a destination, and ForwardFlow re-posts every message 24×7 with filters, delay and schedule.";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Landing,
});

/* ---------- content ---------- */

type Route4 = { id: string; label: string; icon: LucideIcon; source: string; dest: string; filter: string; delay: string };

const ROUTES: Route4[] = [
  { id: "c2c", label: "Channel", icon: Megaphone, source: "Deals Channel", dest: "My Channel", filter: "All posts", delay: "No delay" },
  { id: "g2c", label: "Group", icon: Users, source: "Traders Group", dest: "My Channel", filter: "Only words: offer, sale", delay: "5 seconds" },
  { id: "b2c", label: "Bot", icon: Bot, source: "Price Alert Bot", dest: "My Group", filter: "Text only", delay: "No delay" },
  { id: "s2c", label: "Saved", icon: Bookmark, source: "Saved Messages", dest: "My Channel", filter: "Video with caption", delay: "10 seconds" },
];

const PROMISES: { icon: LucideIcon; title: string; desc: string }[] = [
  { icon: EyeOff, title: "No “Forwarded from”", desc: "Posts arrive clean, like you wrote them." },
  { icon: ShieldCheck, title: "Encrypted login", desc: "Your Telegram session is stored encrypted." },
  { icon: Clock, title: "Runs 24×7", desc: "Keeps working when your phone is off." },
  { icon: Layers, title: "Up to 25 rules", desc: "Many sources and destinations at once." },
];

const SETUPS: { icon: LucideIcon; to: LucideIcon; title: string; desc: string; tag: string }[] = [
  { icon: Megaphone, to: Megaphone, title: "Channel to Channel", desc: "Mirror any channel into your own channel.", tag: "Most used" },
  { icon: Users, to: Megaphone, title: "Group to Channel", desc: "Pick the useful posts out of a busy group.", tag: "With word filters" },
  { icon: Bot, to: Users, title: "Bot to Group", desc: "Send bot alerts straight to your team group.", tag: "Instant" },
  { icon: History, to: Megaphone, title: "Old posts too", desc: "Copy past posts from a date you choose.", tag: "Premium Pro" },
];

const TOOLS: { icon: LucideIcon; title: string; desc: string }[] = [
  { icon: Filter, title: "Allow & block words", desc: "Forward only posts with your words, skip the rest." },
  { icon: ImageIcon, title: "Media filter", desc: "Text, photo, video, documents or audio only." },
  { icon: Timer, title: "Delay", desc: "Wait a few seconds before each post goes out." },
  { icon: Hash, title: "Auto-stop count", desc: "Stop a rule by itself after a set number of posts." },
  { icon: CalendarClock, title: "Schedule", desc: "Run a rule only on the days and hours you set." },
  { icon: AlignLeft, title: "Header & footer", desc: "Add your own line above and below every post." },
  { icon: Link2, title: "Link replace", desc: "Swap links in a post with your own links." },
  { icon: History, title: "Live counter", desc: "See how many posts each rule has sent." },
];

const PLANS: { name: string; note: string; price: string; per: string; perks: string[]; featured?: boolean }[] = [
  { name: "Free Trial", note: "For new users", price: "₹0", per: "3 days", perks: ["Everything unlocked", "Up to 25 rules", "No card needed"] },
  { name: "Premium", note: "For one or two channels", price: "₹99", per: "per month", perks: ["Up to 10 rules", "Allow & block words", "Delay & auto-stop", "Media filter"] },
  {
    name: "Premium Pro",
    note: "Every tool included",
    price: "₹319",
    per: "per month",
    perks: ["Up to 25 rules", "Header & footer text", "Link replace", "Schedule", "Old posts (backfill)", "Dedicated support"],
    featured: true,
  },
  { name: "Yearly", note: "Pay once, save more", price: "₹999", per: "per year · Premium", perks: ["Premium for a full year", "Premium Pro yearly: ₹2,999", "Same features as monthly"] },
];

const STEPS: { icon: LucideIcon; title: string; desc: string }[] = [
  { icon: Smartphone, title: "Login with your number", desc: "Enter your Telegram number and the code Telegram sends you." },
  { icon: ArrowLeftRight, title: "Pick source & destination", desc: "Your channels, groups and bots load by themselves." },
  { icon: ListChecks, title: "Make your rule", desc: "Add filters, delay or a schedule if you want them." },
  { icon: Rocket, title: "Forwarding starts", desc: "New posts are re-posted for you, day and night." },
];

const FACTS = [
  { value: "7", label: "Forwarding types" },
  { value: "25", label: "Rules per account" },
  { value: "3 days", label: "Free trial" },
  { value: "24×7", label: "Always running" },
];

const FAQS = [
  {
    q: "Do I need to create a Telegram bot?",
    a: "No. You login with your own Telegram number and the code Telegram sends you. Forwarding then runs from your account.",
  },
  {
    q: "Will my posts show “Forwarded from”?",
    a: "No. Text and media are re-posted as new messages, so the destination shows no forwarded label.",
  },
  {
    q: "What happens when my plan ends?",
    a: "Forwarding stops. Your rules, channels and login stay saved, and everything starts again when you renew.",
  },
  {
    q: "Can I forward from groups and bots too?",
    a: "Yes. Channels, groups, bots and Saved Messages all work as a source, and channels or groups as the destination.",
  },
];

/* ---------- small pieces ---------- */

function Paper({ className, fold, children }: { className?: string; fold?: boolean; children: React.ReactNode }) {
  return (
    <div className={cn("rounded-2xl bg-paper shadow-paper", fold && "paper-fold", className)}>{children}</div>
  );
}

function IconTile({ icon: Icon, className }: { icon: LucideIcon; className?: string }) {
  return (
    <span className={cn("grid size-12 shrink-0 place-items-center rounded-xl bg-sky-soft text-sky shadow-paper", className)}>
      <Icon className="size-6" />
    </span>
  );
}

function SectionTitle({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <h2 className={cn("font-display text-lg font-extrabold uppercase tracking-wide text-sky-ink sm:text-xl", className)}>
      {children}
    </h2>
  );
}

function LoginButton({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <Link
      to="/auth"
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-xl font-display font-bold transition-transform duration-200 hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky",
        className,
      )}
    >
      {children}
    </Link>
  );
}

/* ---------- rule preview ---------- */

function RulePreview() {
  const [active, setActive] = useState("c2c");
  const route = ROUTES.find((r) => r.id === active) ?? ROUTES[0];
  if (!route) return null;
  const fields = [
    { label: "From", value: route.source },
    { label: "To", value: route.dest },
    { label: "Filter", value: route.filter },
    { label: "Delay", value: route.delay },
  ];
  return (
    <div className="mx-auto w-full max-w-6xl px-4">
      <div role="tablist" aria-label="Source type" className="flex gap-1 overflow-x-auto pl-2">
        {ROUTES.map((r) => {
          const on = r.id === active;
          return (
            <button
              key={r.id}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => setActive(r.id)}
              className={cn(
                "flex shrink-0 items-center gap-2 rounded-t-xl px-4 py-3 text-sm font-semibold transition-colors",
                on ? "bg-paper text-sky" : "bg-paper/60 text-sky-ink hover:bg-paper/85",
              )}
            >
              <r.icon className="hidden size-4 sm:block" />
              {r.label}
            </button>
          );
        })}
      </div>
      <Paper className="rounded-tl-none p-4 shadow-paper-lg sm:p-5">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-[repeat(4,minmax(0,1fr))_auto] lg:items-end lg:gap-0 lg:divide-x lg:divide-sky-line">
          {fields.map((f) => (
            <div key={f.label} className="min-w-0 rounded-xl bg-sky-soft/60 px-3 py-2.5 lg:rounded-none lg:bg-transparent lg:px-5 lg:py-1 lg:first:pl-1">
              <p className="text-xs font-medium text-muted-foreground">{f.label}</p>
              <p className="mt-1 truncate text-sm font-bold text-sky-ink">{f.value}</p>
            </div>
          ))}
          <LoginButton className="col-span-2 h-12 bg-sky px-6 text-sm text-sky-foreground shadow-paper lg:col-span-1 lg:ml-5">
            Make this rule <ArrowRight className="size-4" />
          </LoginButton>
        </div>
      </Paper>
      <p className="mt-2 px-2 text-xs text-muted-foreground">Example only. Login to pick your own channels.</p>
    </div>
  );
}

/* ---------- page ---------- */

function Landing() {
  return (
    <div className="min-h-svh bg-sky-soft pb-20 text-foreground md:pb-0">
      {/* Hero */}
      <section className="relative isolate overflow-hidden bg-sky">
        <img
          src={heroSky.url}
          alt=""
          fetchPriority="high"
          width={1792}
          height={1008}
          className="absolute inset-0 -z-10 size-full object-cover object-[38%_center] md:object-center"
        />
        <div aria-hidden className="absolute inset-0 -z-10 bg-linear-to-b from-sky/70 via-sky/55 to-transparent md:hidden" />
        <header className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-4 py-5 text-sky-foreground">
          <Link to="/" className="flex min-w-0 items-center gap-2">
            <Send className="size-7 shrink-0" />
            <span className="truncate font-display text-xl font-extrabold tracking-tight">ForwardFlow</span>
          </Link>
          <nav className="hidden items-center gap-7 text-sm font-semibold md:flex">
            <a href="#setups" className="hover:underline hover:underline-offset-8">Forwarding</a>
            <a href="#tools" className="hover:underline hover:underline-offset-8">Tools</a>
            <a href="#plans" className="hover:underline hover:underline-offset-8">Plans</a>
            <a href="#how" className="hover:underline hover:underline-offset-8">How it works</a>
            <Link to="/contact" className="hover:underline hover:underline-offset-8">Contact</Link>
          </nav>
          <LoginButton className="shrink-0 rounded-full border border-sky-foreground/80 px-5 py-2 text-sm text-sky-foreground hover:bg-sky-foreground/15">
            Login
          </LoginButton>
        </header>

        <div className="mx-auto w-full max-w-6xl px-4 pb-44 pt-8 text-sky-foreground sm:pb-52 sm:pt-12 lg:pb-60">
          <h1 className="font-display font-extrabold uppercase leading-[0.95] tracking-tight">
            <span className="block text-5xl sm:text-7xl">Forward</span>
            <span className="mt-2 block text-2xl sm:text-4xl">on autopilot</span>
          </h1>
          <p className="mt-4 font-display text-xl font-medium italic sm:text-2xl">Login. Set a rule. Relax.</p>
          <p className="mt-4 max-w-sm text-base leading-relaxed sm:max-w-md sm:text-lg">
            Copy every new post from any Telegram channel, group or bot into yours, without touching your phone.
          </p>
          <div className="mt-7 flex flex-wrap items-center gap-3">
            <LoginButton className="h-12 bg-paper px-6 text-sm text-sky shadow-paper-lg">
              Login with Telegram number <Send className="size-4" />
            </LoginButton>
            <a href="#how" className="text-sm font-semibold underline underline-offset-4">
              See how it works
            </a>
          </div>
        </div>
      </section>

      {/* Rule preview, overlapping the hero */}
      <div className="relative z-10 -mt-32 sm:-mt-36">
        <RulePreview />
      </div>

      {/* Promises */}
      <section className="mx-auto mt-8 grid w-full max-w-6xl grid-cols-1 gap-3 px-4 sm:grid-cols-2 lg:grid-cols-4">
        {PROMISES.map((p) => (
          <div key={p.title} className="flex min-w-0 items-center gap-3 p-2">
            <IconTile icon={p.icon} className="bg-paper" />
            <div className="min-w-0">
              <p className="text-sm font-bold text-sky-ink">{p.title}</p>
              <p className="text-xs leading-snug text-muted-foreground">{p.desc}</p>
            </div>
          </div>
        ))}
      </section>

      {/* Setups */}
      <section id="setups" className="mx-auto mt-8 w-full max-w-6xl scroll-mt-6 px-4">
        <Paper className="p-4 sm:p-6">
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
            <SectionTitle>What you can forward</SectionTitle>
            <Link to="/auth" className="flex shrink-0 items-center gap-1.5 text-sm font-semibold text-sky hover:underline">
              Start now <ArrowRight className="size-4" />
            </Link>
          </div>
          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {SETUPS.map((s) => (
              <Link
                key={s.title}
                to="/auth"
                className="group overflow-hidden rounded-2xl bg-paper shadow-paper paper-fold transition-transform duration-200 hover:-translate-y-1"
              >
                <div className="flex h-28 items-center justify-center gap-3 bg-sky-band text-sky-foreground">
                  <span className="grid size-12 place-items-center rounded-xl bg-sky-foreground/20">
                    <s.icon className="size-6" />
                  </span>
                  <span className="flex items-center gap-1">
                    <span className="size-1 rounded-full bg-sky-foreground/70" />
                    <span className="size-1 rounded-full bg-sky-foreground/70" />
                    <ArrowRight className="size-5" />
                  </span>
                  <span className="grid size-12 place-items-center rounded-xl bg-paper text-sky">
                    <s.to className="size-6" />
                  </span>
                </div>
                <div className="p-4">
                  <p className="font-display text-base font-bold text-foreground">{s.title}</p>
                  <p className="mt-1 text-sm leading-snug text-muted-foreground">{s.desc}</p>
                  <div className="mt-3 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
                    <span className="truncate text-xs font-bold uppercase tracking-wide text-sky">{s.tag}</span>
                    <span className="grid size-8 place-items-center rounded-full bg-sky-soft text-sky transition-colors group-hover:bg-sky group-hover:text-sky-foreground">
                      <ArrowRight className="size-4" />
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </Paper>
      </section>

      {/* Tools */}
      <section id="tools" className="mx-auto mt-6 w-full max-w-6xl scroll-mt-6 px-4">
        <Paper className="p-4 sm:p-6">
          <SectionTitle>Tools inside every rule</SectionTitle>
          <div className="mt-5 grid grid-cols-1 gap-x-6 gap-y-5 sm:grid-cols-2 lg:grid-cols-4">
            {TOOLS.map((t) => (
              <div key={t.title} className="flex min-w-0 gap-3">
                <IconTile icon={t.icon} className="size-10 shadow-none" />
                <div className="min-w-0">
                  <p className="text-sm font-bold text-foreground">{t.title}</p>
                  <p className="mt-0.5 text-xs leading-snug text-muted-foreground">{t.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </Paper>
      </section>

      {/* Plans */}
      <section id="plans" className="mx-auto mt-6 w-full max-w-6xl scroll-mt-6 px-4">
        <div className="rounded-2xl bg-sky-band p-4 shadow-paper-lg sm:p-6">
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 text-sky-foreground">
            <h2 className="font-display text-lg font-extrabold uppercase tracking-wide sm:text-xl">Plans & pricing</h2>
            <Link to="/pricing" className="flex shrink-0 items-center gap-1.5 text-sm font-semibold hover:underline">
              Full details <ArrowRight className="size-4" />
            </Link>
          </div>
          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4 lg:items-start">
            {PLANS.map((p) => (
              <Paper key={p.name} fold={!p.featured} className={cn("flex h-full flex-col p-5 text-center", p.featured && "ring-3 ring-sky-foreground/70")}>
                {p.featured ? (
                  <span className="mx-auto -mt-8 mb-2 rounded-md bg-sky-deep px-3 py-1 text-xs font-bold text-sky-foreground">
                    All tools
                  </span>
                ) : null}
                <p className="font-display text-lg font-bold text-foreground">{p.name}</p>
                <p className="mt-1 text-xs text-muted-foreground">{p.note}</p>
                <p className="mt-4 font-display text-3xl font-extrabold text-sky">{p.price}</p>
                <p className="text-xs text-muted-foreground">{p.per}</p>
                <ul className="mt-4 flex-1 space-y-2 text-left text-sm">
                  {p.perks.map((x) => (
                    <li key={x} className="flex gap-2">
                      <Check className="mt-0.5 size-4 shrink-0 text-sky" />
                      <span className="min-w-0 text-foreground/80">{x}</span>
                    </li>
                  ))}
                </ul>
                <LoginButton
                  className={cn(
                    "mt-5 h-11 w-full text-sm",
                    p.featured ? "bg-sky text-sky-foreground shadow-paper" : "border border-sky-line text-sky hover:bg-sky-soft",
                  )}
                >
                  {p.price === "₹0" ? "Start free" : "Choose plan"}
                </LoginButton>
              </Paper>
            ))}
          </div>
          <p className="mt-4 text-center text-xs text-sky-foreground/90">Prices in Indian Rupees. Payments by Razorpay.</p>
        </div>
      </section>

      {/* How it works */}
      <section id="how" className="mx-auto mt-6 w-full max-w-6xl scroll-mt-6 px-4">
        <Paper className="p-4 sm:p-6">
          <SectionTitle className="text-center">How to start</SectionTitle>
          <ol className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-4 lg:gap-2">
            {STEPS.map((s, i) => (
              <li key={s.title} className="relative flex min-w-0 items-start gap-3 lg:pr-8">
                <IconTile icon={s.icon} className="size-14" />
                <div className="min-w-0">
                  <p className="text-sm font-bold text-sky-ink">
                    {i + 1}. {s.title}
                  </p>
                  <p className="mt-1 text-xs leading-snug text-muted-foreground">{s.desc}</p>
                </div>
                {i < STEPS.length - 1 ? (
                  <span aria-hidden className="absolute right-1 top-5 hidden items-center text-sky lg:flex">
                    <span className="w-4 border-t-2 border-dashed border-sky/60" />
                    <ArrowRight className="size-4" />
                  </span>
                ) : null}
              </li>
            ))}
          </ol>
          <div className="mt-6 flex justify-center">
            <LoginButton className="h-12 bg-sky px-6 text-sm text-sky-foreground shadow-paper">
              Login with Telegram number <ArrowRight className="size-4" />
            </LoginButton>
          </div>
        </Paper>
      </section>

      {/* Facts + referral */}
      <section className="mx-auto mt-6 w-full max-w-6xl px-4">
        <div className="grid gap-6 rounded-2xl bg-sky-band p-5 text-sky-foreground shadow-paper-lg sm:p-7 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] lg:items-center">
          <dl className="grid grid-cols-2 gap-5 sm:grid-cols-4 sm:divide-x sm:divide-sky-foreground/25">
            {FACTS.map((f) => (
              <div key={f.label} className="text-center sm:px-2">
                <dd className="font-display text-2xl font-extrabold sm:text-3xl">{f.value}</dd>
                <dt className="mt-1 text-xs text-sky-foreground/90">{f.label}</dt>
              </div>
            ))}
          </dl>
          <div className="flex min-w-0 items-start gap-4 rounded-xl bg-sky-foreground/15 p-4">
            <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-paper text-sky">
              <Gift className="size-5" />
            </span>
            <div className="min-w-0">
              <p className="font-display text-base font-bold">Invite a friend, get free days</p>
              <p className="mt-1 text-sm leading-snug text-sky-foreground/90">
                +3 days when a friend joins with your code, and +1 month Premium when they buy their first plan.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="mx-auto mt-6 w-full max-w-6xl px-4">
        <Paper className="p-4 sm:p-6">
          <SectionTitle>Common questions</SectionTitle>
          <Accordion type="single" collapsible className="mt-2">
            {FAQS.map((f) => (
              <AccordionItem key={f.q} value={f.q} className="border-sky-line">
                <AccordionTrigger className="text-left text-sm font-bold text-foreground">{f.q}</AccordionTrigger>
                <AccordionContent className="text-sm leading-relaxed text-muted-foreground">{f.a}</AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </Paper>
      </section>

      {/* Footer */}
      <footer className="mx-auto mt-8 w-full max-w-6xl px-4 pb-10 text-center">
        <div className="flex items-center justify-center gap-2 text-sky-ink">
          <Send className="size-5" />
          <span className="font-display text-lg font-extrabold">ForwardFlow</span>
        </div>
        <p className="mt-2 text-sm text-muted-foreground">
          © {new Date().getFullYear()} ForwardFlow · Telegram auto forwarding.
        </p>
        <LegalFooter />
      </footer>

      {/* Phone-only login bar */}
      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-sky-line bg-paper/95 p-3 backdrop-blur-sm md:hidden">
        <LoginButton className="h-12 w-full bg-sky text-sm text-sky-foreground shadow-paper">
          Login with Telegram number <Send className="size-4" />
        </LoginButton>
      </div>
    </div>
  );
}
