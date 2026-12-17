import { createFileRoute } from "@tanstack/react-router";
import { MaintenanceCard, AdminSetupNotice } from "@/components/admin/AdminTools";
import { pageHead } from "@/lib/page-head";
export const Route = createFileRoute("/_authenticated/admin/maintenance")({
  component: MaintenancePage,
  head: () => pageHead("Maintenance", "Manage maintenance mode without changing forwarding rules."),
});
function MaintenancePage() { return <div className="space-y-4"><h1 className="text-2xl font-semibold">Maintenance</h1><AdminSetupNotice /><MaintenanceCard /></div>; }
