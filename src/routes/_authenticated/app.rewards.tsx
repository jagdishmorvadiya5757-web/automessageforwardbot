import { createFileRoute, redirect } from "@tanstack/react-router";
export const Route = createFileRoute("/_authenticated/app/rewards")({
  beforeLoad: () => { throw redirect({ to: "/app/home", replace: true }); },
});
