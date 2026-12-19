import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Camera, Loader2, Send } from "lucide-react";
import { getMyProfile, updateMyProfile, type MyProfile } from "@/lib/profile.functions";
import { isRealName, NAME_MAX, NAME_MIN } from "@/lib/display-name";
import { readAvatar } from "@/lib/avatar-image";
import { pageHead } from "@/lib/page-head";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { UserAvatar } from "@/components/account/UserAvatar";

export const Route = createFileRoute("/_authenticated/welcome")({
  component: WelcomePage,
  head: () => pageHead("What's your name?", "Tell ForwardFlow your name to finish setting up your account."),
});

function WelcomePage() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const fetchProfile = useServerFn(getMyProfile);
  const saveProfile = useServerFn(updateMyProfile);
  const fileRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState("");
  const [avatar, setAvatar] = useState<string | null>(null);

  const profileQ = useQuery({ queryKey: ["my-profile"], queryFn: () => fetchProfile(), retry: 1 });

  const trimmed = name.trim();
  const valid = isRealName(trimmed);

  const save = useMutation({
    mutationFn: () => saveProfile({ data: { name: trimmed, ...(avatar ? { avatarUrl: avatar } : {}) } }),
    onSuccess: async () => {
      // Update the cached profile first so the app layout does not send the user back here.
      qc.setQueryData<MyProfile>(["my-profile"], (p) =>
        p ? { ...p, name: trimmed, avatarUrl: avatar ?? p.avatarUrl } : p,
      );
      await navigate({ to: "/app/home", replace: true });
      qc.invalidateQueries({ queryKey: ["my-profile"] });
    },
    onError: (e) => toast.error("Could not save your name", { description: (e as Error).message }),
  });

  const alreadyNamed = !save.isPending && !save.isSuccess && isRealName(profileQ.data?.name);
  useEffect(() => {
    if (alreadyNamed) navigate({ to: "/app/home", replace: true });
  }, [alreadyNamed, navigate]);

  if (profileQ.isPending || alreadyNamed) {
    return (
      <div className="sky-theme grid min-h-svh place-items-center bg-sky-soft">
        <Loader2 className="h-6 w-6 animate-spin text-sky" aria-label="Loading" />
      </div>
    );
  }

  return (
    <main className="sky-theme grid min-h-svh place-items-center bg-sky-soft px-4 py-10 text-foreground">
      <form
        className="w-full max-w-sm space-y-6 rounded-3xl border border-sky-line bg-paper p-6 shadow-paper sm:p-8"
        onSubmit={(e) => {
          e.preventDefault();
          if (valid && !save.isPending) save.mutate();
        }}
      >
        <div className="flex items-center gap-2 font-display font-extrabold text-sky-ink">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-sky text-sky-foreground">
            <Send className="h-4 w-4" />
          </span>
          ForwardFlow
        </div>
        <div className="space-y-1.5">
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-sky-ink">What's your name?</h1>
          <p className="text-sm text-muted-foreground">
            This is how we greet you. You can change it later in Profile.
          </p>
        </div>

        <div className="flex flex-col items-center gap-2">
          <div className="relative">
            <UserAvatar name={trimmed} src={avatar} className="h-24 w-24 text-3xl" />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              aria-label="Add a profile photo"
              className="absolute -bottom-1 -right-1 flex h-9 w-9 items-center justify-center rounded-full bg-sky text-sky-foreground shadow-paper"
            >
              <Camera className="h-4 w-4" />
            </button>
          </div>
          <p className="text-xs text-muted-foreground">Photo is optional</p>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) readAvatar(file).then(setAvatar).catch((err: Error) => toast.error(err.message));
            }}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="welcome-name">Your name</Label>
          <Input
            id="welcome-name"
            autoFocus
            autoComplete="name"
            value={name}
            maxLength={NAME_MAX}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Jagdish"
          />
          <p className="text-xs text-muted-foreground">
            {trimmed.length >= NAME_MIN && !valid
              ? "Please enter a name, not a phone number."
              : `${NAME_MIN} to ${NAME_MAX} characters.`}
          </p>
        </div>

        <Button type="submit" className="w-full" size="lg" disabled={!valid || save.isPending}>
          {save.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          Continue
        </Button>
      </form>
    </main>
  );
}
