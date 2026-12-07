import { UNIT_MODE_OPTIONS } from "@/lib/cutboss/format.ts";
import { hapticLight } from "@/lib/cutboss/haptics";
import type { UnitDisplay } from "@/lib/cutboss/types.ts";
import { cn } from "@/lib/utils";

/**
 * The five unit choices. On the calculator (`wood`) they are hardwood keys:
 * cherry for the selected unit, ebony for the rest. In Settings they are plain chips.
 */
export function DisplayModeBar({
  value,
  onChange,
  wood = false,
  glance,
}: {
  value: UnitDisplay;
  onChange: (value: UnitDisplay) => void;
  wood?: boolean;
  /** The unit CONV is showing right now. Its tab gets an outline when it is not the selected one. */
  glance?: UnitDisplay;
}) {
  return (
    <div role="group" aria-label="Units" className="grid grid-cols-5 gap-1">
      {UNIT_MODE_OPTIONS.map((option) => {
        const selected = option.value === value;
        const glanced = !selected && glance !== undefined && option.value === glance;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={selected}
            aria-label={option.label}
            data-wood={wood ? (selected ? "cherry" : "ebony") : undefined}
            data-glance={glanced ? "" : undefined}
            onClick={() => {
              hapticLight();
              onChange(option.value);
            }}
            className={cn(
              "flex items-center justify-center px-0.5 text-center text-[11px] font-semibold leading-tight tracking-wide",
              wood
                ? "cb-key cb-key-tab min-h-11"
                : cn(
                    "min-h-14 rounded-md",
                    "transition-[transform,background-color,color,box-shadow] duration-[var(--motion-quick)] ease-[var(--ease-out)] active:scale-[0.96]",
                    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
                    selected ? "bg-accent text-accent-fg" : "bg-surface text-fg shadow-[var(--shadow-border)]",
                  ),
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
