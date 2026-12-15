import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { AdminHome } from "@/components/admin/AdminHome";
import { pageHead } from "@/lib/page-head";

export const Route = createFileRoute("/_authenticated/admin/")({
  component: AdminOverviewPage,
  head: () => pageHead("Admin overview", "Worker status, sign-ups and forwarding numbers for ForwardFlow."),
});

function AdminOverviewPage() {
  const navigate = useNavigate();
  // The individual admin tools still live on the existing admin page.
  return <AdminHome onOpen={() => navigate({ to: "/app/admin" })} />;
}
