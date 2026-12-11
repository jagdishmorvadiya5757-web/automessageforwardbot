import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import type { ReactNode } from "react";
import { SiteHeader } from "@/components/SiteNavigation";
export { SiteHeader, SITE_LINKS } from "@/components/SiteNavigation";
import { LegalFooter } from "@/components/LegalPage";

export function SitePage({ eyebrow = "Explore ForwardFlow", title, description, children }: { eyebrow?: string; title: string; description: string; children: ReactNode }) {
  return <div className="sky-theme min-h-svh bg-sky-soft text-foreground">
    <SiteHeader />
    <div className="bg-sky-band px-4 py-12 text-sky-foreground sm:py-16"><div className="mx-auto max-w-6xl"><p className="text-xs font-bold uppercase tracking-[0.2em]">{eyebrow}</p><h1 className="mt-3 max-w-3xl font-display text-3xl font-extrabold tracking-tight sm:text-5xl">{title}</h1><p className="mt-4 max-w-2xl text-base leading-relaxed text-sky-foreground/90">{description}</p></div></div>
    <main className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:py-12">{children}</main>
    <footer className="mx-auto max-w-6xl px-4 pb-8"><div className="flex flex-col items-start justify-between gap-4 rounded-2xl bg-paper p-6 shadow-paper sm:flex-row sm:items-center"><div><p className="font-display font-bold text-sky-ink">Your next post, on autopilot.</p><p className="mt-1 text-sm text-muted-foreground">Start with your Telegram number. New users get a 3-day trial.</p></div><Link to="/auth" className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-sky px-5 py-3 text-sm font-bold text-sky-foreground">Get started <ArrowRight className="size-4" /></Link></div><LegalFooter /><p className="mt-5 text-center text-xs text-muted-foreground">© {new Date().getFullYear()} ForwardFlow</p></footer>
  </div>;
}
