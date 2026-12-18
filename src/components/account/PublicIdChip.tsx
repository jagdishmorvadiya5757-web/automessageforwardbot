import { Copy } from "lucide-react";
import { toast } from "sonner";

/** Small chip with the public account ID and a copy button. */
export function PublicIdChip({ publicId }: { publicId: string | null | undefined }) {
  if (!publicId) {
    return <span className="text-xs text-muted-foreground">Account ID not assigned yet</span>;
  }
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(publicId);
          toast.success("Account ID copied");
        } catch { toast.error("Could not copy the account ID. Please copy it manually."); }
      }}
      aria-label={`Copy account ID ${publicId}`}
      className="inline-flex max-w-full items-center gap-1.5 rounded-full border bg-card px-2.5 py-1 font-mono text-xs font-medium text-foreground transition-colors hover:bg-accent"
    >
      <span className="truncate">{publicId}</span>
      <Copy className="h-3 w-3 shrink-0 text-muted-foreground" />
    </button>
  );
}
