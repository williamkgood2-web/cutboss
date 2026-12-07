import { QtyStepper } from "@/components/qty-stepper";
import {
  formatSheetStockLabel,
  formatStickStockLabel,
} from "@/lib/cutboss/format.ts";
import type { SheetStock, StickStock } from "@/lib/cutboss/types.ts";

export function StickStockRack({
  stocks,
  onQty,
}: {
  stocks: StickStock[];
  onQty: (lengthTicks: number, qty: number) => void;
}) {
  return (
    <section>
      <h2 className="text-sm font-medium text-muted">On the truck</h2>
      <ul className="mt-2 flex flex-col gap-1">
        {stocks.map((stock) => {
          const label = formatStickStockLabel(stock.lengthTicks);
          return (
            <li
              key={stock.lengthTicks}
              className="flex min-h-12 items-center justify-between gap-3 rounded-lg bg-surface px-3 shadow-[var(--shadow-border)]"
            >
              <span className="text-base font-medium tabular">{label}</span>
              <QtyStepper
                value={stock.qty}
                min={0}
                ariaLabel={`${label} on the truck`}
                onChange={(qty) => onQty(stock.lengthTicks, qty)}
              />
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function SheetStockRack({
  stocks,
  onQty,
}: {
  stocks: SheetStock[];
  onQty: (widthTicks: number, lengthTicks: number, qty: number) => void;
}) {
  return (
    <section>
      <h2 className="text-sm font-medium text-muted">On the truck</h2>
      <ul className="mt-2 flex flex-col gap-1">
        {stocks.map((stock) => {
          const label = formatSheetStockLabel(stock.widthTicks, stock.lengthTicks);
          return (
            <li
              key={`${stock.widthTicks}x${stock.lengthTicks}`}
              className="flex min-h-12 items-center justify-between gap-3 rounded-lg bg-surface px-3 shadow-[var(--shadow-border)]"
            >
              <span className="text-base font-medium tabular">{label}</span>
              <QtyStepper
                value={stock.qty}
                min={0}
                ariaLabel={`${label} on the truck`}
                onChange={(qty) => onQty(stock.widthTicks, stock.lengthTicks, qty)}
              />
            </li>
          );
        })}
      </ul>
    </section>
  );
}
