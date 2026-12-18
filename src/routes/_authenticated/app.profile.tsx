import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { clearStoredSession, getStoredUser } from "@/lib/direct-session";
import { getMySubscription } from "@/lib/subscription.functions";
import {
  getMyProfile,
  getMySettings,
  updateMyProfile,
  updateMySettings,
  type MySettings,
} from "@/lib/profile.functions";
import { PublicIdChip } from "@/components/account/PublicIdChip";
import { MaskedPhone } from "@/components/account/MaskedPhone";
import { isRealName, NAME_MAX, NAME_MIN } from "@/lib/display-name";
import { readAvatar } from "@/lib/avatar-image";
import { getWallet } from "@/lib/wallet.functions";
import { pageHead } from "@/lib/page-head";
import { TIMEZONES, isKnownTimezone } from "@/lib/timezones";
import { Switch } from "@/components/ui/switch";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { NEWS_CHANNEL_URL } from "@/config/links";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import {
  Wallet,
  ArrowLeftRight,
  ReceiptText,
  CreditCard,
  UserCog,
  BookOpen,
  LifeBuoy,
  Megaphone,
  ScrollText,
  FileText,
  ShieldCheck,
  Trash2,
  LogOut,
  ChevronRight,
  Pencil,
  Camera,
  Loader2,
  SlidersHorizontal,
  type LucideIcon,
} from "lucide-react";

export const Route = createFileRoute("/_authenticated/app/profile")({
  component: ProfilePage,
  head: () => pageHead("Profile", "Edit your name, account settings, time zone and forwarding preferences."),
});

function ProfilePage() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const fetchSub = useServerFn(getMySubscription);
  const fetchProfile = useServerFn(getMyProfile);
  const saveProfile = useServerFn(updateMyProfile);
  const walletFn = useServerFn(getWallet);
  const walletQ = useQuery({ queryKey: ["wallet"], queryFn: () => walletFn({}) });
  const [email, setEmail] = useState<string | null>(null);

  // Profile editor state
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState("");
  const [profileEmail, setProfileEmail] = useState("");
  const [avatar, setAvatar] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setEmail(getStoredUser()?.email ?? null);
  }, []);

  const { data: sub } = useQuery({
    queryKey: ["my-subscription"],
    queryFn: () => fetchSub(),
  });

  const { data: profile } = useQuery({
    queryKey: ["my-profile"],
    queryFn: () => fetchProfile(),
  });

  useEffect(() => {
    if (profile) {
      setName(profile.name ?? "");
      setProfileEmail(profile.email ?? "");
      setAvatar(profile.avatarUrl ?? null);
    }
  }, [profile]);

  const saveMut = useMutation({
    mutationFn: () =>
      saveProfile({ data: { name: name.trim(), email: profileEmail.trim(), avatarUrl: avatar } }),
    onSuccess: () => {
      toast.success("Profile saved");
      setEditing(false);
      qc.invalidateQueries({ queryKey: ["my-profile"] });
    },
    onError: (e) => toast.error("Save failed", { description: (e as Error).message }),
  });

  const fetchSettings = useServerFn(getMySettings);
  const saveSettings = useServerFn(updateMySettings);
  const { data: settings } = useQuery({
    queryKey: ["my-settings"],
    queryFn: () => fetchSettings(),
  });

  // Optimistic save: the control changes at once and rolls back if the save fails.
  const settingsMut = useMutation({
    mutationFn: (patch: Partial<MySettings>) => saveSettings({ data: patch }),
    onMutate: async (patch) => {
      await qc.cancelQueries({ queryKey: ["my-settings"] });
      const prev = qc.getQueryData<MySettings>(["my-settings"]);
      if (prev) qc.setQueryData<MySettings>(["my-settings"], { ...prev, ...patch });
      return { prev };
    },
    onSuccess: (_r, patch) => {
      if (patch.globalPaused !== undefined) {
        toast.success(patch.globalPaused ? "All forwarding paused" : "Forwarding resumed");
      } else {
        toast.success("Time zone saved");
      }
    },
    onError: (e, _patch, ctx) => {
      if (ctx?.prev) qc.setQueryData(["my-settings"], ctx.prev);
      toast.error("Could not save", { description: (e as Error).message });
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ["my-settings"] }),
  });

  async function pickAvatar(file: File | undefined) {
    if (!file) return;
    try { setAvatar(await readAvatar(file)); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Could not read that photo"); }
  }

  async function signOut() {
    await qc.cancelQueries();
    qc.clear();
    clearStoredSession();
    navigate({ to: "/auth", replace: true });
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">Settings & profile</h1>
        <p className="text-sm text-muted-foreground">Your profile, wallet and support.</p>
      </div>

      {/* Profile */}
      <Card>
        <CardHeader className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 pb-2">
          <CardTitle className="flex min-w-0 items-center gap-2 text-base">
            <UserCog className="h-4 w-4 shrink-0 text-primary" /> My profile
          </CardTitle>
          <Badge variant={sub?.isActive ? "default" : "destructive"} className="shrink-0">
            {sub?.isActive ? "Active" : "Expired"}
          </Badge>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center gap-4">
            <div className="relative shrink-0">
              {avatar ? (
                <img
                  src={avatar}
                  alt="Profile"
                  className="h-16 w-16 rounded-full object-cover"
                />
              ) : (
                <div className="flex h-16 w-16 items-center justify-center rounded-full bg-primary/10 text-xl font-semibold text-primary">
                  {(name || email || "?").charAt(0).toUpperCase()}
                </div>
              )}
              {editing && (
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="absolute -bottom-1 -right-1 flex h-7 w-7 items-center justify-center rounded-full bg-primary text-primary-foreground shadow"
                  aria-label="Change photo"
                >
                  <Camera className="h-3.5 w-3.5" />
                </button>
              )}
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => pickAvatar(e.target.files?.[0])}
              />
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-base font-medium text-foreground">
                {profile?.name || email || "Account"}
              </p>
              <div className="mt-1"><PublicIdChip publicId={profile?.publicId} /></div>
              <div className="mt-2"><MaskedPhone phone={profile?.phone} /></div>
              <p className="text-xs capitalize text-muted-foreground">
                {sub?.plan ?? "—"} plan
                {sub?.daysLeft != null ? ` · ${sub.daysLeft} days left` : ""}
              </p>
            </div>
            {!editing && (
              <Button variant="outline" size="sm" className="shrink-0" onClick={() => setEditing(true)}>
                <Pencil className="mr-1.5 h-3.5 w-3.5" /> Edit
              </Button>
            )}
          </div>

          {editing && (
            <div className="space-y-3 rounded-lg border p-3">
              <div className="grid gap-1.5">
                <Label htmlFor="pf-name">Name</Label>
                <Input
                  id="pf-name"
                  value={name}
                  minLength={NAME_MIN}
                  maxLength={NAME_MAX}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Your name"
                />
              </div>
              <p className="text-xs text-muted-foreground">Your name must be 2–40 characters, not a phone number.</p>
              <div className="grid gap-1.5">
                <Label htmlFor="pf-email">Email (for feature updates)</Label>
                <Input
                  id="pf-email"
                  type="email"
                  value={profileEmail}
                  maxLength={255}
                  onChange={(e) => setProfileEmail(e.target.value)}
                  placeholder="you@example.com"
                />
              </div>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  disabled={saveMut.isPending || !isRealName(name)}
                  onClick={() => saveMut.mutate()}
                >
                  {saveMut.isPending && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
                  Save
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setEditing(false);
                    setName(profile?.name ?? "");
                    setProfileEmail(profile?.email ?? "");
                    setAvatar(profile?.avatarUrl ?? null);
                  }}
                >
                  Cancel
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Forwarding settings */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-base">
            <SlidersHorizontal className="h-4 w-4 shrink-0 text-primary" /> Forwarding settings
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
            <div className="min-w-0">
              <Label htmlFor="pf-pause">Pause all forwarding</Label>
              <p className="text-xs text-muted-foreground">
                Stops every rule at once. Your rules keep their own on/off state.
              </p>
            </div>
            <Switch
              id="pf-pause"
              className="shrink-0"
              checked={settings?.globalPaused ?? false}
              disabled={!settings}
              onCheckedChange={(v) => settingsMut.mutate({ globalPaused: v })}
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="pf-timezone">Time zone</Label>
            <Select
              value={settings?.timezone ?? ""}
              disabled={!settings}
              onValueChange={(v) => {
                if (v !== settings?.timezone) settingsMut.mutate({ timezone: v });
              }}
            >
              <SelectTrigger id="pf-timezone" className="w-full">
                <SelectValue placeholder="Loading…" />
              </SelectTrigger>
              <SelectContent>
                {settings && !isKnownTimezone(settings.timezone) && (
                  <SelectItem value={settings.timezone}>{settings.timezone}</SelectItem>
                )}
                {TIMEZONES.map((t) => (
                  <SelectItem key={t.value} value={t.value}>
                    {t.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">
              Used as the default for new rule schedules.
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Wallet */}
      <Card>
        <CardHeader className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 pb-2">
          <CardTitle className="flex min-w-0 items-center gap-2 text-base">
            <Wallet className="h-4 w-4 shrink-0 text-primary" /> Wallet & credits
          </CardTitle>
          <Badge variant="secondary" className="shrink-0">{walletQ.data?.balance ?? "—"} credits</Badge>
        </CardHeader>
        <CardContent className="space-y-1">
          <LinkRow icon={CreditCard} label="Buy credits" to="/pricing" />
          <LinkRow icon={ArrowLeftRight} label="Transfer credits" to="/app/rewards" />
          <LinkRow icon={ReceiptText} label="Credit transactions" to="/app/rewards" />
          <Link
            to="/app/plan"
            className="flex items-center gap-3 rounded-lg px-2 py-3 transition-colors hover:bg-accent"
          >
            <CreditCard className="h-4 w-4 shrink-0 text-muted-foreground" />
            <span className="min-w-0 flex-1 truncate text-sm">My subscriptions</span>
            <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
          </Link>
        </CardContent>
      </Card>

      {/* Support */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-base">
            <LifeBuoy className="h-4 w-4 shrink-0 text-primary" /> Support & legal
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-1">
          <LinkRow icon={BookOpen} label="Setup instructions" to="/how-it-works" />
          <LinkRow icon={LifeBuoy} label="Customer support" to="/contact" />
          {NEWS_CHANNEL_URL && (
            <a
              href={NEWS_CHANNEL_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="flex w-full items-center gap-3 rounded-lg px-2 py-3 text-left transition-colors hover:bg-accent"
            >
              <Megaphone className="h-4 w-4 shrink-0 text-muted-foreground" />
              <span className="min-w-0 flex-1 truncate text-sm">Join news channel</span>
              <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
            </a>
          )}
          <Link
            to="/app/logs"
            className="flex items-center gap-3 rounded-lg px-2 py-3 transition-colors hover:bg-accent"
          >
            <ScrollText className="h-4 w-4 shrink-0 text-muted-foreground" />
            <span className="min-w-0 flex-1 truncate text-sm">Error & activity logs</span>
            <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
          </Link>
          <LinkRow icon={FileText} label="Terms of use" to="/terms" />
          <LinkRow icon={ShieldCheck} label="Privacy policy" to="/privacy" />
          <LinkRow icon={Trash2} label="Delete my account" to="/contact" destructive />
        </CardContent>
      </Card>

      <Button variant="outline" className="w-full" onClick={signOut}>
        <LogOut className="mr-2 h-4 w-4" /> Log out
      </Button>
    </div>
  );
}

function LinkRow({
  icon: Icon,
  label,
  to,
  destructive,
}: {
  icon: LucideIcon;
  label: string;
  to: "/terms" | "/privacy" | "/how-it-works" | "/contact" | "/pricing" | "/app/rewards";
  destructive?: boolean;
}) {
  return (
    <Link
      to={to}
      {...(to === "/app/rewards" ? { hash: "wallet" } : {})}
      className="flex w-full items-center gap-3 rounded-lg px-2 py-3 text-left transition-colors hover:bg-accent"
    >
      <Icon className={`h-4 w-4 shrink-0 ${destructive ? "text-destructive" : "text-muted-foreground"}`} />
      <span className={`min-w-0 flex-1 truncate text-sm ${destructive ? "text-destructive" : ""}`}>
        {label}
      </span>
      <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
    </Link>
  );
}
