import type { Entitlements } from "./plan-limits";

// Optional settings a rule can add on top of basic forwarding.
export const RULE_FEATURES = [
  { key: "allow", label: "Allow words" },
  { key: "block", label: "Blocking words" },
  { key: "limit", label: "Forward limit", entitlement: "forwardLimit" },
  { key: "delay", label: "Delay time", entitlement: "delay" },
  { key: "schedule", label: "Auto start schedule", entitlement: "schedule" },
  { key: "history", label: "Forward old posts", entitlement: "backfill" },
  { key: "header", label: "Header & footer", entitlement: "headerFooter" },
  { key: "links", label: "Link replace", entitlement: "linkReplace" },
] as const;
export type RuleFeature = (typeof RULE_FEATURES)[number]["key"];

export function featureLocked(key: RuleFeature, ent?: Entitlements): boolean {
  const f = RULE_FEATURES.find((x) => x.key === key);
  return !!ent && !!f && "entitlement" in f && !ent[f.entitlement];
}

/** Adds the feature, or removes it when already chosen. Never adds one twice. */
export function toggleFeature(selected: readonly RuleFeature[], key: RuleFeature): RuleFeature[] {
  return selected.includes(key) ? selected.filter((k) => k !== key) : [...selected, key];
}

type SavedRule = {
  include_keywords: string[];
  exclude_keywords: string[];
  max_forward_count: number | null;
  forward_delay: number;
  schedule_enabled?: boolean | null;
  backfill_from?: string | null;
  header_text?: string | null;
  footer_text?: string | null;
  replacements?: unknown[] | null;
};

/** The features a saved rule already uses, so editing it shows them again. */
export function featuresOfRule(r: SavedRule): RuleFeature[] {
  const on: Record<RuleFeature, boolean> = {
    allow: r.include_keywords.length > 0,
    block: r.exclude_keywords.length > 0,
    limit: r.max_forward_count !== null,
    delay: Number(r.forward_delay) > 0,
    schedule: !!r.schedule_enabled,
    history: !!r.backfill_from,
    header: !!(r.header_text || r.footer_text),
    links: (r.replacements ?? []).length > 0,
  };
  return RULE_FEATURES.map((f) => f.key).filter((k) => on[k]);
}

export type FeatureValues = {
  include_keywords: string[];
  exclude_keywords: string[];
  max_forward_count: number | null;
  forward_delay: number;
  schedule_enabled: boolean;
  header_text: string | null;
  footer_text: string | null;
  replacements: { from: string; to: string }[];
  run_backfill: boolean;
  backfill_from: string | null;
  backfill_to: string | null;
};

/** Values to save: chosen features keep what was typed, the others are cleared. */
export function keepSelected(v: FeatureValues, selected: readonly RuleFeature[]): FeatureValues {
  const has = (k: RuleFeature) => selected.includes(k);
  return {
    include_keywords: has("allow") ? v.include_keywords : [],
    exclude_keywords: has("block") ? v.exclude_keywords : [],
    max_forward_count: has("limit") ? v.max_forward_count : null,
    forward_delay: has("delay") ? v.forward_delay : 0,
    schedule_enabled: has("schedule") && v.schedule_enabled,
    header_text: has("header") ? v.header_text : null,
    footer_text: has("header") ? v.footer_text : null,
    replacements: has("links") ? v.replacements : [],
    run_backfill: has("history") && v.run_backfill && !!v.backfill_from,
    backfill_from: has("history") ? v.backfill_from : null,
    backfill_to: has("history") ? v.backfill_to : null,
  };
}

/** Puts a feature in one dropdown slot unless another slot already holds it. */
export function chooseFeature(slots: string[], index: number, feature: RuleFeature): string[] {
  if (slots.some((key, i) => i !== index && key === feature)) return slots;
  return slots.map((key, i) => (i === index ? feature : key));
}
export function featureCount(raw: string): number {
  return Math.max(0, Math.min(RULE_FEATURES.length, Math.trunc(Number(raw) || 0)));
}
