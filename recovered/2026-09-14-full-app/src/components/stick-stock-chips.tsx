import { Plus } from "lucide-react";
import { QtyStepper } from "@/components/qty-stepper";
import { Button } from "@/components/ui/button";
import { formatStickStockLabel } from "@/lib/cutboss/format.ts";
import type { StickStock } from "@/lib/cutboss/types.ts";

export function StickStockChips({
  stocks,
  onQty,
  offcutCount,
  onOffcut,
}: {
  stocks: StickStock[];
  onQty: (lengthTicks: number, qty: number) => void;
  offcutCount: number;
  onOffcut: () => void;
}) {
  return (
    <section>
      <h2 className="text-sm font-medium text-muted">On the truck</h2>
      <div className="mt-2 grid grid-cols-2 gap-2">
        {stocks.map((stock) => {
          const label = formatStickStockLabel(stock.lengthTicks);
          return (
            <div
              key={stock.lengthTicks}
              className="flex min-h-12 items-center justify-between gap-2 rounded-lg bg-surface px-3 shadow-[var(--shadow-border)]"
            >
              <span className="text-base font-medium tabular">{label}</span>
              <QtyStepper
                value={stock.qty}
                min={0}
                ariaLabel={`${label} on the truck`}
                onChange={(qty) => onQty(stock.lengthTicks, qty)}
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
