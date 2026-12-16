import { createFileRoute, redirect } from "@tanstack/react-router";

// Old address: this page now lives in the admin panel, which checks the admin role on the server.
export const Route = createFileRoute("/_authenticated/app/worker")({
  beforeLoad: () => {
    throw redirect({ to: "/admin/worker", replace: true });
  },
});
