import { Link, useLocation } from "@tanstack/react-router";
import { Send } from "lucide-react";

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

