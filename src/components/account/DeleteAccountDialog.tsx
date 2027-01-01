import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { Trash2 } from "lucide-react";
import { deleteMyAccount } from "@/lib/account-lifecycle.functions";
import { clearStoredSession } from "@/lib/direct-session";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function DeleteAccountDialog() {
  const [open, setOpen] = useState(false);
  const [confirmation, setConfirmation] = useState("");
  const remove = useServerFn(deleteMyAccount);
  const qc = useQueryClient();
  const navigate = useNavigate();
  const mutation = useMutation({
    mutationFn: () => remove({ data: { confirmation: "DELETE" } }),
    onSuccess: async () => {
      await qc.cancelQueries(); qc.clear(); clearStoredSession();
      toast.success("Your account was deleted.");
      await navigate({ to: "/auth", replace: true });
    },
    onError: e => toast.error(e instanceof Error ? e.message : "Could not delete account."),
  });
  return <Dialog open={open} onOpenChange={value => { if (!mutation.isPending) { setOpen(value); setConfirmation(""); } }}>
    <DialogTrigger asChild><Button variant="ghost" className="w-full justify-start px-2 text-destructive"><Trash2 className="mr-3 h-4 w-4" />Delete my account</Button></DialogTrigger>
    <DialogContent className="max-w-md" onInteractOutside={e => { if (mutation.isPending) e.preventDefault(); }}>
      <DialogHeader><DialogTitle>Delete your account?</DialogTitle><DialogDescription>
        This permanently removes your rules, activity logs, saved channels, Telegram connection and profile. It does not delete your Telegram account or posts already sent.
      </DialogDescription></DialogHeader>
      <p className="text-sm text-muted-foreground">Payment records and a protected identity record are retained for accounting and to prevent repeat trials. If your paid plan is active, contact support to stop billing first. The worker disconnects on its next account check; an in-flight send cannot be undone.</p>
      <Label htmlFor="delete-confirmation">Type DELETE to confirm</Label>
      <Input id="delete-confirmation" value={confirmation} onChange={e => setConfirmation(e.target.value)} autoComplete="off" disabled={mutation.isPending} />
      <DialogFooter><Button variant="outline" disabled={mutation.isPending} onClick={() => setOpen(false)}>Keep account</Button>
        <Button variant="destructive" disabled={confirmation !== "DELETE" || mutation.isPending} onClick={() => mutation.mutate()}>{mutation.isPending ? "Deleting…" : "Permanently delete account"}</Button></DialogFooter>
    </DialogContent>
  </Dialog>;
}