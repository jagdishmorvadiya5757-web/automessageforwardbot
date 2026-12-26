import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { listChannels, requestChannelSync, type ChannelRow } from "@/lib/rules.functions";
import { CHANNEL_SECTIONS, channelInSection, channelMatches } from "@/lib/channel-sections";
import { pageHead } from "@/lib/page-head";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { toast } from "sonner";
import { RefreshCw, Radio, Users, Bot, Search, Copy, Lock, Globe } from "lucide-react";
import { useEffect, useState } from "react";

export const Route = createFileRoute("/_authenticated/app/channels")({
  validateSearch: (s: Record<string, unknown>): { q?: string; section?: string } => ({
    ...(typeof s["q"] === "string" && s["q"] ? { q: s["q"] } : {}),
    ...(typeof s["section"] === "string" && s["section"] ? { section: s["section"] } : {}),
  }),
  head: () => pageHead("Channels", "Browse synced public and private chats, find posting destinations and copy Telegram Chat IDs."),
  component: ChannelsPage,
});

const KIND_ICON: Record<string, typeof Radio> = { channel: Radio, group: Users, bot: Bot };

function ChannelsPage() {
  const qc = useQueryClient();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const q = search.q ?? "";
  const section = CHANNEL_SECTIONS.find(s => s.key === search.section)?.key ?? "all";
  const [checking, setChecking] = useState(false);
  const listChannelsFn = useServerFn(listChannels);
  const requestChannelSyncFn = useServerFn(requestChannelSync);
  const channelsQ = useQuery({
    queryKey: ["channels"],
    queryFn: (): Promise<ChannelRow[]> => listChannelsFn({}),
    refetchInterval: checking ? 5000 : false,
  });
  const channels = channelsQ.data ?? [];
  useEffect(() => {
    if (!checking) return;
    const timer = window.setTimeout(() => setChecking(false), 60000);
    return () => window.clearTimeout(timer);
  }, [checking]);
  const resync = useMutation({
    mutationFn: () => requestChannelSyncFn({}),
    onSuccess: () => {
      setChecking(true);
      qc.invalidateQueries({ queryKey: ["channels"] });
      toast.success("Sync requested", { description: "Checking for updated chats for up to a minute. Your Telegram worker must be connected." });
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const filtered = channels.filter(c => channelInSection(c, section) && channelMatches(c, q));
  async function copyId(c: ChannelRow) {
    try {
      await navigator.clipboard.writeText(c.chat_id);
      toast.success("Chat ID copied", { description: "In Rules, choose Type manually… and paste this ID." });
    } catch {
      toast.error("Could not copy. Select and copy the Chat ID shown on the card.");
    }
  }
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold text-foreground">Channels</h1>
          <p className="text-sm text-muted-foreground">Chats your connected Telegram account has joined.</p>
        </div>
        <Button variant="outline" disabled={resync.isPending} onClick={() => resync.mutate()}>
          <RefreshCw className="mr-2 h-4 w-4" /> Resync
        </Button>
      </div>
      <div className="rounded-xl border border-sky-line bg-paper p-4 text-sm">
        <p className="font-medium">Can't find a chat?</p>
        <p className="mt-1 text-muted-foreground">Click Resync, choose a section below, then search or scroll. For a renamed chat, copy its Chat ID and paste it into the rule dropdown's Type manually… option.</p>
        <p className="mt-2 text-xs text-muted-foreground">Can post means a recorded posting permission, not necessarily admin status. Personal and Premium users are not included in the current sync.</p>
        <Link to="/faqs" className="mt-2 inline-block font-medium text-sky underline">Read channel FAQs</Link>
      </div>
      <nav aria-label="Chat sections" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {CHANNEL_SECTIONS.map(s => <Button key={s.key} variant={section === s.key ? "default" : "outline"} aria-pressed={section === s.key}
          className="h-auto min-h-11 justify-between gap-1 whitespace-normal px-3 py-2 text-left text-xs sm:text-sm"
          onClick={() => navigate({ to: ".", search: prev => ({ ...prev, section: s.key === "all" ? undefined : s.key }), resetScroll: false })}>
          <span>{s.label}</span><span className="shrink-0 text-xs opacity-75">{channels.filter(c => channelInSection(c, s.key)).length}</span>
        </Button>)}
      </nav>
      <div className="relative">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input aria-label="Search chats" className="pl-9" placeholder="Search name, @username or Chat ID…" value={q}
          onChange={e => navigate({ to: ".", search: prev => ({ ...prev, q: e.target.value || undefined }), replace: true, resetScroll: false })} />
      </div>
      {checking && <p role="status" className="text-xs text-muted-foreground">Sync requested. Checking the list every 5 seconds for up to a minute; this is not a completion confirmation.</p>}
      {channelsQ.isError && <div role="alert" className="rounded-xl border p-4 text-sm text-destructive">Could not load chats. <Button variant="outline" size="sm" onClick={() => channelsQ.refetch()}>Retry chats</Button></div>}
      {channelsQ.isPending ? <p className="text-sm text-muted-foreground">Loading…</p> : !channelsQ.isError && channels.length === 0 ? (
        <Card><CardHeader><CardTitle>No channels synced yet</CardTitle><CardDescription>Connect your Telegram account first, then click Resync to request your joined chats.</CardDescription></CardHeader></Card>
      ) : <>
        <p className="text-xs text-muted-foreground">{filtered.length} matching chats · {CHANNEL_SECTIONS.find(s => s.key === section)?.label}</p>
        {filtered.length === 0 && !channelsQ.isError && <Card><CardContent className="space-y-3 p-4"><p className="text-sm text-muted-foreground">No chats match this section and search.</p><Button variant="outline" size="sm" onClick={() => navigate({ to: ".", search: {}, resetScroll: false })}>Show all chats</Button></CardContent></Card>}
        <div className="grid gap-2">
          {filtered.map(c => {
            const Icon = KIND_ICON[c.kind] ?? Radio;
            return <Card key={c.id} aria-label={c.title}>
              <CardContent className="space-y-3 p-3 sm:p-4">
                <div className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-3">
                  <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-muted"><Icon className="h-4 w-4 text-muted-foreground" /></span>
                  <div className="min-w-0"><p className="break-words font-medium text-foreground">{c.title}</p>
                    {c.username && <p className="break-all text-xs text-muted-foreground">@{c.username}</p>}
                    <div className="mt-2 flex flex-wrap gap-1.5"><Badge variant="secondary">{c.kind}</Badge>
                      {(c.kind === "channel" || c.kind === "group") && <Badge variant="outline">{c.username ? <Globe className="mr-1 h-3 w-3" /> : <Lock className="mr-1 h-3 w-3" />}{c.username ? "Public" : "Private"}</Badge>}
                      {c.can_post && <Badge>Can post</Badge>}
                    </div>
                  </div>
                </div>
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 border-t pt-2">
                  <p className="min-w-0 select-text break-all font-mono text-xs text-muted-foreground">Chat ID: {c.chat_id}</p>
                  <Button size="sm" variant="outline" aria-label={`Copy Chat ID for ${c.title}`} onClick={() => copyId(c)}><Copy className="mr-1.5 h-3.5 w-3.5" />Copy ID</Button>
                </div>
              </CardContent>
            </Card>;
          })}
        </div>
      </>}
    </div>
  );
}
