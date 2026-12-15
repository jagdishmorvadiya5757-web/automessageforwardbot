import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { amIAdmin } from "@/lib/license.functions";

/** True only when the server confirms the admin role for the signed-in account. */
export function useIsAdmin(): boolean {
  const fn = useServerFn(amIAdmin);
  const { data } = useQuery({
    queryKey: ["am-i-admin"],
    queryFn: () => fn(),
    staleTime: 5 * 60_000,
    retry: false,
  });
  return data?.isAdmin === true;
}
