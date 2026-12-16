import { createFileRoute, redirect } from "@tanstack/react-router";

// Wallet now lives inside Rewards.
export const Route = createFileRoute("/_authenticated/app/wallet")({
  beforeLoad: () => {
    throw redirect({ to: "/app/rewards", hash: "wallet", replace: true });
  },
});
