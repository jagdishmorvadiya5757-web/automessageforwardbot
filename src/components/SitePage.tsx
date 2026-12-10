import { Link, useLocation } from "@tanstack/react-router";
import { Send, ArrowRight } from "lucide-react";
import type { ReactNode } from "react";
import { LegalFooter } from "@/components/LegalPage";

export const SITE_LINKS = [
  { to: "/forwarding", label: "Forwarding" },
  { to: "/tools", label: "Tools" },
  { to: "/how-it-works", label: "How it works" },
  { to: "/pricing", label: "Pricing" },
  { to: "/invite-friends", label: "Invite friends" },
  { to: "/faqs", label: "FAQs" },
] as const;

export function SiteHeader() {
  const location = useLocation();
  return <header className="border-b border-sky-line bg-paper/95">
    <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-5">
      <Link to="/" className="flex items-center gap-2 font-display text-xl font-extrabold text-sky-ink"><span className="grid size-9 place-items-center rounded-xl bg-sky text-sky-foreground"><Send className="size-5" /></span>ForwardFlow</Link>
      <Link to="/auth" className="rounded-xl bg-sky px-5 py-2.5 text-sm font-bold text-sky-foreground shadow-paper">Login</Link>
    </div>
    <nav aria-label="Explore ForwardFlow" className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-4 pb-3 [scrollbar-width:none]">
      {SITE_LINKS.map(l => <Link key={l.to} to={l.to} className={`shrink-0 rounded-lg px-3 py-2 text-sm font-semibold ${location.pathname === l.to ? "bg-sky-soft text-sky" : "text-muted-foreground hover:bg-sky-soft hover:text-sky"}`}>{l.label}</Link>)}
    </nav>
  </header>;
}

export function SitePage({ eyebrow = "Explore ForwardFlow", title, description, children }: { eyebrow?: string; title: string; description: string; children: ReactNode }) {
  return <div className="sky-theme min-h-svh bg-sky-soft text-foreground">
    <SiteHeader />
    <div className="bg-sky-band px-4 py-12 text-sky-foreground sm:py-16"><div className="mx-auto max-w-6xl"><p className="text-xs font-bold uppercase tracking-[0.2em]">{eyebrow}</p><h1 className="mt-3 max-w-3xl font-display text-3xl font-extrabold tracking-tight sm:text-5xl">{title}</h1><p className="mt-4 max-w-2xl text-base leading-relaxed text-sky-foreground/90">{description}</p></div></div>
    <main className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:py-12">{children}</main>
    <footer className="mx-auto max-w-6xl px-4 pb-8"><div className="flex flex-col items-start justify-between gap-4 rounded-2xl bg-paper p-6 shadow-paper sm:flex-row sm:items-center"><div><p className="font-display font-bold text-sky-ink">Your next post, on autopilot.</p><p className="mt-1 text-sm text-muted-foreground">Start with your Telegram number. New users get a 3-day trial.</p></div><Link to="/auth" className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-sky px-5 py-3 text-sm font-bold text-sky-foreground">Get started <ArrowRight className="size-4" /></Link></div><LegalFooter /><p className="mt-5 text-center text-xs text-muted-foreground">© {new Date().getFullYear()} ForwardFlow</p></footer>
  </div>;
}
