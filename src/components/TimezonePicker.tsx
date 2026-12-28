import { useMemo, useState } from "react";
import { Check, ChevronsUpDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { allTimezones, offsetLabel } from "@/lib/timezones";

/** Searchable list of every time zone; type a city or country area to find it. */
export function TimezonePicker({ id, value, disabled, onChange }: { id?: string; value: string; disabled?: boolean; onChange: (zone: string) => void }) {
  const [open, setOpen] = useState(false);
  // Built only once the list is opened, in the browser.
  const zones = useMemo(() => (open ? allTimezones().map((z) => ({ ...z, offset: offsetLabel(z.value) })) : []), [open]);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button id={id} type="button" variant="outline" role="combobox" aria-expanded={open} disabled={disabled} className="grid w-full grid-cols-[minmax(0,1fr)_auto] gap-2 font-normal">
          <span className="truncate text-left">{value || "Loading…"}</span>
          <ChevronsUpDown className="h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-(--radix-popover-trigger-width) p-0" align="start">
        <Command>
          <CommandInput placeholder="Search city or region…" />
          <CommandList>
            <CommandEmpty>No time zone found.</CommandEmpty>
            <CommandGroup>
              {zones.map((z) => (
                <CommandItem
                  key={z.value}
                  value={`${z.label} ${z.value}`}
                  onSelect={() => {
                    setOpen(false);
                    if (z.value !== value) onChange(z.value);
                  }}
                >
                  <Check className={`h-4 w-4 shrink-0 ${z.value === value ? "opacity-100" : "opacity-0"}`} />
                  <span className="min-w-0 flex-1 truncate">{z.label}</span>
                  <span className="shrink-0 text-xs text-muted-foreground">{z.offset}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
