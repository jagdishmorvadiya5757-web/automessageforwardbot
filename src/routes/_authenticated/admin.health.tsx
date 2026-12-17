import { createFileRoute } from "@tanstack/react-router";
import { HealthPanel } from "@/components/admin/HealthPanel";
import { pageHead } from "@/lib/page-head";
export const Route = createFileRoute("/_authenticated/admin/health")({
  component: AdminHealthPage,
  head: () => pageHead("System health", "Worker heartbeat, database availability and recent errors."),
});
function AdminHealthPage() { return <HealthPanel />; }
