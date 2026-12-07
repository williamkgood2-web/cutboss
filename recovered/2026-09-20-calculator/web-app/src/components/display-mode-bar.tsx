import { UNIT_MODE_OPTIONS } from "@/lib/cutboss/format.ts";
import { hapticLight } from "@/lib/cutboss/haptics";
import type { UnitDisplay } from "@/lib/cutboss/types.ts";
import { cn } from "@/lib/utils";

export function DisplayModeBar({
  value,
  onChange,
}: {
  value: UnitDisplay;
  onChange: (value: UnitDisplay) => void;
}) {
  return (
    <div
      role="group"
      aria-label="Units"
      className="grid grid-cols-5 gap-1"
    >
      {UNIT_MODE_OPTIONS.map((option) => {
        const selected = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={selected}
            aria-label={option.label}
            onClick={() => {
              hapticLight();
              onChange(option.value);
            }}
            className={cn(
              "flex min-h-14 items-center justify-center rounded-md px-0.5 text-center text-[11px] font-semibold leading-tight tracking-wide",
              "transition-[transform,background-color,color,box-shadow] duration-[var(--motion-quick)] ease-[var(--ease-out)] active:scale-[0.96]",
              "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
              selected
                ? "bg-accent text-accent-fg"
                : "bg-surface text-fg shadow-[var(--shadow-border)]",
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
