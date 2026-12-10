import { createFileRoute, Link } from "@tanstack/react-router";
import { SitePage } from "@/components/SitePage";
import { legalHead } from "@/components/LegalPage";
import { ALL_FAQS } from "@/lib/site-content";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
export const Route = createFileRoute("/faqs")({
  head: () => legalHead('All your questions, answered', 'A little clarity before you start. Find help with login, forwarding, plans and your account.'),
  component: Page,
});
function Page() { return <SitePage title='All your questions, answered' description='A little clarity before you start. Find help with login, forwarding, plans and your account.'>{["Getting started", "Forwarding", "Plans & rewards", "Account & privacy"].map(category => <section key={category} className="rounded-2xl bg-paper p-6 shadow-paper"><h2 className="font-display text-lg font-bold text-sky-ink">{category}</h2><Accordion type="single" collapsible className="mt-3">{ALL_FAQS.filter(f => f.category === category).map(f => <AccordionItem key={f.q} value={f.q} className="border-sky-line"><AccordionTrigger className="text-left text-sm font-semibold">{f.q}</AccordionTrigger><AccordionContent className="text-sm leading-relaxed text-muted-foreground">{f.a}</AccordionContent></AccordionItem>)}</Accordion></section>)}<p className="text-center text-sm text-muted-foreground">Still need help? <Link to="/contact" className="font-bold text-sky underline">Contact us</Link>.</p></SitePage>; }
