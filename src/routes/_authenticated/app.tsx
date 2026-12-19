import { createFileRoute, Outlet, Link, useNavigate, useLocation } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getMyProfile } from "@/lib/profile.functions";
import { isRealName } from "@/lib/display-name";
import { useSignOut } from "@/hooks/use-sign-out";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import {
  Send,
  LayoutGrid,
  ListChecks,
  ScrollText,
  LogOut,
  Phone,
  Radio,
  CreditCard,
  UserCog,
  Gift,
  Menu,
  Loader2,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { TrialBanner } from "@/components/TrialBanner";
import { SystemNotices } from "@/components/SystemNotices";
import { SideSwitcher } from "@/components/SideSwitcher";
import { UserAvatar } from "@/components/account/UserAvatar";

export const Route = createFileRoute("/_authenticated/app")({
  component: AppLayout,
});

// The user panel has exactly these eight sections.
const nav = [
  { to: "/app/home", label: "Home", icon: LayoutGrid, exact: false },
  { to: "/app", label: "Rules", icon: ListChecks, exact: true },
  { to: "/app/channels", label: "Channels", icon: Radio, exact: false },
  { to: "/app/login", label: "Telegram", icon: Phone, exact: false },
  { to: "/app/logs", label: "Activity", icon: ScrollText, exact: false },
  { to: "/app/rewards", label: "Rewards", icon: Gift, exact: false },
  { to: "/app/plan", label: "Plan", icon: CreditCard, exact: false },
  { to: "/app/profile", label: "Profile", icon: UserCog, exact: false },
] as const;

function AppLayout() {
  const location = useLocation();
  const navigate = useNavigate();
  const signOut = useSignOut();
  const [open, setOpen] = useState(false);
  const fetchProfile = useServerFn(getMyProfile);
  const profileQ = useQuery({
    queryKey: ["my-profile"],
    queryFn: () => fetchProfile(),
    retry: 1,
  });

  const needsName = profileQ.isSuccess && !!profileQ.data && !isRealName(profileQ.data.name);
  useEffect(() => {
    if (needsName) navigate({ to: "/welcome", replace: true });
  }, [needsName, navigate]);

  if (profileQ.isPending || needsName) {
    return (
      <div className="sky-theme grid min-h-svh place-items-center bg-sky-soft">
        <Loader2 className="h-6 w-6 animate-spin text-sky" aria-label="Loading" />
      </div>
    );
  }
  // A failed profile read lets the user through rather than trapping them in onboarding.
  const profile = profileQ.data;
  const isActive = (n: (typeof nav)[number]) =>
    n.exact ? location.pathname === n.to || location.pathname === `${n.to}/` : location.pathname.startsWith(n.to);

  return (
    <div className="sky-theme min-h-svh bg-sky-soft text-foreground">
      <header className="sticky top-0 z-10 border-b border-sky-line bg-paper/95 shadow-paper backdrop-blur">
        <div className="mx-auto grid w-full max-w-5xl grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 px-3 py-3 sm:px-4">
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="shrink-0" aria-label="Open menu">
                <Menu className="h-5 w-5" />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="sky-theme flex w-72 flex-col gap-0 bg-paper p-0 text-foreground">
              <SheetHeader className="border-b border-sky-line p-4 text-left">
                <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3">
                  <UserAvatar name={profile?.name} src={profile?.avatarUrl} className="h-10 w-10 text-base" />
                  <div className="min-w-0">
                    <SheetTitle className="truncate text-base">
                      {isRealName(profile?.name) ? profile.name : "ForwardFlow"}
                    </SheetTitle>
                    <SheetDescription className="truncate font-mono text-xs">
                      {profile?.publicId ?? "Menu"}
                    </SheetDescription>
                  </div>
                </div>
              </SheetHeader>
              <nav className="flex-1 space-y-1 overflow-y-auto p-3" aria-label="Sections">
                {nav.map((n) => (
                  <Link
                    key={n.to}
                    to={n.to}
                    onClick={() => setOpen(false)}
                    className={cn(
                      "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
                      isActive(n) ? "bg-sky-soft text-sky" : "text-foreground hover:bg-sky-soft",
                    )}
                  >
                    <n.icon className="h-4 w-4 shrink-0" />
                    {n.label}
                  </Link>
                ))}
              </nav>
              <div className="space-y-3 border-t border-sky-line p-3">
                <SideSwitcher current="user" onNavigate={() => setOpen(false)} />
                <Button variant="outline" className="w-full" onClick={signOut}>
                  <LogOut className="mr-2 h-4 w-4" /> Sign out
                </Button>
              </div>
            </SheetContent>
          </Sheet>
          <Link to="/app/home" className="flex min-w-0 items-center gap-2 font-display font-extrabold text-sky-ink">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-sky text-sky-foreground shadow-paper">
              <Send className="h-4 w-4" />
            </span>
            <span className="truncate">ForwardFlow</span>
          </Link>
          <Link to="/app/profile" aria-label="Profile" className="shrink-0">
            <UserAvatar name={profile?.name} src={profile?.avatarUrl} className="h-8 w-8 text-sm" />
          </Link>
        </div>
        <nav
          aria-label="Quick access"
          className="mx-auto flex w-full max-w-5xl gap-1 overflow-x-auto px-3 [scrollbar-width:none] sm:px-4 [&::-webkit-scrollbar]:hidden"
        >
          {nav.map((n) => (
            <Link
              key={n.to}
              to={n.to}
              className={cn(
                "flex shrink-0 items-center gap-2 whitespace-nowrap rounded-t-xl border-b-2 px-3 py-2 text-sm font-medium transition-colors",
                isActive(n)
                  ? "border-sky bg-sky-soft text-sky"
                  : "border-transparent text-muted-foreground hover:text-foreground",
              )}
            >
              <n.icon className="h-4 w-4 shrink-0" />
              {n.label}
            </Link>
          ))}
        </nav>
      </header>
      <main className="mx-auto w-full max-w-5xl px-3 py-6 sm:px-4 sm:py-8">
        <SystemNotices />
        <TrialBanner />
        <div className="dashboard-content">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
