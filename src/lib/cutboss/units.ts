import type { UnitDisplay } from "./types.ts";

/** Stored lengths are integer sixteenths of an inch. */
export const TICKS_PER_INCH = 16;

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
  sixteenth: 1,
  eighth: 2,
  quarter: 4,
  half: 8,
  inch: 16,
  foot: 192,
} as const;
