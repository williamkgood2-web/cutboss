import type { SequencedSheet, SequencedStick, SheetBuyLine, StickBuyLine } from "./types.ts";

/*
 * A plan uses what is on the truck before it buys. Each factory stick or sheet
 * in a plan carries `fromTruck`: true = already on the truck, false = buy.
 * Vault leftovers do not carry it, and neither do plans saved before 2026-12-07.
 */

/** "on truck" or "buy". Empty for a vault leftover and for a plan saved before this was recorded. */
export function stockOriginLabel(item: { source: "stock" | "offcut"; fromTruck?: boolean }): string {
  if (item.source !== "stock" || item.fromTruck == null) return "";
  return item.fromTruck ? "on truck" : "buy";
}

/** What to pull off the truck for this plan, longest first. */
export function stickTruckList(sticks: SequencedStick[]): StickBuyLine[] {
  const count = new Map<number, number>();
  for (const s of sticks) {
    if (s.source !== "stock" || s.fromTruck !== true) continue;
    count.set(s.stockLengthTicks, (count.get(s.stockLengthTicks) ?? 0) + 1);
  }
  return [...count.keys()]
    .sort((a, b) => b - a)
    .map((len) => ({ lengthTicks: len, qty: count.get(len)! }));
}

/** What to pull off the truck for this plan, in the order the sheets appear. */
export function sheetTruckList(sheets: SequencedSheet[]): SheetBuyLine[] {
  const lines = new Map<string, SheetBuyLine>();
  for (const s of sheets) {
    if (s.source !== "stock" || s.fromTruck !== true) continue;
    const key = `${s.widthTicks}x${s.lengthTicks}`;
    const line = lines.get(key) ?? { widthTicks: s.widthTicks, lengthTicks: s.lengthTicks, qty: 0 };
    line.qty += 1;
    lines.set(key, line);
  }
  return [...lines.values()];
}
