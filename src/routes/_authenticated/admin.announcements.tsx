import { createFileRoute } from "@tanstack/react-router";
import { AnnouncementsCard, AdminSetupNotice } from "@/components/admin/AdminTools";
import { pageHead } from "@/lib/page-head";
export const Route = createFileRoute("/_authenticated/admin/announcements")({
  component: AnnouncementsPage,
  head: () => pageHead("Announcements", "Manage the global banner shown to every user."),
});
function AnnouncementsPage() { return <div className="space-y-4"><h1 className="text-2xl font-semibold">Announcements</h1><AdminSetupNotice /><AnnouncementsCard /></div>; }
