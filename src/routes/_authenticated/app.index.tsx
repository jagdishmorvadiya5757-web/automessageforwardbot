import { createFileRoute } from "@tanstack/react-router";
import { RulesPage } from "@/components/rules/RulesPage";
import { pageHead } from "@/lib/page-head";
export const Route = createFileRoute("/_authenticated/app/")({
  head: () => pageHead("Rules", "Manage forwarding rules, clean copies and username replacement."),
  component: RulesPage,
});
