import { createFileRoute, Link, Outlet, redirect, useLocation } from "@tanstack/react-router";
import { useState } from "react";
import { Menu, ShieldCheck, LogOut, LayoutGrid, Users, CreditCard, Megaphone, Wrench, Activity, Server, ScrollText } from "lucide-react";
import { amIAdmin } from "@/lib/license.functions";
import { SideSwitcher } from "@/components/SideSwitcher";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { useSignOut } from "@/hooks/use-sign-out";
import { cn } from "@/lib/utils";

// All /admin/* pages inherit this gate. The server verifies the role before any page renders.
// Every admin read/write function independently verifies the role again.
export const Route = createFileRoute("/_authenticated/admin")({
  beforeLoad: async () => {
    let ok = false;
    try { ok = (await amIAdmin()).isAdmin === true; } catch { ok = false; }
    if (!ok) throw redirect({ to: "/app/home" });
  },
  component: AdminLayout,
});

const links = [
  { to: "/admin", label: "Overview", icon: LayoutGrid },
  { to: "/admin/users", label: "Users", icon: Users },
  { to: "/admin/plans", label: "Payments & Plans", icon: CreditCard },
  { to: "/admin/announcements", label: "Announcements", icon: Megaphone },
  { to: "/admin/maintenance", label: "Maintenance", icon: Wrench },
  { to: "/admin/health", label: "System health", icon: Activity },
  { to: "/admin/worker", label: "Worker", icon: Server },
  { to: "/admin/logs", label: "Logs & audit", icon: ScrollText },
] as const;

function AdminLayout() {
  const [open, setOpen] = useState(false);
  const location = useLocation();
  const signOut = useSignOut();
  const nav = (close?: () => void) => (
    <nav aria-label="Admin sections" className="space-y-1 p-3">
      {links.map((l) => {
        const active = l.to === "/admin" ? /^\/admin\/?$/.test(location.pathname) : location.pathname.startsWith(l.to);
        return (
          <Link key={l.to} to={l.to} onClick={close} aria-current={active ? "page" : undefined}
            className={cn("flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium transition-colors",
              active ? "bg-admin-sidebar-active text-admin-sidebar-foreground" : "text-admin-sidebar-muted hover:bg-admin-sidebar-active hover:text-admin-sidebar-foreground")}>
            <l.icon className="h-4 w-4 shrink-0" />{l.label}
          </Link>
        );
      })}
    </nav>
  );
  const logo = <div className="flex items-center gap-2 font-semibold"><ShieldCheck className="h-5 w-5 shrink-0" />ForwardFlow
    <span className="rounded-md bg-admin-badge px-2 py-0.5 text-[11px] font-bold tracking-wider text-admin-badge-foreground">ADMIN</span></div>;
  const footer = (close?: () => void) => <div className="space-y-3 border-t border-admin-sidebar-active p-3">
    <SideSwitcher current="admin" tone="dark" {...(close ? { onNavigate: close } : {})} />
    <Button variant="ghost" className="w-full text-admin-sidebar-foreground hover:bg-admin-sidebar-active hover:text-admin-sidebar-foreground" onClick={signOut}>
      <LogOut className="mr-2 h-4 w-4" /> Sign out
    </Button>
  </div>;
  return (
    <div className="admin-theme min-h-svh bg-background text-foreground lg:pl-64">
      <aside className="fixed inset-y-0 left-0 hidden w-64 flex-col bg-admin-sidebar text-admin-sidebar-foreground lg:flex">
        <div className="border-b border-admin-sidebar-active px-4 py-5">{logo}</div>
        <div className="flex-1 overflow-y-auto">{nav()}</div>{footer()}
      </aside>
      <header className="sticky top-0 z-10 bg-admin-sidebar text-admin-sidebar-foreground shadow-sm">
        <div className="mx-auto flex w-full max-w-6xl items-center gap-3 px-3 py-3 sm:px-6">
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild><Button variant="ghost" size="icon" aria-label="Open admin menu" className="shrink-0 text-admin-sidebar-foreground hover:bg-admin-sidebar-active hover:text-admin-sidebar-foreground">
              <Menu className="h-5 w-5" />
            </Button></SheetTrigger>
            <SheetContent side="left" className="admin-theme flex w-72 flex-col gap-0 border-admin-sidebar-active bg-admin-sidebar p-0 text-admin-sidebar-foreground">
              <SheetHeader className="border-b border-admin-sidebar-active p-4 text-left">
                <SheetTitle className="text-admin-sidebar-foreground">Admin panel</SheetTitle>
                <SheetDescription className="text-admin-sidebar-muted">ForwardFlow management</SheetDescription>
              </SheetHeader>
              <div className="flex-1 overflow-y-auto">{nav(() => setOpen(false))}</div>{footer(() => setOpen(false))}
            </SheetContent>
          </Sheet>
          {logo}
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl px-3 py-6 sm:px-6 sm:py-8"><Outlet /></main>
    </div>
  );
}
