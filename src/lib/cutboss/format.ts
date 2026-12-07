import type { Precision, UnitDisplay } from "./types.ts";
import { inchesFromTicks, TICKS_PER_INCH } from "./units.ts";
import { formatInchesFrac } from "./parse-length.ts";

/** Internal snap so lengths do not accumulate error. 1/64". */
export const INTERNAL_DENOM = 64;

export type ConvMode = UnitDisplay;

export const CONV_CYCLE: ConvMode[] = [
  "in-frac",
  "ft-in-frac",
  "decimal-in",
  "decimal-ft",
  "mm",
];

export const UNIT_MODE_OPTIONS: { value: UnitDisplay; label: string }[] = [
  { value: "in-frac", label: "IN" },
  { value: "ft-in-frac", label: "FT-IN" },
  { value: "decimal-in", label: "IN DEC" },
  { value: "decimal-ft", label: "FT DEC" },
  { value: "mm", label: "MM" },
];

/** Short name of a unit, as printed on its tab ("FT-IN"). */
export function unitLabel(unit: UnitDisplay): string {
  return UNIT_MODE_OPTIONS.find((o) => o.value === unit)?.label ?? unit;
}

export type LengthFmt = { precision: Precision; unit: UnitDisplay };

export function snapInternal(inches: number): number {
  return Math.round(inches * INTERNAL_DENOM) / INTERNAL_DENOM;
}

export function roundToPrecision(inches: number, precision: Precision): number {
  return Math.round(inches * precision) / precision;
}

export function gcd(a: number, b: number): number {
  let x = Math.abs(Math.round(a));
  let y = Math.abs(Math.round(b));
  while (y) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x || 1;
}

/** Inches + fraction. 36" stays 36". 81.5" → 81½". Never promotes to feet. */
export function formatInFrac(inches: number, precision: Precision): string {
  const negative = inches < 0;
  const ticks = Math.round(Math.abs(inches) * precision);
  let whole = Math.floor(ticks / precision);
  let fracNum = ticks - whole * precision;
  if (fracNum === precision) {
    whole += 1;
    fracNum = 0;
  }
  let body: string;
  if (fracNum === 0) {
    body = `${whole}"`;
  } else {
    const g = gcd(fracNum, precision);
    const glyph = formatFracGlyph(fracNum / g, precision / g);
    body = whole === 0 ? `${glyph}"` : `${whole}${glyph}"`;
  }
  return `${negative ? "−" : ""}${body}`;
}

const SUPER_DIGITS = "⁰¹²³⁴⁵⁶⁷⁸⁹";
const SUB_DIGITS = "₀₁₂₃₄₅₆₇₈₉";
/** Unicode fraction slash — both sides stay small (U+2044). */
export const FRAC_SLASH = "\u2044";

/** Standard vulgar glyphs that match exact inch ticks (after reduce). */
const VULGAR_FRAC: ReadonlyMap<string, string> = new Map([
  ["1/4", "¼"],
  ["1/2", "½"],
  ["3/4", "¾"],
  ["1/8", "⅛"],
  ["3/8", "⅜"],
  ["5/8", "⅝"],
  ["7/8", "⅞"],
]);

/** Map ASCII digits → unicode superscripts (fraction numerators). */
export function toSuperDigits(n: number): string {
  return String(Math.abs(Math.round(n)))
    .split("")
    .map((d) => SUPER_DIGITS[Number(d)] ?? d)
    .join("");
}

/** Map ASCII digits → unicode subscripts (fraction denominators). */
export function toSubDigits(n: number): string {
  return String(Math.abs(Math.round(n)))
    .split("")
    .map((d) => SUB_DIGITS[Number(d)] ?? d)
    .join("");
}

/**
 * Proper small-both fraction glyph for FT-IN display:
 * vulgar where they exist (¼½¾⅛⅜⅝⅞), else super⁄sub with U+2044.
 */
export function vulgarFrac(num: number, den: number): string | null {
  const n = Math.abs(Math.round(num));
  const d = Math.abs(Math.round(den));
  return VULGAR_FRAC.get(`${n}/${d}`) ?? null;
}

export function formatFracGlyph(num: number, den: number): string {
  const vulgar = vulgarFrac(num, den);
  if (vulgar) return vulgar;
  const n = Math.abs(Math.round(num));
  const d = Math.abs(Math.round(den));
  return `${toSuperDigits(n)}${FRAC_SLASH}${toSubDigits(d)}`;
}

/** e.g. 6'-3¼ — always includes feet. 36" → 3'-0. Fraction-only inches: 1'-0⁵⁄₁₆. */
export function formatFtInFrac(inches: number, precision: Precision): string {
  const negative = inches < 0;
  const ticks = Math.round(Math.abs(inches) * precision);
  let wholeInTotal = Math.floor(ticks / precision);
  let fracNum = ticks - wholeInTotal * precision;

  if (fracNum === precision) {
    wholeInTotal += 1;
    fracNum = 0;
  }

  let feet = Math.floor(wholeInTotal / 12);
  let wholeIn = wholeInTotal - feet * 12;
  if (wholeIn >= 12) {
    feet += Math.floor(wholeIn / 12);
    wholeIn = wholeIn % 12;
  }

  // Negatives under 1': skip leading −0'-…; paint signed inch-fraction instead.
  // Positives still keep 0'-8⅜ etc. Feet ≥ 1 keep −F'-I… as today.
  if (negative && feet === 0) {
    return formatInFrac(inches, precision);
  }

  let inchPart: string;
  if (fracNum > 0) {
    const g = gcd(fracNum, precision);
    const num = fracNum / g;
    const den = precision / g;
    // Will FT-IN: F'-I¼ or F'-0⁵⁄₁₆ (zero whole inches kept; both parts small)
    inchPart = `${wholeIn}${formatFracGlyph(num, den)}`;
  } else {
    inchPart = `${wholeIn}`;
  }

  return `${negative ? "−" : ""}${feet}'-${inchPart}`;
}

function trimDecimal(n: number, digits: number): string {
  const body = Math.abs(n).toFixed(digits);
  return body.replace(/\.?0+$/, "");
}

/** Plain unitless number (ratio / count) — no inch/foot/mm suffix. */
export function formatUnitless(n: number, digits = 8): string {
  if (!Number.isFinite(n)) return "0";
  const sign = n < 0 ? "−" : "";
  return `${sign}${trimDecimal(n, digits)}`;
}

/** Free decimal inches — no sixteenth snap (Will 2026-09-12). Precision unused. */
export function formatDecimalIn(inches: number, _precision?: Precision): string {
  const sign = inches < 0 ? "−" : "";
  return `${sign}${trimDecimal(inches, 8)}"`;
}

/** Free decimal feet — no fraction snap. Precision unused. */
export function formatDecimalFt(inches: number, _precision?: Precision): string {
  const ft = inches / 12;
  const sign = ft < 0 ? "−" : "";
  return `${sign}${trimDecimal(ft, 8)}'`;
}

/** Free millimetres — no inch-fraction snap. Precision unused for display digits. */
export function formatMm(inches: number, _precision?: Precision): string {
  const mm = inches * 25.4;
  const sign = mm < 0 ? "−" : "";
  return `${sign}${trimDecimal(mm, 4)} mm`;
}

export function formatConv(
  inches: number,
  mode: ConvMode,
  precision: Precision,
): string {
  return formatLength(inches, { precision, unit: mode });
}

export function formatLength(
  inches: number,
  opts: { precision: Precision; unit: UnitDisplay },
): string {
  if (opts.unit === "mm") return formatMm(inches, opts.precision);
  if (opts.unit === "decimal-in") return formatDecimalIn(inches, opts.precision);
  if (opts.unit === "decimal-ft") return formatDecimalFt(inches, opts.precision);
  if (opts.unit === "in-frac") return formatInFrac(inches, opts.precision);
  return formatFtInFrac(inches, opts.precision);
}

/** Next two formats in the CONV cycle — a glance, not the saved mode. */
export function formatSecondary(
  inches: number,
  current: ConvMode,
  precision: Precision,
): string {
  if (current === "mm") {
    return formatInFrac(inches, precision);
  }
  const i = CONV_CYCLE.indexOf(current);
  const start = i < 0 ? 0 : i;
  const a = CONV_CYCLE[(start + 1) % CONV_CYCLE.length]!;
  const b = CONV_CYCLE[(start + 2) % CONV_CYCLE.length]!;
  return `${formatConv(inches, a, precision)}  ·  ${formatConv(inches, b, precision)}`;
}

export function lengthPlaceholder(unit: UnitDisplay): string {
  if (unit === "mm") return "2070 mm";
  if (unit === "decimal-ft") return "6.75'";
  if (unit === "decimal-in") return '81.5"';
  if (unit === "ft-in-frac") return "6'-9½";
  return '81½"';
}

export function fractionLabel(inches: number, precision: Precision): string {
  if (inches === 0) return "0";
  // Sub-foot compact (kerf/trim): keep inch-fraction style, drop 0'-…
  if (Math.abs(inches) < 12) return formatInFrac(inches, precision);
  return formatFtInFrac(inches, precision);
}

/**
 * A stored length never prints rounded. When it does not land on the chosen fraction
 * (a 13/32 part with Settings on 1/16), it prints at the finer fraction it needs.
 */
export function exactPrecision(ticks: number, precision: Precision): Precision {
  for (const p of [precision, 32, 64]) {
    if (p >= precision && Number.isInteger((ticks * p) / TICKS_PER_INCH)) return p as Precision;
  }
  return 64 as Precision;
}

export function formatTicks(
  ticks: number,
  opts: { precision: Precision; unit: UnitDisplay },
): string {
  return formatLength(inchesFromTicks(ticks), {
    ...opts,
    precision: exactPrecision(ticks, opts.precision),
  });
}

/** Kerf, trim, leftover thresholds — drop the 0' on sub-foot sizes in FT-IN. */
export function formatTicksCompact(
  ticks: number,
  opts: { precision: Precision; unit: UnitDisplay },
): string {
  if (opts.unit === "ft-in-frac") {
    return fractionLabel(inchesFromTicks(ticks), exactPrecision(ticks, opts.precision));
  }
  return formatTicks(ticks, opts);
}

export function formatRect(
  widthTicks: number,
  lengthTicks: number,
  opts: { precision: Precision; unit: UnitDisplay },
): string {
  return `${formatTicksCompact(widthTicks, opts)} × ${formatTicksCompact(lengthTicks, opts)}`;
}

export function settingsToConv(unit: UnitDisplay): ConvMode {
  return unit;
}

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

/** Whole feet as 8' / 10' — stock lengths on the truck. */
export function formatStickStockLabel(lengthTicks: number): string {
  const inches = inchesFromTicks(lengthTicks);
  if (inches > 0 && inches % 12 === 0) return `${inches / 12}'`;
  return formatFtInFrac(inches, 16);
}

export function formatSheetStockLabel(widthTicks: number, lengthTicks: number): string {
  return `${formatStickStockLabel(widthTicks)} × ${formatStickStockLabel(lengthTicks)}`;
}

/** Shop inches without the inch mark, e.g. 24-3/4. Packer tags keep this. */
export function formatShopFrac(ticks: number, precision: Precision = 16): string {
  return formatInchesFrac(inchesFromTicks(ticks), exactPrecision(ticks, precision)).replace(/"$/, "");
}

/** Truck chips: 48×96. */
export function formatSheetChip(widthTicks: number, lengthTicks: number): string {
  return `${formatShopFrac(widthTicks)}×${formatShopFrac(lengthTicks)}`;
}

/** Unplaced copy: 4×8, 5×5, 4×10. */
export function formatSheetFeetName(widthTicks: number, lengthTicks: number): string {
  const w = inchesFromTicks(widthTicks);
  const l = inchesFromTicks(lengthTicks);
  if (w > 0 && l > 0 && w % 12 === 0 && l % 12 === 0) return `${w / 12}×${l / 12}`;
  return `${formatShopFrac(widthTicks)} × ${formatShopFrac(lengthTicks)}`;
}

export function formatShortDate(ms: number): string {
  const d = new Date(ms);
  return `${MONTHS[d.getMonth()]} ${d.getDate()}`;
}
