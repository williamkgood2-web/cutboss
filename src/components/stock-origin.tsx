import { stockOriginLabel } from "@/lib/cutboss/truck.ts";
import { cn } from "@/lib/utils";

/** "ON TRUCK" or "BUY" beside a stick or sheet in a plan. Nothing for a leftover or an old saved plan. */
export function StockOrigin({
  item,
  className,
}: {
  item: { source: "stock" | "offcut"; fromTruck?: boolean };
  className?: string;
}) {
  const label = stockOriginLabel(item);
  if (!label) return null;
  return (
    <span
      className={cn(
        "inline-block whitespace-nowrap rounded-md px-2 py-0.5 align-middle text-xs font-semibold uppercase tracking-wide",
        item.fromTruck ? "bg-surface-2 text-muted" : "bg-accent text-accent-fg",
        className,
      )}
    >
      {label}
    </span>
  );
}
