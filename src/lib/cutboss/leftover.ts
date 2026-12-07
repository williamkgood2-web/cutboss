/** Keep / scrap rules. Thresholds live on Settings and are overridable in Jobs. */

import type { SheetSequenceResult, StickSequenceResult } from "./types.ts";

export function keepStickLeftover(
  leftoverTicks: number,
  thresholdTicks: number,
): boolean {
  return leftoverTicks >= thresholdTicks;
}

/** Sheet leftover is keep only if BOTH sides meet the threshold. */
export function keepSheetLeftover(
  widthTicks: number,
  lengthTicks: number,
  thresholdTicks: number,
): boolean {
  return widthTicks >= thresholdTicks && lengthTicks >= thresholdTicks;
}

export function stickKeepers(result: StickSequenceResult): number[] {
  return result.sticks
    .filter((s) => s.leftoverKeep && s.leftoverTicks > 0)
    .map((s) => s.leftoverTicks);
}

export function sheetKeepers(
  result: SheetSequenceResult,
): { widthTicks: number; lengthTicks: number }[] {
  const out: { widthTicks: number; lengthTicks: number }[] = [];
  for (const sh of result.sheets) {
    for (const st of sh.strips) {
      if (st.leftover?.keep) {
        out.push({ widthTicks: st.leftover.widthTicks, lengthTicks: st.leftover.lengthTicks });
      }
    }
    if (sh.leftoverBand?.keep) {
      out.push({
        widthTicks: sh.leftoverBand.widthTicks,
        lengthTicks: sh.leftoverBand.lengthTicks,
      });
    }
  }
  return out;
}
