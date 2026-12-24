import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/lib/oracle-auth-middleware";
import { isPlanActive } from "@/lib/plan-limits";

export type SubscriptionInfo = {
  plan: "trial" | "pro" | "business" | "expired";
  trialEndsAt: string | null;
  subscriptionEndsAt: string | null;
  isActive: boolean;
  daysLeft: number | null;
};

export const getMySubscription = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<SubscriptionInfo> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data } = await supabaseAdmin
      .from("subscriptions")
      .select("plan, trial_ends_at, subscription_ends_at, is_active")
      .eq("user_id", context.userId)
      .maybeSingle();

    if (!data) {
      return {
        plan: "expired",
        trialEndsAt: null,
        subscriptionEndsAt: null,
        isActive: false,
        daysLeft: null,
      };
    }

    const now = Date.now();
    const paid = data.plan === "pro" || data.plan === "business";
    const endTs = paid && data.subscription_ends_at ? new Date(data.subscription_ends_at).getTime() : null;
    const active = isPlanActive(data, new Date(now).toISOString());

    const daysLeft = endTs !== null ? Math.max(0, Math.ceil((endTs - now) / (1000 * 60 * 60 * 24))) : null;

    return {
      plan: (paid ? data.plan : "expired") as SubscriptionInfo["plan"],
      trialEndsAt: data.trial_ends_at,
      subscriptionEndsAt: data.subscription_ends_at,
      isActive: active,
      daysLeft,
    };
  });
