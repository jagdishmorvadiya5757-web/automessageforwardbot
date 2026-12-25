import { createFileRoute, redirect } from "@tanstack/react-router";
export const Route = createFileRoute("/invite-friends")({ beforeLoad: () => { throw redirect({ to: "/pricing", replace: true }); } });
