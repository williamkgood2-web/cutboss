import { Plus } from "lucide-react";
import { GrainFourByEightIcon } from "@/components/grain-four-by-eight-icon";
import { QtyStepper } from "@/components/qty-stepper";
import { Button } from "@/components/ui/button";
import { formatSheetChip } from "@/lib/cutboss/format.ts";
import { SHEET_GRAIN_ALONG_TITLE } from "@/lib/cutboss/labels.ts";
import type { SheetGrainAlong, SheetStock } from "@/lib/cutboss/types.ts";
import { cn } from "@/lib/utils";

export function SheetStockChips({
  stocks,
  onQty,
  offcutCount,
  onOffcut,
  grainAlong,
  onGrainAlong,
}: {
  stocks: SheetStock[];
  onQty: (widthTicks: number, lengthTicks: number, qty: number) => void;
  offcutCount: number;
  onOffcut: () => void;
  grainAlong?: SheetGrainAlong;
  onGrainAlong?: (along: SheetGrainAlong) => void;
}) {
  return (
    <section>
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-medium text-muted">On the truck</h2>
        {grainAlong && onGrainAlong ? (
          <div className="flex items-center gap-1" role="group" aria-label="Sheet grain">
            {(
              [
                { value: "length" as const, title: SHEET_GRAIN_ALONG_TITLE.length },
                { value: "width" as const, title: SHEET_GRAIN_ALONG_TITLE.width },
              ] as const
            ).map((opt) => {
              const selected = grainAlong === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  title={opt.title}
                  aria-label={opt.title}
                  aria-pressed={selected}
                  onClick={() => onGrainAlong(opt.value)}
                  className={cn(
                    "flex items-center rounded-md p-1.5",
                    selected
                      ? "bg-accent text-accent-fg"
                      : "bg-surface text-fg shadow-[var(--shadow-border)]",
                  )}
                >
                  <GrainFourByEightIcon grainAlong={opt.value} />
                </button>
              );
            })}
          </div>
        ) : null}
      </div>
      <div className="mt-2 grid grid-cols-1 gap-2">
        {stocks.map((stock) => {
          const label = formatSheetChip(stock.widthTicks, stock.lengthTicks);
          return (
            <div
              key={`${stock.widthTicks}x${stock.lengthTicks}`}
              className="flex min-h-12 items-center justify-between gap-2 rounded-lg bg-surface px-3 shadow-[var(--shadow-border)]"
            >
              <span className="text-base font-medium tabular">{label}</span>
              <QtyStepper
                value={stock.qty}
                min={0}
                ariaLabel={`${label} on the truck`}
                onChange={(qty) => onQty(stock.widthTicks, stock.lengthTicks, qty)}
              />
            </div>
          );
        })}
      </div>
      <Button
        type="button"
        variant="secondary"
        onClick={onOffcut}
        className="mt-2 w-full pl-3 pr-3.5"
      >
        <Plus className="size-4" strokeWidth={2.25} />
        {offcutCount > 0 ? `${offcutCount} offcut${offcutCount === 1 ? "" : "s"} in this run` : "Offcut"}
      </Button>
    </section>
  );
}
