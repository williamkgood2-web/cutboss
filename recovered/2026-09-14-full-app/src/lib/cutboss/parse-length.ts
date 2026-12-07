import type { UnitDisplay } from "./types.ts";
import { TICKS_PER_INCH, quantityToInches, ticksFromInches } from "./units.ts";

export interface ConsumedLength {
  inches: number;
  rest: string;
}

function gcd(a: number, b: number): number {
  let x = Math.abs(Math.round(a));
  let y = Math.abs(Math.round(b));
  while (y) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x || 1;
}

const SUPER_CLASS = "⁰¹²³⁴⁵⁶⁷⁸⁹";
const SUB_CLASS = "₀₁₂₃₄₅₆₇₈₉";
const FRAC_SLASH_RE = "⁄"; // U+2044
const SUPER_TO_ASCII: Record<string, string> = {
  "⁰": "0",
  "¹": "1",
  "²": "2",
  "³": "3",
  "⁴": "4",
  "⁵": "5",
  "⁶": "6",
  "⁷": "7",
  "⁸": "8",
  "⁹": "9",
};
const SUB_TO_ASCII: Record<string, string> = {
  "₀": "0",
  "₁": "1",
  "₂": "2",
  "₃": "3",
  "₄": "4",
  "₅": "5",
  "₆": "6",
  "₇": "7",
  "₈": "8",
  "₉": "9",
};

/** Vulgar fraction glyphs → reduced inch fraction (exact ticks). */
const VULGAR_TO_FRAC: Record<string, { num: number; den: number }> = {
  "¼": { num: 1, den: 4 },
  "½": { num: 1, den: 2 },
  "¾": { num: 3, den: 4 },
  "⅛": { num: 1, den: 8 },
  "⅜": { num: 3, den: 8 },
  "⅝": { num: 5, den: 8 },
  "⅞": { num: 7, den: 8 },
};
const VULGAR_CLASS = "¼½¾⅛⅜⅝⅞";

function fromSuperDigits(s: string): number {
  const ascii = s.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]/g, (c) => SUPER_TO_ASCII[c] ?? c);
  return Number(ascii);
}

function fromSubDigits(s: string): number {
  const ascii = s.replace(/[₀₁₂₃₄₅₆₇₈₉]/g, (c) => SUB_TO_ASCII[c] ?? c);
  return Number(ascii);
}

/** Pull a feet-inch-fraction (or decimal inches, mm, decimal feet) off the front of a string. */
export function consumeLength(
  text: string,
  unit: UnitDisplay = "in-frac",
): ConsumedLength | null {
  let s = text.trimStart();
  if (!s) return null;

  const mm = s.match(/^(\d+(?:\.\d+)?)\s*mm\b/i);
  if (mm) {
    const inches = Number(mm[1]) / 25.4;
    if (!Number.isFinite(inches) || inches < 0) return null;
    return { inches, rest: s.slice(mm[0].length).trimStart() };
  }

  const decFt = s.match(/^(\d+\.\d+)\s*(?:'|(?:ft|feet)\b)\s*/i);
  if (decFt) {
    const inches = Number(decFt[1]) * 12;
    if (!Number.isFinite(inches) || inches < 0) return null;
    return { inches, rest: s.slice(decFt[0].length).trimStart() };
  }

  let feet = 0;
  // Optional dash after feet: 6'-9½ (Will FT-IN) as well as 6' 9-1/2"
  const ft = s.match(/^(\d+)\s*(?:'|ft|feet)-?\s*/i);
  if (ft) {
    feet = Number(ft[1]);
    s = s.slice(ft[0].length);
  }

  let inches = 0;
  let matchedIn = false;

  // Vulgar: 9½ / ½ (whole optional)
  const vulgarMix = s.match(
    new RegExp(`^(\\d+)?([${VULGAR_CLASS}])\\s*"?`),
  );
  // Proper small-both: 0⁵⁄₁₆ or ⁵⁄₁₆ (U+2044 + sub digits)
  const superSubMix = s.match(
    new RegExp(
      `^(\\d+)?([${SUPER_CLASS}]+)\\s*[${FRAC_SLASH_RE}]\\s*([${SUB_CLASS}]+)\\s*"?`,
    ),
  );
  // Legacy half-baked: 9¹/2 or 0⁵/16 (super num + ASCII den) — still accept
  const superMix = s.match(
    new RegExp(`^(\\d+)([${SUPER_CLASS}]+)\\s*/\\s*(\\d+)\\s*"?`),
  );
  const superFracOnly = s.match(
    new RegExp(`^([${SUPER_CLASS}]+)\\s*/\\s*(\\d+)\\s*"?`),
  );
  const hyphenMix = s.match(/^(\d+)\s*-\s*(\d+)\s*\/\s*(\d+)\s*"?/);
  const spaceMix = s.match(/^(\d+)\s+(\d+)\s*\/\s*(\d+)\s*"?/);
  const fracOnly = s.match(/^(\d+)\s*\/\s*(\d+)\s*"?/);
  const wholeIn = s.match(/^(\d+(?:\.\d+)?)\s*(?:in(?:ches?)?|")?(?!\d)/i);

  if (vulgarMix) {
    const glyph = vulgarMix[2]!;
    const vf = VULGAR_TO_FRAC[glyph];
    if (!vf) return null;
    const whole = vulgarMix[1] != null ? Number(vulgarMix[1]) : 0;
    inches = whole + vf.num / vf.den;
    s = s.slice(vulgarMix[0].length);
    matchedIn = true;
  } else if (superSubMix && (superSubMix[1] != null || ft || feet > 0)) {
    const den = fromSubDigits(superSubMix[3]!);
    if (!den) return null;
    const whole = superSubMix[1] != null ? Number(superSubMix[1]) : 0;
    inches = whole + fromSuperDigits(superSubMix[2]!) / den;
    s = s.slice(superSubMix[0].length);
    matchedIn = true;
  } else if (superMix) {
    const den = Number(superMix[3]);
    if (!den) return null;
    inches = Number(superMix[1]) + fromSuperDigits(superMix[2]!) / den;
    s = s.slice(superMix[0].length);
    matchedIn = true;
  } else if (superFracOnly && (ft || feet > 0)) {
    const den = Number(superFracOnly[2]);
    if (!den) return null;
    inches = fromSuperDigits(superFracOnly[1]!) / den;
    s = s.slice(superFracOnly[0].length);
    matchedIn = true;
  } else if (hyphenMix) {
    const den = Number(hyphenMix[3]);
    if (!den) return null;
    inches = Number(hyphenMix[1]) + Number(hyphenMix[2]) / den;
    s = s.slice(hyphenMix[0].length);
    matchedIn = true;
  } else if (spaceMix) {
    const den = Number(spaceMix[3]);
    if (!den) return null;
    inches = Number(spaceMix[1]) + Number(spaceMix[2]) / den;
    s = s.slice(spaceMix[0].length);
    matchedIn = true;
  } else if (fracOnly && (ft || feet > 0)) {
    const den = Number(fracOnly[2]);
    if (!den) return null;
    inches = Number(fracOnly[1]) / den;
    s = s.slice(fracOnly[0].length);
    matchedIn = true;
  } else if (fracOnly && !ft) {
    const den = Number(fracOnly[2]);
    if (!den) return null;
    inches = Number(fracOnly[1]) / den;
    s = s.slice(fracOnly[0].length);
    matchedIn = true;
  } else if (wholeIn) {
    const raw = Number(wholeIn[1]);
    const hadInchMark = /(?:in(?:ches?)?|")/i.test(wholeIn[0]);
    // decimal-ft bare numbers are feet (6.75 → 81"), but shop paste often types
    // 81.5 without a mark. Mixed fractions already stay inches via spaceMix.
    // Treat unmarked bare values above 16 as inches (longest default stick is 16').
    if (!hadInchMark && !ft && unit === "decimal-ft" && raw > 16) {
      inches = raw;
    } else {
      inches = !hadInchMark && !ft ? quantityToInches(raw, unit) : raw;
    }
    s = s.slice(wholeIn[0].length);
    matchedIn = true;
  }

  if (!ft && !matchedIn) return null;
  const total = feet * 12 + inches;
  if (!Number.isFinite(total) || total < 0) return null;
  return { inches: total, rest: s.trimStart() };
}

export function parseLengthToInches(
  text: string,
  unit: UnitDisplay = "in-frac",
): number | null {
  const got = consumeLength(text, unit);
  if (!got) return null;
  if (got.rest.trim() !== "") return null;
  return got.inches;
}

export function parseLengthToTicks(
  text: string,
  unit: UnitDisplay = "in-frac",
): number | null {
  const inches = parseLengthToInches(text, unit);
  if (inches == null) return null;
  return ticksFromInches(inches);
}

/** Whole inches plus a reduced fraction, e.g. 47-3/8". */
export function formatInchesFrac(inches: number, precision = TICKS_PER_INCH): string {
  const negative = inches < 0;
  const ticks = Math.round(Math.abs(inches) * precision);
  let whole = Math.floor(ticks / precision);
  let frac = ticks - whole * precision;
  if (frac === precision) {
    whole += 1;
    frac = 0;
  }
  let body: string;
  if (frac === 0) body = `${whole}"`;
  else {
    const g = gcd(frac, precision);
    body = `${whole}-${frac / g}/${precision / g}"`;
  }
  return `${negative ? "−" : ""}${body}`;
}

/** Room-style token: DR1, BA1, KIT. */
export function looksLikeGroup(token: string): boolean {
  if (!token) return false;
  if (/^[A-Za-z]{1,4}\d{1,3}$/.test(token)) return true;
  if (/^[A-Z]{2,4}$/.test(token)) return true;
  return false;
}

export function inferGroup(label: string): string {
  const t = label.trim();
  if (!t) return "";
  const first = t.split(/\s+/)[0] ?? "";
  return looksLikeGroup(first) ? first.toUpperCase() : "";
}

