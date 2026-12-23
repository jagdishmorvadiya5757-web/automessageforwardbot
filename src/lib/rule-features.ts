import type { Entitlements } from './plan-limits';
export const RULE_FEATURES = [
  { key: 'allow', label: 'Allow words' }, { key: 'block', label: 'Blocking words' },
  { key: 'limit', label: 'Forward limit' }, { key: 'delay', label: 'Delay time' },
  { key: 'schedule', label: 'Auto start schedule', entitlement: 'schedule' },
  { key: 'history', label: 'Forward old posts', entitlement: 'backfill' },
  { key: 'header', label: 'Header & footer', entitlement: 'headerFooter' },
] as const;
export type RuleFeature = typeof RULE_FEATURES[number]['key'];
export function featureLocked(key: RuleFeature, ent?: Entitlements) {
  const f = RULE_FEATURES.find(f => f.key === key);
  return !!ent && !!f && 'entitlement' in f && !ent[f.entitlement];
}
export function chooseFeature(slots: string[], index: number, feature: RuleFeature): string[] {
  if (slots.some((key, i) => i !== index && key === feature)) return slots;
  return slots.map((key, i) => i === index ? feature : key);
}
export function featureCount(raw: string) { return Math.max(0, Math.min(7, Math.trunc(Number(raw) || 0))); }
