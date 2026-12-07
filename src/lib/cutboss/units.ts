import type { UnitDisplay } from "./types.ts";

/**
 * Stored lengths are whole 64ths of an inch, so a 32nd (and half of one) is exact.
 * Until store version 7 they were sixteenths; migrate.ts scales older data by 4.
 */
export const TICKS_PER_INCH = 64;

export const MM_PER_INCH = 25.4;

/** Bare keypad/field quantity → inches, using the selected input unit. */
export function quantityToInches(n: number, unit: UnitDisplay): number {
  if (!Number.isFinite(n)) return 0;
  if (unit === "mm") return n / MM_PER_INCH;
  if (unit === "decimal-ft") return n * 12;
  return n;
}


export function ticksFromInches(inches: number): number {
  if (!Number.isFinite(inches)) return 0;
  return Math.round(inches * TICKS_PER_INCH);
}

export function inchesFromTicks(ticks: number): number {
  if (!Number.isFinite(ticks)) return 0;
  return ticks / TICKS_PER_INCH;
}

export const TICK = {
  thirtySecond: TICKS_PER_INCH / 32,
  sixteenth: TICKS_PER_INCH / 16,
  eighth: TICKS_PER_INCH / 8,
  quarter: TICKS_PER_INCH / 4,
  half: TICKS_PER_INCH / 2,
  inch: TICKS_PER_INCH,
  foot: TICKS_PER_INCH * 12,
} as const;

export const STICK_STOCK_IN = [96, 120, 144, 192] as const;
export const SHEET_STOCK_IN = [
  { width: 48, length: 96 },
  { width: 60, length: 60 },
  { width: 48, length: 120 },
] as const;

export function defaultStickStocks(): { lengthTicks: number; qty: number }[] {
  return STICK_STOCK_IN.map((inches) => ({
    lengthTicks: ticksFromInches(inches),
    qty: 0,
  }));
}

export function defaultSheetStocks(): {
  widthTicks: number;
  lengthTicks: number;
  qty: number;
}[] {
  return SHEET_STOCK_IN.map((s) => ({
    widthTicks: ticksFromInches(s.width),
    lengthTicks: ticksFromInches(s.length),
    qty: 0,
  }));
}

export function endTrimTicksForGrade(grade: "paint" | "stain"): number {
  return grade === "stain" ? TICK.quarter : 0;
}
