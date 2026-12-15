import { initialOf } from "@/lib/display-name";
import { cn } from "@/lib/utils";

/** Round photo, or the first letter of the name when there is no photo. */
export function UserAvatar({
  name,
  src,
  className,
}: {
  name: string | null | undefined;
  src?: string | null | undefined;
  className?: string;
}) {
  const base = cn("h-12 w-12 shrink-0 rounded-full", className);
  if (src) return <img src={src} alt="" className={cn(base, "object-cover")} />;
  return (
    <span className={cn(base, "grid place-items-center bg-primary/15 text-lg font-bold text-primary")}>
      {initialOf(name)}
    </span>
  );
}
