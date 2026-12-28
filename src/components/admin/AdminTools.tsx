import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import {
  getAdminTools, setMaintenance, setPlatformPause, setWatermarkText, createAnnouncement, setAnnouncementActive, runLogCleanupNow,
} from "@/lib/system.functions";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";

const ACTION_LABELS: Record<string, string> = {
  maintenance_on: "Maintenance ON",
  maintenance_off: "Maintenance OFF",
  broadcast_sent: "Message bheja",
  broadcast_shown: "Message dobara dikhaya",
  broadcast_hidden: "Message chhupaya",
  platform_pause_on: "Sabki forwarding PAUSE",
  platform_pause_off: "Sabki forwarding RESUME",
  watermark_changed: "Watermark badla",
  logs_cleaned: "Purane logs delete",
  user_blocked: "User block",
  user_unblocked: "User unblock",
};

/** Shared data and save helper for the admin system cards; each card uses the same cached query. */
function useAdminTools() {
  const qc = useQueryClient();
  const fn = useServerFn(getAdminTools);
  const q = useQuery({ queryKey: ["admin-tools"], queryFn: () => fn(), retry: false });
  const [busy, setBusy] = useState(false);
  async function run(f: () => Promise<unknown>, ok: string) {
    setBusy(true);
    try {
      await f();
      toast.success(ok);
      qc.invalidateQueries({ queryKey: ["admin-tools"] });
      qc.invalidateQueries({ queryKey: ["system-notices"] });
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return { q, d: q.data, busy, run };
}

/** Shown when the admin tables are missing on the server. */
export function AdminSetupNotice() {
  const { q, d } = useAdminTools();
  if (!q.isError && !d?.setupNeeded) return null;
  return (
    <Card className="border-destructive/50">
      <CardContent className="p-3 text-sm text-destructive">
        Server par database update chahiye (09_admin_tools.sql). {q.isError && (q.error as Error).message}
      </CardContent>
    </Card>
  );
}

export function AnnouncementsCard() {
  const { d, busy, run } = useAdminTools();
  const annFn = useServerFn(createAnnouncement);
  const toggleFn = useServerFn(setAnnouncementActive);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [tone, setTone] = useState<"info" | "success" | "warning">("info");
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Sabhi users ko message</CardTitle>
        <CardDescription>Har user ke dashboard ke upar dikhega.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-2">
        <Input placeholder="Title" value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} />
        <Textarea placeholder="Message" value={body} maxLength={1000} onChange={(e) => setBody(e.target.value)} />
        <div className="flex flex-wrap gap-2">
          {(["info", "success", "warning"] as const).map((t) => (
            <Button key={t} size="sm" variant={tone === t ? "default" : "outline"} onClick={() => setTone(t)}>
              {t === "info" ? "Info" : t === "success" ? "Offer" : "Warning"}
            </Button>
          ))}
        </div>
        <Button
          disabled={busy || !title.trim()}
          onClick={() =>
            run(async () => {
              await annFn({ data: { title, body, tone } });
              setTitle("");
              setBody("");
            }, "Message sabko bhej diya")
          }
        >
          Send to all users
        </Button>
        <div className="space-y-2 pt-2">
          {d?.announcements.length === 0 && (
            <p className="text-sm text-muted-foreground">Abhi koi message nahi bheja.</p>
          )}
          {d?.announcements.map((a) => (
            <div key={a.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-md border p-2 text-sm">
              <div className="min-w-0">
                <p className="truncate font-medium">{a.title}</p>
                <p className="text-xs text-muted-foreground">{new Date(a.created_at).toLocaleString()}</p>
              </div>
              <Switch
                checked={a.active}
                disabled={busy}
                aria-label={`Show "${a.title}"`}
                onCheckedChange={(v) => run(() => toggleFn({ data: { id: a.id, active: v } }), v ? "Dikh raha hai" : "Chhupa diya")}
              />
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

export function MaintenanceCard() {
  const { d, busy, run } = useAdminTools();
  const maintFn = useServerFn(setMaintenance);
  const [mOn, setMOn] = useState(false);
  const [mMsg, setMMsg] = useState("");
  useEffect(() => {
    if (d) {
      setMOn(d.maintenance.enabled);
      setMMsg(d.maintenance.message);
    }
  }, [d]);
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Maintenance mode</CardTitle>
        <CardDescription>ON karne par naye users sign in nahi kar paayenge, sabko notice dikhega (home page par bhi) aur users rules add, edit ya delete nahi kar paayenge. Forwarding chalti rahegi.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-2">
        <div className="flex items-center gap-2">
          <Switch id="maintenance-switch" checked={mOn} onCheckedChange={setMOn} aria-label="Maintenance mode" />
          <span className="text-sm">{mOn ? "ON" : "OFF"}</span>
        </div>
        <Input placeholder="Notice (optional)" value={mMsg} maxLength={300} onChange={(e) => setMMsg(e.target.value)} />
        <Button disabled={busy || !d} onClick={() => run(() => maintFn({ data: { enabled: mOn, message: mMsg } }), "Save ho gaya")}>
          Save
        </Button>
      </CardContent>
    </Card>
  );
}

export function PlatformPauseCard() {
  const { d, busy, run } = useAdminTools();
  const pauseFn = useServerFn(setPlatformPause);
  const on = d?.platformPaused ?? false;
  return (
    <Card className={on ? "border-destructive/60" : undefined}>
      <CardHeader>
        <CardTitle className="text-base">Emergency pause (sabhi users)</CardTitle>
        <CardDescription>ON karne par har account ki forwarding ruk jaati hai. Kisi ka rule ya on/off state nahi badalta. Worker agle check (lagbhag 1 minute) me ise padhta hai.</CardDescription>
      </CardHeader>
      <CardContent className="flex items-center gap-2">
        <Switch
          id="platform-pause-switch"
          checked={on}
          disabled={busy || !d}
          aria-label="Pause forwarding for all users"
          onCheckedChange={(v) => run(() => pauseFn({ data: { enabled: v } }), v ? "Sabki forwarding pause" : "Forwarding resume")}
        />
        <span className="text-sm">{on ? "PAUSED" : "Running"}</span>
      </CardContent>
    </Card>
  );
}

export function WatermarkCard() {
  const { d, busy, run } = useAdminTools();
  const saveFn = useServerFn(setWatermarkText);
  const [text, setText] = useState("");
  useEffect(() => {
    if (d) setText(d.watermark);
  }, [d]);
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Website watermark</CardTitle>
        <CardDescription>Premium (₹99) users ki har forwarded post ke end me ye line judti hai. Premium Pro aur admin par nahi. Khali chhodne par default line lagegi.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-2">
        <Input aria-label="Watermark text" value={text} maxLength={120} onChange={(e) => setText(e.target.value)} />
        <Button disabled={busy || !d} onClick={() => run(() => saveFn({ data: { text } }), "Watermark save ho gaya")}>
          Save watermark
        </Button>
      </CardContent>
    </Card>
  );
}

export function LogCleanupCard() {
  const { d, busy, run } = useAdminTools();
  const cleanFn = useServerFn(runLogCleanupNow);
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Purane logs</CardTitle>
        <CardDescription>
          {d?.cleanup.retentionDays ?? 30} din se purani activity apne aap delete hoti hai (har 6 ghante check).
          {d?.cleanup.at && ` Last: ${new Date(d.cleanup.at).toLocaleString()} · ${d.cleanup.deleted ?? 0} delete.`}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Button variant="outline" disabled={busy} onClick={() => run(() => cleanFn(), "Cleanup ho gaya")}>
          Abhi clean karo
        </Button>
      </CardContent>
    </Card>
  );
}

export function AuditCard() {
  const { d } = useAdminTools();
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Admin record</CardTitle>
        <CardDescription>Admin ne kya-kya badla (last 100).</CardDescription>
      </CardHeader>
      <CardContent className="space-y-1">
        {d?.audit.length === 0 && <p className="text-sm text-muted-foreground">Abhi koi record nahi.</p>}
        {d?.audit.map((r) => (
          <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 border-b py-1.5 text-sm last:border-0">
            <Badge variant="outline">{ACTION_LABELS[r.action] ?? r.action}</Badge>
            <span className="min-w-0 flex-1 truncate text-xs text-muted-foreground">
              {Object.entries(r.detail ?? {}).filter(([key, value]) => !/user.?id|^id$/i.test(key) && !/^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(String(value))).map(([, value]) => value).filter(Boolean).join(" · ")}
            </span>
            <span className="shrink-0 text-xs text-muted-foreground">{new Date(r.created_at).toLocaleString()}</span>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
