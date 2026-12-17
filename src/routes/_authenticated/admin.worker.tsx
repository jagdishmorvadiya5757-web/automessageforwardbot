import { createFileRoute } from "@tanstack/react-router";
import { WorkerPanel } from "@/components/admin/WorkerPanel";
import { pageHead } from "@/lib/page-head";
export const Route = createFileRoute("/_authenticated/admin/worker")({
  component: AdminWorkerPage,
  head: () => pageHead("Worker", "Admin-only worker connection status and deployment instructions."),
});
function AdminWorkerPage() { return <WorkerPanel />; }
