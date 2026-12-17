import { createFileRoute } from "@tanstack/react-router";
import { PlansPanel, type PlansTab } from "@/components/admin/PlansPanel";
import { pageHead } from "@/lib/page-head";

export const Route = createFileRoute("/_authenticated/admin/plans")({
  validateSearch: (s: Record<string, unknown>): { tab?: string } => typeof s["tab"] === "string" ? { tab: s["tab"] } : {},
  component: AdminPlansPage,
  head: () => pageHead("Payments & Plans", "Edit plans, claim links and license keys."),
});
function AdminPlansPage() {
  const { tab } = Route.useSearch();
  const navigate = Route.useNavigate();
  const safeTab: PlansTab = tab === "claims" || tab === "keys" ? tab : "plans";
  return <PlansPanel tab={safeTab} onTab={(value) => navigate({ to: ".", search: { tab: value } })} />;
}
