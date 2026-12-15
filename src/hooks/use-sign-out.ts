import { useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { clearStoredSession } from "@/lib/direct-session";

export function useSignOut() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  return async function signOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    clearStoredSession();
    navigate({ to: "/auth", replace: true });
  };
}
