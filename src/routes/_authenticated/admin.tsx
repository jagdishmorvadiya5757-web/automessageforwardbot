import { createFileRoute, Link, Outlet, redirect } from "@tanstack/react-router";
import { ShieldCheck } from "lucide-react";
import { amIAdmin } from "@/lib/license.functions";
import { SideSwitcher } from "@/components/SideSwitcher";

// Admin panel shell. The role is confirmed by the server before anything renders;
// every admin server function checks it again on its own.
export const Route = createFileRoute("/_authenticated/admin")({
  beforeLoad: async () => {
    let ok = false;
    try {
      ok = (await amIAdmin()).isAdmin === true;
    } catch {
      ok = false;
    }
    if (!ok) throw redirect({ to: "/app/home" });
  },
  component: AdminLayout,
});

const links = [
  { to: "/admin", label: "Overview" },
  { to: "/app/admin", label: "Users, plans & tools" },
  { to: "/app/health", label: "Health" },
  { to: "/app/worker", label: "Worker" },
] as const;

function AdminLayout() {
  return (
    <div className="admin-theme min-h-svh bg-background text-foreground">
      <header className="bg-admin-sidebar text-admin-sidebar-foreground">
        <div className="mx-auto grid w-full max-w-5xl grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-3 py-3 sm:px-4">
          <span className="flex min-w-0 items-center gap-2 font-semibold">
            <ShieldCheck className="h-5 w-5 shrink-0" />
            <span className="truncate">ForwardFlow</span>
            <span className="shrink-0 rounded-md bg-admin-badge px-1.5 py-0.5 text-[11px] font-bold tracking-wider text-admin-badge-foreground">
              ADMIN
            </span>
          </span>
        </div>
        <nav aria-label="Admin sections" className="mx-auto flex w-full max-w-5xl gap-1 overflow-x-auto px-3 pb-2 sm:px-4">
          {links.map((l) => (
            <Link
              key={l.to}
              to={l.to}
              activeOptions={{ exact: true }}
              activeProps={{ className: "bg-admin-sidebar-active text-admin-sidebar-foreground" }}
              className="shrink-0 whitespace-nowrap rounded-lg px-3 py-1.5 text-sm text-admin-sidebar-muted transition-colors hover:text-admin-sidebar-foreground"
            >
              {l.label}
            </Link>
          ))}
        </nav>
        <div className="mx-auto w-full max-w-5xl px-3 pb-3 sm:px-4">
          <div className="max-w-xs">
            <SideSwitcher current="admin" tone="dark" />
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-5xl px-3 py-6 sm:px-4 sm:py-8">
        <Outlet />
      </main>
    </div>
  );
}
