// Single source of truth for what each plan unlocks. Used by the server
// (rule save + worker feed) and the dashboard (lock icons).
export type Tier = "pro" | "business" | "expired" | "admin";

export const MEDIA_FILTERS = ["all", "text", "photo", "video", "video_caption", "document", "audio"] as const;

// Clone mode and the username cleaner stay admin-only until the owner opens
// them to Premium Pro. Flip this one switch to release them.
export const CLONE_REGEX_FOR_USERS = false;

export type Entitlements = {
  tier: Tier;
  label: string;
  price: string;
  maxRules: number;
  /** Forwarded posts allowed per month; null = no cap. */
  monthlyForwards: number | null;
  /** "Which posts to forward" choices this plan may use. */
  mediaFilters: readonly string[];
  forwardLimit: boolean;
  delay: boolean;
  schedule: boolean;
  headerFooter: boolean;
  linkReplace: boolean;
  backfill: boolean;
  cloneRegex: boolean;
  prioritySupport: boolean;
  /** Forwarded posts end with the website's short credit line. */
  watermark: boolean;
};

const ALL = { forwardLimit: true, delay: true, schedule: true, headerFooter: true, linkReplace: true, backfill: true };
const NONE = { forwardLimit: false, delay: false, schedule: false, headerFooter: false, linkReplace: false, backfill: false };

export const ENTITLEMENTS: Record<Tier, Entitlements> = {
  pro: { tier: "pro", label: "Premium", price: "₹99", maxRules: 10, monthlyForwards: 50_000, mediaFilters: ["text", "photo"], ...NONE, cloneRegex: false, prioritySupport: false, watermark: true },
  business: { tier: "business", label: "Premium Pro", price: "₹249", maxRules: 30, monthlyForwards: 150_000, mediaFilters: MEDIA_FILTERS, ...ALL, cloneRegex: CLONE_REGEX_FOR_USERS, prioritySupport: true, watermark: false },
  expired: { tier: "expired", label: "No active plan", price: "", maxRules: 0, monthlyForwards: 0, mediaFilters: [], ...NONE, cloneRegex: false, prioritySupport: false, watermark: false },
  admin: { tier: "admin", label: "Admin", price: "", maxRules: 100000, monthlyForwards: null, mediaFilters: MEDIA_FILTERS, ...ALL, cloneRegex: true, prioritySupport: true, watermark: false },
};

type SubRow = { plan?: string | null; subscription_ends_at?: string | null; is_active?: boolean | null };

/** A plan is active only while it is a paid plan with a future end date. There is no free trial. */
export function isPlanActive(sub: SubRow | null | undefined, nowIso: string): boolean {
  if (!sub?.is_active) return false;
  if (sub.plan !== "pro" && sub.plan !== "business") return false;
  return !!sub.subscription_ends_at && sub.subscription_ends_at > nowIso;
}

export function entitlementsFor(plan: string | null | undefined, active: boolean, isAdmin: boolean): Entitlements {
  if (isAdmin) return ENTITLEMENTS.admin;
  if (!active) return ENTITLEMENTS.expired;
  if (plan === "pro" || plan === "business") return ENTITLEMENTS[plan];
  return ENTITLEMENTS.expired;
}

/** First "which posts" choice the plan allows, used for new rules and downgrades. */
export function defaultMediaFilter(ent: Pick<Entitlements, "mediaFilters">): string {
  return ent.mediaFilters.includes("all") ? "all" : (ent.mediaFilters[0] ?? "all");
}

/** Credit line used until the owner saves a different one in the admin panel. */
export const DEFAULT_WATERMARK = "⚡ Forwarded via EaseMyChannel";
export const WATERMARK_MAX_LENGTH = 120;

export const UPGRADE_HINT = "Upgrade to Premium Pro to unlock";
