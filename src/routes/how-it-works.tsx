import { createFileRoute, Link } from "@tanstack/react-router";
import { SitePage } from "@/components/SitePage";
import { legalHead } from "@/components/LegalPage";
import { START_STEPS } from "@/lib/site-content";
import { Check } from "lucide-react";
export const Route = createFileRoute("/how-it-works")({
  head: () => legalHead('How it works', 'From your Telegram number to your first automatic post. Follow these four steps at your own pace.'),
  component: Page,
});
function Page() { return <SitePage title='How it works' description='From your Telegram number to your first automatic post. Follow these four steps at your own pace.'><ol className="grid gap-6 md:grid-cols-2">{START_STEPS.map((s,i) => <li key={s.title} className="paper-fold rounded-2xl bg-paper p-6 shadow-paper"><div className="flex items-center gap-3"><span className="grid size-12 shrink-0 place-items-center rounded-xl bg-sky-soft text-sky"><s.icon className="size-6" /></span><h2 className="pr-4 font-display text-lg font-bold text-sky-ink">{i+1}. {s.title}</h2></div><ul className="mt-5 space-y-3">{s.lines.map(line => <li key={line} className="flex gap-3 text-sm leading-relaxed text-muted-foreground"><Check className="mt-1 size-4 shrink-0 text-sky" />{line}</li>)}</ul></li>)}</ol><div className="rounded-2xl border border-sky-line bg-paper p-6 text-sm text-muted-foreground">Need more detail? <Link to="/tools" className="font-bold text-sky underline">Read the tool guides</Link> or <Link to="/faqs" className="font-bold text-sky underline">browse all FAQs</Link>.</div></SitePage>; }
