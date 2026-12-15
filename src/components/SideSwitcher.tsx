import { Link } from "@tanstack/react-router";
import { ShieldCheck, User } from "lucide-react";
import { useIsAdmin } from "@/hooks/use-is-admin";
import { cn } from "@/lib/utils";

/**
 * "Switch side" control for the owner. Renders nothing unless the server confirms the
 * admin role; the admin routes and server functions check the role again themselves.
 */
export function SideSwitcher({
  current,
  onNavigate,
  tone = "light",
}: {
  current: "user" | "admin";
  onNavigate?: () => void;
  tone?: "light" | "dark";
}) {
  const isAdmin = useIsAdmin();
  if (!isAdmin) return null;
  const item = (active: boolean) =>
    cn(
      "flex items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-sm font-medium transition-colors",
      tone === "dark"
        ? active
          ? "bg-admin-badge text-admin-badge-foreground"
          : "text-admin-sidebar-muted hover:text-admin-sidebar-foreground"
        : active
          ? "bg-primary text-primary-foreground"
          : "text-muted-foreground hover:text-foreground",
    );
  return (
    <div className="space-y-1.5">
      <p
        className={cn(
          "text-xs font-semibold uppercase tracking-wide",
          tone === "dark" ? "text-admin-sidebar-muted" : "text-muted-foreground",
        )}
      >
        Switch side
      </p>
      <div
        className={cn(
          "grid grid-cols-2 gap-1 rounded-xl border p-1",
          tone === "dark" ? "border-admin-sidebar-active bg-admin-sidebar" : "bg-card",
        )}
      >
        <Link
          to="/app/home"
          onClick={onNavigate}
          aria-current={current === "user" ? "page" : undefined}
          className={item(current === "user")}
        >
          <User className="h-4 w-4 shrink-0" /> User side
        </Link>
        <Link
          to="/admin"
          onClick={onNavigate}
          aria-current={current === "admin" ? "page" : undefined}
          className={item(current === "admin")}
        >
          <ShieldCheck className="h-4 w-4 shrink-0" /> Admin side
        </Link>
      </div>
    </div>
  );
}
