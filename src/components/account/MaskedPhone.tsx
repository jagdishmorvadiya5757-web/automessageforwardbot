import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { formatPhone, maskPhone } from "@/lib/display-name";

/** Phone number hidden as +91 92••• ••698 until the user chooses to show it. */
export function MaskedPhone({ phone }: { phone: string | null | undefined }) {
  const [shown, setShown] = useState(false);
  if (!phone) return <span className="text-sm text-muted-foreground">No phone number</span>;
  return (
    <span className="inline-flex min-w-0 items-center gap-2">
      <span className="truncate text-sm font-medium text-foreground">
        {shown ? formatPhone(phone) : maskPhone(phone)}
      </span>
      <button
        type="button"
        onClick={() => setShown((v) => !v)}
        aria-label={shown ? "Hide phone number" : "Show phone number"}
        className="shrink-0 rounded-md p-1 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
      >
        {shown ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </button>
    </span>
  );
}
