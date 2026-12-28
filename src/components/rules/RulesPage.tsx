import { useState, useRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  deleteRule,
  listChannels,
  listRules,
  resetRuleCounter,
  saveRule,
  setRuleEnabled,
  stopBackfill,
  getMyEntitlements,

  type ChannelRow,
  type EndpointType,
  type RuleRow,
} from "@/lib/rules.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import {
  Card, CardContent, CardHeader, CardTitle, CardDescription,
} from "@/components/ui/card";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select, SelectTrigger, SelectValue, SelectContent, SelectItem,
} from "@/components/ui/select";
import {
  Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList,
} from "@/components/ui/command";
import {
  Popover, PopoverContent, PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { Textarea } from "@/components/ui/textarea";
import { getAdminTestRules, changeAdminTestRule } from "@/lib/admin-testing.functions";
import { ENTITLEMENTS, type Tier } from "@/lib/plan-limits";
import { UPGRADE_HINT } from "@/lib/plan-limits";
import { getMySettings, updateMySettings, type MySettings } from "@/lib/profile.functions";
import { tzOffsetMinutes } from "@/lib/timezones";
import { getSystemNotices } from "@/lib/system.functions";
import { toast } from "sonner";
import { Plus, Trash2, Pencil, ArrowRight, RotateCcw, Check, ChevronsUpDown, Search, Lock, PauseCircle } from "lucide-react";

import { RULE_FEATURES, featuresOfRule, toggleFeature, keepSelected, featureLocked, type RuleFeature } from "@/lib/rule-features";
type Rule = RuleRow;
type Channel = ChannelRow;

const empty = {
  name: "",
  source: "",
  source_type: "channel" as EndpointType,
  destination: "",
  destination_type: "channel" as EndpointType,
  include_keywords: "",
  exclude_keywords: "",
  max_forward_count: "",
  forward_delay: "",
  schedule_enabled: false,
  schedule_start: "09:00",
  schedule_end: "18:00",
  schedule_days: [] as number[],
  only_video_with_caption: false,
  media_filter: "all",
  header_text: "",
  footer_text: "",
  replace_all_links: "",
  replace_pairs: "",
  clone_mode: false,
  regex_cleaner: false,
  regex_replacement: "",
  backfill_from: "",
  backfill_to: "",
  run_backfill: false,
};


const MEDIA_OPTIONS = [
  { value: "all", label: "All posts" },
  { value: "text", label: "Text only" },
  { value: "photo", label: "Photo only" },
  { value: "video", label: "Video only" },
  { value: "video_caption", label: "Video with caption" },
  { value: "document", label: "Documents only" },
  { value: "audio", label: "Audio / voice only" },
];

function buildReplacements(allLinks: string, pairs: string) {
  const out: { from: string; to: string }[] = [];
  if (allLinks.trim()) out.push({ from: "__ALL_LINKS__", to: allLinks.trim() });
  for (const line of pairs.split("\n")) {
    const idx = line.indexOf("=>");
    if (idx < 0) continue;
    const from = line.slice(0, idx).trim();
    if (from) out.push({ from, to: line.slice(idx + 2).trim() });
  }
  return out;
}

function LockNote({ locked }: { locked: boolean }) {
  if (!locked) return null;
  return (
    <p className="flex items-center gap-1 text-xs text-muted-foreground">
      <Lock className="h-3 w-3" /> {UPGRADE_HINT}
    </p>
  );
}

const DAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function RulesPage({ sandbox }: { sandbox?: { id: string; tier: Tier } } = {}) {
  const qc = useQueryClient();
  const listRulesFn = useServerFn(listRules);
  const listChannelsFn = useServerFn(listChannels);
  const liveSave = useServerFn(saveRule);
  const sandboxRead = useServerFn(getAdminTestRules);
  const sandboxChange = useServerFn(changeAdminTestRule);
  const rulesKey = sandbox ? ["test-rules", sandbox.id] : ["rules"];
  const saveRuleFn = (input: Parameters<typeof liveSave>[0]) => sandbox
    ? sandboxChange({ data: { id: sandbox.id, action: "save", rule: input.data } })
    : liveSave(input);
  const liveToggle = useServerFn(setRuleEnabled);
  const setRuleEnabledFn = (input: Parameters<typeof liveToggle>[0]) => sandbox ? sandboxChange({ data: { id: sandbox.id, action: "toggle", rule: input.data } }) : liveToggle(input);
  const liveDelete = useServerFn(deleteRule);
  const deleteRuleFn = (input: Parameters<typeof liveDelete>[0]) => sandbox ? sandboxChange({ data: { id: sandbox.id, action: "delete", rule: input.data } }) : liveDelete(input);
  const liveReset = useServerFn(resetRuleCounter);
  const resetRuleCounterFn = (input: Parameters<typeof liveReset>[0]) => sandbox ? sandboxChange({ data: { id: sandbox.id, action: "reset", rule: input.data } }) : liveReset(input);
  const liveStop = useServerFn(stopBackfill);
  const stopBackfillFn = (input: Parameters<typeof liveStop>[0]) => sandbox ? sandboxChange({ data: { id: sandbox.id, action: "stop", rule: input.data } }) : liveStop(input);
  const entFn = useServerFn(getMyEntitlements);
  const { data: ent } = useQuery({ queryKey: sandbox ? ["test-entitlements", sandbox.tier] : ["entitlements"], queryFn: () => sandbox ? Promise.resolve(ENTITLEMENTS[sandbox.tier]) : entFn() });
  const settingsFn = useServerFn(getMySettings);
  const updateSettingsFn = useServerFn(updateMySettings);
  const { data: settings } = useQuery({ queryKey: sandbox ? ["test-settings"] : ["my-settings"], queryFn: () => sandbox ? Promise.resolve({ globalPaused: false, timezone: "Asia/Kolkata" }) : settingsFn() });
  const noticesFn = useServerFn(getSystemNotices);
  const { data: notices } = useQuery({ queryKey: ["system-notices"], queryFn: () => noticesFn(), enabled: !sandbox, retry: false });
  // Server refuses rule changes during maintenance; this only mirrors it on screen.
  const readOnly = !sandbox && !!notices?.maintenance.enabled && ent?.tier !== "admin";
  const resume = useMutation({
    mutationFn: () => updateSettingsFn({ data: { globalPaused: false } }),
    onMutate: async () => {
      await qc.cancelQueries({ queryKey: ["my-settings"] });
      const prev = qc.getQueryData<MySettings>(["my-settings"]);
      if (prev) qc.setQueryData<MySettings>(["my-settings"], { ...prev, globalPaused: false });
      return { prev };
    },
    onSuccess: () => toast.success("Forwarding resumed"),
    onError: (e: Error, _v, ctx) => {
      if (ctx?.prev) qc.setQueryData(["my-settings"], ctx.prev);
      toast.error("Could not resume", { description: e.message });
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ["my-settings"] }),
  });

  const [featureSlots, setFeatureSlots] = useState<RuleFeature[]>([]);
  const returnFocus = useRef<HTMLElement | null>(null);
  function resetFeature(key: string) {
    setForm(f => ({ ...f,
      ...(key === "allow" ? { include_keywords: "" } : {}),
      ...(key === "block" ? { exclude_keywords: "" } : {}),
      ...(key === "limit" ? { max_forward_count: "" } : {}),
      ...(key === "delay" ? { forward_delay: "" } : {}),
      ...(key === "schedule" ? { schedule_enabled: false, schedule_days: [] } : {}),
      ...(key === "history" ? { run_backfill: false, backfill_from: "", backfill_to: "" } : {}),
      ...(key === "header" ? { header_text: "", footer_text: "" } : {}),
      ...(key === "links" ? { replace_all_links: "", replace_pairs: "" } : {}),
    }));
  }
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Rule | null>(null);
  const [form, setForm] = useState(empty);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"all" | "newest" | "oldest" | "active" | "deactivated">("all");

  const { data: rules = [], isLoading } = useQuery({
    queryKey: rulesKey,
    queryFn: (): Promise<Rule[]> => sandbox ? sandboxRead({ data: { id: sandbox.id } }) : listRulesFn({}),
    refetchInterval: 2000,
  });

  const { data: channels = [] } = useQuery({
    queryKey: sandbox ? ["test-channels", sandbox.id] : ["channels"],
    queryFn: (): Promise<Channel[]> => sandbox ? Promise.resolve([
      { id: "source", chat_id: "-100000001", title: "Dummy source", username: "dummy_source", kind: "channel", can_post: false },
      { id: "destination", chat_id: "-100000002", title: "Dummy destination", username: "dummy_destination", kind: "channel", can_post: true },
    ]) : listChannelsFn({}),
  });


  const save = useMutation({
    mutationFn: () =>
      saveRuleFn({
        data: {
        id: editing?.id ?? null,
        name: form.name || null,
        source: form.source.trim(),
        source_type: form.source_type,
        destination: form.destination.trim(),
        destination_type: form.destination_type,
        schedule_start: form.schedule_enabled ? form.schedule_start : null,
        schedule_end: form.schedule_enabled ? form.schedule_end : null,
        schedule_days: form.schedule_enabled ? form.schedule_days : [],
        // New rules use the saved time zone; edits keep the existing behaviour.
        schedule_tz_offset:
          editing ? (editing.schedule_tz_offset ?? -new Date().getTimezoneOffset()) : settings ? tzOffsetMinutes(settings.timezone) : -new Date().getTimezoneOffset(),
        only_video_with_caption: form.media_filter === "video_caption",
        media_filter: form.media_filter,
        clone_mode: form.clone_mode,
        regex_cleaner: form.regex_cleaner,
        regex_replacement: form.regex_replacement,
        ...keepSelected({
          include_keywords: splitKw(form.include_keywords), exclude_keywords: splitKw(form.exclude_keywords),
          max_forward_count: parseLimit(form.max_forward_count), forward_delay: parseDelay(form.forward_delay),
          schedule_enabled: form.schedule_enabled, header_text: form.header_text || null, footer_text: form.footer_text || null,
          replacements: buildReplacements(form.replace_all_links, form.replace_pairs), run_backfill: form.run_backfill,
          backfill_from: form.backfill_from || null, backfill_to: form.backfill_to || null,
        }, featureSlots),
        },
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: rulesKey });

      setOpen(false);
      setEditing(null);
      setForm(empty);
      toast.success(editing ? "Rule updated" : "Rule created");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const toggle = useMutation({
    mutationFn: ({ id, enabled }: { id: string; enabled: boolean }) =>
      setRuleEnabledFn({ data: { id, enabled } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: rulesKey }),
    onError: (e: Error) => toast.error(e.message),
  });

  const remove = useMutation({
    mutationFn: (id: string) => deleteRuleFn({ data: { id } }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: rulesKey });
      toast.success("Rule deleted");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const resetCount = useMutation({
    mutationFn: (id: string) => resetRuleCounterFn({ data: { id } }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: rulesKey });
      toast.success("Counter reset");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  function openNew() {
    returnFocus.current = document.activeElement as HTMLElement;
    setFeatureSlots([]);
    setEditing(null);
    setForm({ ...empty, media_filter: ent?.mediaFilters[0] ?? "all" });
    setOpen(true);
  }
  function openEdit(r: Rule) {
    returnFocus.current = document.activeElement as HTMLElement;
    setFeatureSlots(featuresOfRule(r));
    setEditing(r);
    setForm({
      name: r.name ?? "",
      source: r.source,
      source_type: r.source_type,
      destination: r.destination,
      destination_type: r.destination_type,
      include_keywords: r.include_keywords.join(", "),
      exclude_keywords: r.exclude_keywords.join(", "),
      max_forward_count: r.max_forward_count?.toString() ?? "",
      forward_delay: r.forward_delay ? r.forward_delay.toString() : "",
      schedule_enabled: r.schedule_enabled ?? false,
      schedule_start: r.schedule_start ?? "09:00",
      schedule_end: r.schedule_end ?? "18:00",
      schedule_days: r.schedule_days ?? [],
      only_video_with_caption: r.only_video_with_caption ?? false,
      media_filter:
        r.media_filter && r.media_filter !== "all"
          ? r.media_filter
          : r.only_video_with_caption
            ? "video_caption"
            : "all",
      header_text: r.header_text ?? "",
      footer_text: r.footer_text ?? "",
      clone_mode: r.clone_mode ?? false,
      regex_cleaner: r.regex_cleaner ?? false,
      regex_replacement: r.regex_replacement ?? "",
      replace_all_links: (r.replacements ?? []).find((x) => x.from === "__ALL_LINKS__")?.to ?? "",
      replace_pairs: (r.replacements ?? [])
        .filter((x) => x.from !== "__ALL_LINKS__")
        .map((x) => `${x.from} => ${x.to}`)
        .join("\n"),
      backfill_from: r.backfill_from ?? "",
      backfill_to: r.backfill_to ?? "",
      run_backfill: false,
    });

    setOpen(true);
  }

  const totals = rules.reduce(
    (acc, rule) => {
      acc.forwarded += rule.forwarded_count;
      if (rule.enabled) acc.active += 1;
      return acc;
    },
    { forwarded: 0, active: 0 },
  );

  const q = query.trim().toLowerCase();
  const visible = rules
    .filter((r) => {
      if (filter === "active" && !r.enabled) return false;
      if (filter === "deactivated" && r.enabled) return false;
      if (!q) return true;
      return (
        (r.name ?? "").toLowerCase().includes(q) ||
        r.source.toLowerCase().includes(q) ||
        r.destination.toLowerCase().includes(q)
      );
    });
  // rules arrive newest-first from the query
  if (filter === "oldest") visible.reverse();


  return (
    <div className="space-y-6">
      {settings?.globalPaused && (
        <div
          role="status"
          className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-xl border border-warning bg-warning/20 px-4 py-3 text-foreground"
        >
          <p className="flex min-w-0 items-center gap-2 text-sm font-medium">
            <PauseCircle className="h-4 w-4 shrink-0" />
            <span className="min-w-0">All forwarding is paused. Resume from Profile.</span>
          </p>
          <Button size="sm" className="shrink-0" disabled={resume.isPending} onClick={() => resume.mutate()}>
            Resume
          </Button>
        </div>
      )}
      {readOnly && (
        <div role="status" className="flex items-start gap-2 rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm font-medium text-foreground">
          <Lock className="mt-0.5 h-4 w-4 shrink-0" />
          <span className="min-w-0">Rules are read-only during maintenance. Your forwarding keeps running; adding, editing and deleting will be back shortly.</span>
        </div>
      )}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-foreground">{sandbox ? "Test user rules" : "Forwarding rules"}</h1>
          <p className="text-sm text-muted-foreground">
            {sandbox ? "Simulation only. No Telegram messages are sent." : "Route messages from any source to any destination."}
          </p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button onClick={openNew} disabled={readOnly}>
              <Plus className="mr-2 h-4 w-4" /> New rule
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-2xl p-4 sm:p-6" onCloseAutoFocus={e => {
            e.preventDefault();
            if (returnFocus.current?.isConnected) returnFocus.current.focus({ preventScroll: true });
          }}>
            <DialogHeader>
              <DialogTitle>{editing ? "Edit rule" : "New rule"}</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Name (optional)</Label>
                <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="News mirror" />
              </div>
              <EndpointPicker
                label="Source"
                channels={channels}
                value={form.source}
                type={form.source_type}
                onValueChange={(v) => setForm((f) => ({ ...f, source: v }))}
                onTypeChange={(v) => setForm((f) => ({ ...f, source_type: v }))}
                placeholder="@channel or -100123..."
              />
              <EndpointPicker
                label="Destination"
                channels={channels}
                value={form.destination}
                type={form.destination_type}
                onValueChange={(v) => setForm((f) => ({ ...f, destination: v }))}
                onTypeChange={(v) => setForm((f) => ({ ...f, destination_type: v }))}
                placeholder="@mychannel or @mybot"
              />

              <div className="space-y-3 rounded-lg border p-3">
                <Label>Optional features</Label>
                <Select value="" onValueChange={v => setFeatureSlots(old => toggleFeature(old, v as RuleFeature))}>
                  <SelectTrigger aria-label="Add feature"><SelectValue placeholder="Add a feature" /></SelectTrigger>
                  <SelectContent>{RULE_FEATURES.filter(f => !featureSlots.includes(f.key)).map(f => <SelectItem key={f.key} value={f.key} disabled={!ent || featureLocked(f.key, ent)}>{f.label}{featureLocked(f.key, ent) ? " · Locked by your plan" : ""}</SelectItem>)}</SelectContent>
                </Select>
                <div className="flex flex-wrap gap-2">{featureSlots.map(key => <Button key={key} size="sm" variant="outline" aria-label={`Remove ${RULE_FEATURES.find(f => f.key === key)?.label}`} onClick={() => { resetFeature(key); setFeatureSlots(old => toggleFeature(old, key)); }}>{RULE_FEATURES.find(f => f.key === key)?.label}<Trash2 className="ml-2 h-3 w-3" /></Button>)}</div>
                <p className="text-xs text-muted-foreground">Add settings one at a time. Existing settings stay until you remove them. No selection means basic forwarding.</p>
              </div>
              {featureSlots.includes("allow") && (
              <div className="space-y-2">
                <Label>Allow words (optional, comma-separated)</Label>
                <Input value={form.include_keywords} onChange={(e) => setForm({ ...form, include_keywords: e.target.value })} placeholder="bitcoin, launch" />
                <p className="text-xs text-muted-foreground">Only messages containing one of these words are forwarded.</p>
              </div>
              )}
              {featureSlots.includes("block") && (
              <div className="space-y-2">
                <Label>Blocking words (optional, comma-separated)</Label>
                <Input value={form.exclude_keywords} onChange={(e) => setForm({ ...form, exclude_keywords: e.target.value })} placeholder="ad, promo" />
                <p className="text-xs text-muted-foreground">Messages containing any of these words are never forwarded.</p>
              </div>
              )}
              {featureSlots.includes("limit") && (
              <div className="space-y-2">
                <Label>Forward limit (optional)</Label>
                <Input
                  inputMode="numeric"
                  min={1}
                  type="number"
                  value={form.max_forward_count}
                  onChange={(e) => setForm({ ...form, max_forward_count: e.target.value })}
                  placeholder="50"
                />
              </div>
              )}
              {featureSlots.includes("delay") && (
              <div className="space-y-2">
                <Label>Delay between forwards (optional, seconds)</Label>
                <Input
                  inputMode="decimal"
                  min={0}
                  step="0.1"
                  type="number"
                  value={form.forward_delay}
                  onChange={(e) => setForm({ ...form, forward_delay: e.target.value })}
                  placeholder="e.g. 0.5, 2, 5"
                />
                <p className="text-xs text-muted-foreground">
                  Wait this many seconds after each forward for this rule. Leave empty for no delay.
                </p>
              </div>
              )}

              {featureSlots.includes("schedule") && (
              <div className="space-y-3 rounded-lg border p-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <Label>Auto start schedule (optional)</Label>
                    <p className="text-xs text-muted-foreground">
                      Rule turns on and off by itself inside this time window.
                    </p>
                  </div>
                  <Switch
                    checked={form.schedule_enabled}
                    disabled={!!ent && !ent.schedule}
                    onCheckedChange={(v) => setForm({ ...form, schedule_enabled: v })}
                  />
                </div>
                {form.schedule_enabled && (
                  <>
                    {!editing && settings && (
                      <p className="text-xs text-muted-foreground">
                        Times use your saved time zone: {settings.timezone}. Change it in Profile.
                      </p>
                    )}
                    <div className="grid grid-cols-2 gap-2">
                      <div className="space-y-1">
                        <Label className="text-xs">Start time</Label>
                        <Input
                          type="time"
                          value={form.schedule_start}
                          onChange={(e) => setForm({ ...form, schedule_start: e.target.value })}
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">End time</Label>
                        <Input
                          type="time"
                          value={form.schedule_end}
                          onChange={(e) => setForm({ ...form, schedule_end: e.target.value })}
                        />
                      </div>
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Days (leave empty for daily)</Label>
                      <div className="flex flex-wrap gap-1.5">
                        {DAY_LABELS.map((label, day) => {
                          const on = form.schedule_days.includes(day);
                          return (
                            <button
                              key={label}
                              type="button"
                              onClick={() =>
                                setForm((f) => ({
                                  ...f,
                                  schedule_days: on
                                    ? f.schedule_days.filter((d) => d !== day)
                                    : [...f.schedule_days, day].sort((a, b) => a - b),
                                }))
                              }
                              className={cn(
                                "rounded-full border px-2.5 py-1 text-xs font-medium transition-colors",
                                on
                                  ? "border-transparent bg-primary text-primary-foreground"
                                  : "text-muted-foreground hover:bg-accent",
                              )}
                            >
                              {label}
                            </button>
                          );
                        })}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        Times use your device time zone. Overnight windows (e.g. 22:00 → 06:00) work too.
                      </p>
                    </div>
                  </>
                )}
              </div>
              )}

              <details className="rounded-lg border p-3"><summary className="cursor-pointer text-sm font-medium">Which posts to forward</summary>
              <div className="space-y-2 rounded-lg border p-3">
                <Label>Which posts to forward</Label>
                <Select
                  value={form.media_filter}
                  onValueChange={(v) => setForm({ ...form, media_filter: v })}
                  disabled={ent ? ent.mediaFilters.length === 0 : false}
                >
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {MEDIA_OPTIONS.map((o) => (
                      <SelectItem key={o.value} value={o.value} disabled={!!ent && !ent.mediaFilters.includes(o.value)}>{o.label}{ent && !ent.mediaFilters.includes(o.value) ? " · Locked by your plan" : ""}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <LockNote locked={!!ent && !ent.mediaFilters.includes("all")} />
              </div>
              </details>

              {ent?.cloneRegex && <details className="rounded-lg border p-3"><summary className="cursor-pointer text-sm font-medium">Clone mode</summary>
              <div className="space-y-3 rounded-lg border p-3">
                <div className="flex items-center justify-between gap-3">
                  <Label htmlFor="clone-mode">Clone mode</Label>
                  <Switch id="clone-mode" checked={form.clone_mode} onCheckedChange={(v) => setForm({ ...form, clone_mode: v })} />
                </div>
                <p className="text-xs text-muted-foreground">Download and re-upload permitted photos/files as a fresh post without “Forwarded from”. Protected or oversized media is not copied; its caption is still posted. Default maximum: 50 MB per file.</p>
                <div className="flex items-center justify-between gap-3">
                  <Label htmlFor="regex-cleaner">Regex username & Telegram link cleaner</Label>
                  <Switch id="regex-cleaner" checked={form.regex_cleaner} onCheckedChange={(v) => setForm({ ...form, regex_cleaner: v })} />
                </div>
                {form.regex_cleaner && <div className="space-y-2">
                  <Label htmlFor="regex-replacement">Your replacement username (optional)</Label>
                  <Input id="regex-replacement" placeholder="@MyChannel" value={form.regex_replacement} onChange={(e) => setForm({ ...form, regex_replacement: e.target.value })} maxLength={33} />
                  <p className="text-xs text-muted-foreground">Replaces source @usernames and t.me/telegram.me links. Leave empty to remove them. Email addresses and other website links stay unchanged. Your header/footer is added afterwards.</p>
                </div>}
                <p className="text-xs text-muted-foreground">Requires the owner's SQL 12 and worker update on the VM. No AI API key needed.</p>
              </div>
              </details>}

              {featureSlots.includes("header") && (
              <div className="space-y-2 rounded-lg border p-3">
                <Label>Header & footer text</Label>
                <Textarea
                  rows={2}
                  placeholder="Text added on top of every post"
                  value={form.header_text}
                  disabled={!!ent && !ent.headerFooter}
                  onChange={(e) => setForm({ ...form, header_text: e.target.value })}
                />
                <Textarea
                  rows={2}
                  placeholder="Text added at the bottom of every post"
                  value={form.footer_text}
                  disabled={!!ent && !ent.headerFooter}
                  onChange={(e) => setForm({ ...form, footer_text: e.target.value })}
                />
                <LockNote locked={!!ent && !ent.headerFooter} />
              </div>
              )}

              {featureSlots.includes("links") && <div>
              <div className="space-y-2 rounded-lg border p-3">
                <Label>Link replace</Label>
                <Input
                  placeholder="Replace every link with (e.g. your affiliate link)"
                  value={form.replace_all_links}
                  disabled={!!ent && !ent.linkReplace}
                  onChange={(e) => setForm({ ...form, replace_all_links: e.target.value })}
                />
                <Textarea
                  rows={3}
                  placeholder={"One per line:  old text => new text\namzn.to/abc => amzn.to/mylink"}
                  value={form.replace_pairs}
                  disabled={!!ent && !ent.linkReplace}
                  onChange={(e) => setForm({ ...form, replace_pairs: e.target.value })}
                />
                <LockNote locked={!!ent && !ent.linkReplace} />
              </div>
              </div>}

              {featureSlots.includes("history") && (
              <div className="space-y-3 rounded-lg border p-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <Label>Forward old posts (optional)</Label>
                    <p className="text-xs text-muted-foreground">
                      Copy the source history from a date, oldest first.
                    </p>
                  </div>
                  <Switch
                    checked={form.run_backfill}
                    disabled={!!ent && !ent.backfill}
                    onCheckedChange={(v) => setForm({ ...form, run_backfill: v })}
                  />
                </div>
                {(form.run_backfill || !!form.backfill_from) && (
                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1">
                      <Label className="text-xs">From date</Label>
                      <Input
                        type="date"
                        value={form.backfill_from}
                        onChange={(e) => setForm({ ...form, backfill_from: e.target.value })}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">To date (empty = today)</Label>
                      <Input
                        type="date"
                        value={form.backfill_to}
                        onChange={(e) => setForm({ ...form, backfill_to: e.target.value })}
                      />
                    </div>
                  </div>
                )}
              </div>
              )}





            </div>

            <DialogFooter>
              <Button
                onClick={() => save.mutate()}
                disabled={readOnly || save.isPending || !form.source.trim() || !form.destination.trim()}
              >
                {save.isPending ? "Saving…" : "Save rule"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <Card>
          <CardContent className="py-4">
            <p className="text-xs text-muted-foreground">Forwarded total</p>
            <p className="text-2xl font-semibold text-foreground">{totals.forwarded}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="py-4">
            <p className="text-xs text-muted-foreground">
              Active rules{ent && ent.tier !== "admin" ? ` · ${rules.length}/${ent.maxRules} on ${ent.label}` : ""}
            </p>
            <p className="text-2xl font-semibold text-foreground">{totals.active}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="py-4">
            <p className="text-xs text-muted-foreground">Limited rules</p>
            <p className="text-2xl font-semibold text-foreground">
              {rules.filter((rule) => rule.max_forward_count !== null).length}
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="space-y-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by name, source ID or target ID"
            className="pl-9"
          />
        </div>
        <div className="flex gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {(["all", "newest", "oldest", "active", "deactivated"] as const).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              className={cn(
                "shrink-0 whitespace-nowrap rounded-full border px-3 py-1.5 text-xs font-medium capitalize transition-colors",
                filter === f
                  ? "border-transparent bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:bg-accent",
              )}
            >
              {f}
            </button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <p className="text-sm text-muted-foreground">Loading…</p>
      ) : visible.length === 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>{rules.length === 0 ? "No rules yet" : "No matching rules"}</CardTitle>
            <CardDescription>
              {rules.length === 0
                ? "Create your first forwarding rule to get started."
                : "Try another search term or filter."}
            </CardDescription>
          </CardHeader>
        </Card>
      ) : (
        <div className="grid gap-3">
          {visible.map((r) => (

            <Card key={r.id}>
              <CardContent className="flex flex-wrap items-center justify-between gap-4 px-4 py-4">
                <div className="min-w-0 flex-1 space-y-1">
                  {r.name && <p className="font-medium text-foreground">{r.name}</p>}
                  <div className="flex flex-wrap items-center gap-2 text-sm">
                    <Badge variant="secondary">{r.source_type}</Badge>
                    <span className="break-all font-mono text-foreground">{r.source}</span>
                    <ArrowRight className="h-4 w-4 text-muted-foreground" />
                    <Badge variant="secondary">{r.destination_type}</Badge>
                    <span className="break-all font-mono text-foreground">{r.destination}</span>
                  </div>
                  {(r.include_keywords.length > 0 || r.exclude_keywords.length > 0) && (
                    <p className="text-xs text-muted-foreground">
                      {r.include_keywords.length > 0 && <>allow: {r.include_keywords.join(", ")} </>}
                      {r.exclude_keywords.length > 0 && <>· blocking: {r.exclude_keywords.join(", ")}</>}
                    </p>
                  )}
                  <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                    <Badge variant="outline">
                      {r.forwarded_count}{r.max_forward_count ? ` / ${r.max_forward_count}` : ""} forwarded
                    </Badge>
                    {r.max_forward_count && r.forwarded_count >= r.max_forward_count && (
                      <Badge variant="secondary">auto off</Badge>
                    )}
                    {r.forward_delay > 0 && (
                      <Badge variant="outline">{r.forward_delay}s delay</Badge>
                    )}
                    {r.schedule_enabled && r.schedule_start && r.schedule_end && (
                      <Badge variant="outline">
                        {r.schedule_start}–{r.schedule_end}
                        {r.schedule_days?.length
                          ? ` · ${r.schedule_days.map((d) => DAY_LABELS[d]).join(" ")}`
                          : " · daily"}
                      </Badge>
                    )}
                    {r.only_video_with_caption && (
                      <Badge variant="outline">video + caption only</Badge>
                    )}
                    {r.backfill_status && r.backfill_status !== "idle" && (
                      <Badge
                        variant={r.backfill_status === "error" ? "destructive" : "outline"}
                        title={r.backfill_detail ?? undefined}
                      >
                        history: {r.backfill_status} · {r.backfill_done_count}
                      </Badge>
                    )}
                    {(r.backfill_status === "pending" || r.backfill_status === "running") && (
                      <button
                        type="button"
                        onClick={() => stopBackfillFn({ data: { id: r.id } }).then(() => qc.invalidateQueries({ queryKey: rulesKey }))}
                        className="rounded-full border px-2.5 py-0.5 text-xs hover:bg-accent"
                      >
                        Stop history
                      </button>
                    )}



                  </div>
                </div>
                <div className="ml-auto flex shrink-0 items-center gap-1 sm:gap-2">
                  <Switch
                    checked={r.enabled}
                    onCheckedChange={(v) => toggle.mutate({ id: r.id, enabled: v })}
                  />
                  <Button aria-label={`Edit rule ${r.name ?? r.source}`} variant="ghost" size="icon" disabled={readOnly} onClick={() => openEdit(r)}>
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button aria-label="Reset counter" title="Reset counter" variant="ghost" size="icon" onClick={() => resetCount.mutate(r.id)}>
                    <RotateCcw className="h-4 w-4" />
                  </Button>
                  <Button aria-label={`Delete rule ${r.name ?? r.source}`} variant="ghost" size="icon" disabled={readOnly} onClick={() => remove.mutate(r.id)}>
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}




function EndpointPicker({
  label,
  channels,
  value,
  type,
  onValueChange,
  onTypeChange,
  placeholder,
}: {
  label: string;
  channels: Channel[];
  value: string;
  type: EndpointType;
  onValueChange: (v: string) => void;
  onTypeChange: (v: EndpointType) => void;
  placeholder: string;
}) {
  const [open, setOpen] = useState(false);
  const [manual, setManual] = useState(false);

  // Selected channel identifier matches a synced channel when its username/id equals value.
  const match = channels.find((c) => c.chat_id === value || (c.username ? `@${c.username}` : c.chat_id) === value);
  const showManual = channels.length === 0 || manual || (!!value && !match);

  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-2">
      <div className="min-w-0 space-y-2">
        <Label>{label}</Label>
        {channels.length > 0 ? (
          <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger asChild>
              <Button
                type="button"
                variant="outline"
                role="combobox"
                aria-label={label}
                aria-expanded={open}
                className="w-full justify-between font-normal"
              >
                <span className="min-w-0 truncate">
                  {match ? match.title : value ? value : "Pick a channel"}
                </span>
                <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-(--radix-popover-trigger-width) p-0" align="start">
              <Command>
                <CommandInput placeholder="Search channel…" />
                <CommandList>
                  <CommandEmpty>No channel found.</CommandEmpty>
                  <CommandGroup>
                    {channels.map((c) => {
                      const id = c.username ? `@${c.username}` : c.chat_id;
                      return (
                        <CommandItem
                          key={id}
                          value={`${c.title} ${id}`}
                          onSelect={() => {
                            onValueChange(id);
                            onTypeChange(c.kind === "bot" ? "bot" : "channel");
                            setManual(false);
                            setOpen(false);
                          }}
                        >
                          <Check
                            className={cn(
                              "mr-2 h-4 w-4",
                              value === id ? "opacity-100" : "opacity-0",
                            )}
                          />
                          <span className="truncate">{c.title}</span>
                          <span className="ml-auto truncate pl-2 text-xs text-muted-foreground">{id}</span>
                        </CommandItem>
                      );
                    })}
                    <CommandItem
                      value="__type-manually__"
                      onSelect={() => {
                        onValueChange("");
                        setManual(true);
                        setOpen(false);
                      }}
                    >
                      <Check className="mr-2 h-4 w-4 opacity-0" />
                      Type manually…
                    </CommandItem>
                  </CommandGroup>
                </CommandList>
              </Command>
            </PopoverContent>
          </Popover>
        ) : null}
        {showManual && (
          <Input
            value={value}
            onChange={(e) => onValueChange(e.target.value)}
            placeholder={placeholder}
          />
        )}
      </div>
      <TypeSelect value={type} onChange={onTypeChange} />
    </div>
  );
}

function TypeSelect({ value, onChange }: { value: EndpointType; onChange: (v: EndpointType) => void }) {
  return (
    <Select value={value} onValueChange={(v) => onChange(v as EndpointType)}>
      <SelectTrigger className="w-28">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="channel">Channel</SelectItem>
        <SelectItem value="bot">Bot</SelectItem>
      </SelectContent>
    </Select>
  );
}

function splitKw(s: string): string[] {
  return s.split(",").map((x) => x.trim()).filter(Boolean);
}

function parseLimit(value: string): number | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const parsed = Number.parseInt(trimmed, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

function parseDelay(value: string): number {
  const trimmed = value.trim();
  if (!trimmed) return 0;
  const parsed = Number.parseFloat(trimmed);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}
