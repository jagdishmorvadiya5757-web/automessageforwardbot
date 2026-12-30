import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getPublicMaintenance, getSystemNotices } from "@/lib/system.functions";
import { addDismissed, linkify, readDismissed } from "@/lib/linkify";
import { Megaphone, PauseCircle, Wrench, X } from "lucide-react";

export const MAINTENANCE_FALLBACK = "Maintenance is in progress. Everything will be back to normal shortly.";

/** Notice text with web links, t.me links and @usernames opening in a new tab. */
export function LinkedText({ text }: { text: string }) {
  return (
    <>
      {linkify(text).map((part, i) =>
        part.href ? (
          <a key={i} href={part.href} target="_blank" rel="noopener noreferrer" className="font-medium text-primary underline break-all">
            {part.text}
          </a>
        ) : (
          <span key={i}>{part.text}</span>
        ),
      )}
    </>
  );
}

export function SystemNotices() {
  const fn = useServerFn(getSystemNotices);
  const { data } = useQuery({ queryKey: ["system-notices"], queryFn: () => fn(), refetchInterval: 120_000, retry: false });
  // Closed notices are remembered in this browser; read after mount so the first render matches the server.
  const [hidden, setHidden] = useState<string[] | null>(null);
  useEffect(() => {
    try { setHidden(readDismissed(window.localStorage)); } catch { setHidden([]); }
  }, []);
  if (!data || hidden === null) return null;
  const list = data.announcements.filter((a) => !hidden.includes(a.id));
  return (
    <div className="mb-4 space-y-2 empty:hidden">
      {data.maintenance.enabled && (
        <div role="status" className="flex gap-3 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm">
          <Wrench className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
          <p className="min-w-0"><LinkedText text={data.maintenance.message || MAINTENANCE_FALLBACK} /></p>
        </div>
      )}
      {data.platformPaused && (
        <div role="status" className="flex gap-3 rounded-lg border border-warning bg-warning/20 p-3 text-sm">
          <PauseCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <p className="min-w-0">Forwarding is temporarily paused for all accounts by the ForwardFlow team. Your rules are safe and will resume automatically.</p>
        </div>
      )}
      {list.map((a) => (
        <div
          key={a.id}
          className={`flex gap-3 rounded-lg border p-3 text-sm ${
            a.tone === "warning" ? "border-warning/40 bg-warning/10" : a.tone === "success" ? "border-success/40 bg-success/10" : "border-primary/30 bg-primary/5"
          }`}
        >
          <Megaphone className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
          <div className="min-w-0 flex-1">
            <p className="font-medium">{a.title}</p>
            {a.body && <p className="whitespace-pre-wrap text-muted-foreground"><LinkedText text={a.body} /></p>}
          </div>
          <button
            type="button"
            aria-label={`Close announcement ${a.title}`}
            onClick={() => {
              try { setHidden(addDismissed(window.localStorage, a.id)); }
              catch { setHidden((h) => [...(h ?? []), a.id]); }
            }}
            className="shrink-0 self-start text-muted-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ))}
    </div>
  );
}

/** Thin bar on public pages while maintenance is on. Loads after the page, so it never slows it down. */
export function PublicMaintenanceBanner() {
  const fn = useServerFn(getPublicMaintenance);
  const { data } = useQuery({ queryKey: ["public-maintenance"], queryFn: () => fn(), staleTime: 60_000, retry: false });
  if (!data?.enabled) return null;
  return (
    <div role="status" className="flex items-start justify-center gap-2 bg-destructive px-4 py-2 text-center text-sm font-medium text-destructive-foreground">
      <Wrench className="mt-0.5 h-4 w-4 shrink-0" />
      <p className="min-w-0">{data.message || MAINTENANCE_FALLBACK}</p>
    </div>
  );
}
