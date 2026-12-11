import { Link } from "@tanstack/react-router";
import { SiteHeader, SITE_LINKS } from "@/components/SiteNavigation";
import type { ReactNode } from "react";

export const LEGAL_LINKS = [
  { to: "/pricing", label: "Pricing" },
  { to: "/terms", label: "Terms" },
  { to: "/privacy", label: "Privacy" },
  { to: "/refund", label: "Refund & Cancellation" },
  { to: "/contact", label: "Contact" },
] as const;

export function LegalFooter() {
  return (
    <nav className="mt-4 flex flex-wrap justify-center gap-x-4 gap-y-2 text-sm text-muted-foreground">
      {[...SITE_LINKS, ...LEGAL_LINKS.filter(l => !SITE_LINKS.some(s => s.to === l.to))].map((l) => (
        <Link key={l.to} to={l.to} className="hover:text-foreground">
          {l.label}
        </Link>
      ))}
    </nav>
  );
}

export function LegalPage({ title, updated, children }: { title: string; updated?: string; children: ReactNode }) {
  return (
    <div className="sky-theme min-h-screen bg-sky-soft text-foreground">
      <SiteHeader />
      <main className="mx-auto max-w-4xl space-y-4 rounded-2xl border border-sky-line bg-paper p-6 shadow-paper sm:p-10 my-8 w-[calc(100%-2rem)] text-sm leading-relaxed text-muted-foreground [&_h2]:mt-6 [&_h2]:text-lg [&_h2]:font-semibold [&_h2]:text-foreground [&_ul]:list-disc [&_ul]:pl-5">
        <h1 className="font-display text-3xl font-extrabold text-sky-ink">{title}</h1>
        {updated && <p className="text-xs">Last updated: {updated}</p>}
        {children}
      </main>
      <footer className="border-t py-6 text-center text-xs text-muted-foreground">
        © {new Date().getFullYear()} ForwardFlow
        <LegalFooter />
      </footer>
    </div>
  );
}

export function legalHead(title: string, description: string) {
  const paths: Record<string, string> = { Pricing: "/pricing", "Privacy Policy": "/privacy", "Terms & Conditions": "/terms", "Refund & Cancellation": "/refund", "Contact Us": "/contact", "A toolkit for your channel": "/tools", "How it works": "/how-it-works", "All your questions, answered": "/faqs", "Good tools are worth sharing": "/invite-friends", "One account. Many ways to forward.": "/forwarding" };
  const path = paths[title];
  return {
    links: path ? [{ rel: "canonical", href: `https://automessageforwardbot.lovable.app${path}` }] : [],
    meta: [
      ...(path ? [{ property: "og:url", content: `https://automessageforwardbot.lovable.app${path}` }] : []),
      { title: `${title} — ForwardFlow` },
      { name: "description", content: description },
      { property: "og:title", content: `${title} — ForwardFlow` },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  };
}
