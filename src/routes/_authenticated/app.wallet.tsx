import { createFileRoute, redirect } from "@tanstack/react-router";
export const Route = createFileRoute("/_authenticated/app/wallet")({
  beforeLoad: () => { throw redirect({ to: "/app/home", replace: true }); },
});
