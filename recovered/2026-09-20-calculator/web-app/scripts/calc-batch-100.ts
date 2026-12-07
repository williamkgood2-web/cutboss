/**
 * CutBoss calc-engine batch ~100 ops × 5 unit modes.
 * Dig QA 2026-09-12 — reproducible against runTokens / primaryDisplay / resultUnitless.
 * Run: npx tsx scripts/calc-batch-100.ts
 */
import { writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import {
  primaryDisplay,
  reduceCalc,
  runTokens,
  shownInches,
  type CalcState,
} from "../src/lib/cutboss/calc-engine.ts";
import { formatConv, formatUnitless } from "../src/lib/cutboss/format.ts";
import type { UnitDisplay } from "../src/lib/cutboss/types.ts";

const MODES: UnitDisplay[] = [
  "in-frac",
  "ft-in-frac",
  "decimal-in",
  "decimal-ft",
  "mm",
];

const MODE_LABEL: Record<UnitDisplay, string> = {
  "in-frac": "IN",
  "ft-in-frac": "FT-IN",
  "decimal-in": "IN DEC",
  "decimal-ft": "FT DEC",
  mm: "MM",
};

const ARTIFACT_DIR = "/workspace/cutboss-qa/calc-batch-100-2026-09-12";
const EPS = 1e-9;

type Expect = {
  resultIn?: number;
  primary?: string;
  resultUnitless?: boolean;
  error?: string | null;
  /** When true, only check that error is set (message may vary). */
  errorSet?: boolean;
  shownInches?: number;
};

type Case = {
  id: string;
  tokens: string;
  /** Optional post-token steps (e.g. extra =, CONV, unit display switch). */
  after?: Array<"eq" | "conv" | "clr">;
  expect: Expect;
  note?: string;
};

function approx(a: number, b: number, eps = EPS): boolean {
  if (!Number.isFinite(a) || !Number.isFinite(b)) return a === b;
  return Math.abs(a - b) <= eps || Math.abs(a - b) <= Math.max(Math.abs(a), Math.abs(b)) * 1e-9;
}

function inchesFromQty(n: number, unit: UnitDisplay): number {
  if (unit === "mm") return n / 25.4;
  if (unit === "decimal-ft") return n * 12;
  return n;
}

function fmtPrimary(inches: number, unitless: boolean, unit: UnitDisplay): string {
  if (unitless) return formatUnitless(inches);
  return formatConv(inches, unit, 16);
}

/** Digit-spaced token string for a decimal/int quantity. */
function qtyTokens(n: number | string): string {
  const s = String(n);
  return s.split("").join(" ");
}

function buildCasesForMode(unit: UnitDisplay): Case[] {
  const cases: Case[] = [];
  const push = (c: Case) => cases.push(c);

  // ——— Entry / identity ———
  const entries: { id: string; tokens: string; inches: number }[] = [];
  if (unit === "mm") {
    for (const mm of [0, 1, 10, 25, 25.4, 100, 254, 1000, 2070, 3048]) {
      entries.push({
        id: `entry-${mm}`,
        tokens: `${qtyTokens(mm)} =`,
        inches: inchesFromQty(mm, unit),
      });
    }
  } else if (unit === "decimal-ft") {
    for (const ft of [0, 1, 2, 3, 6, 6.25, 6.75, 8, 10, 12.5]) {
      entries.push({
        id: `entry-${ft}ft`,
        tokens: `${qtyTokens(ft)} =`,
        inches: inchesFromQty(ft, unit),
      });
    }
  } else {
    // in-frac, ft-in-frac, decimal-in — bare qty is inches
    for (const inch of [0, 1, 6, 12, 24, 36, 48, 72, 81.5, 96, 120]) {
      entries.push({
        id: `entry-${inch}in`,
        tokens: `${qtyTokens(inch)} =`,
        inches: inch,
      });
    }
  }
  for (const e of entries) {
    push({
      id: e.id,
      tokens: e.tokens,
      expect: {
        resultIn: e.inches,
        resultUnitless: false,
        error: null,
        primary: fmtPrimary(e.inches, false, unit),
      },
    });
  }

  // ——— + − × ÷ with lengths (bare qty in unit) ———
  type Bin = { a: number; op: "+" | "−" | "×" | "÷"; b: number; out: number; unitless?: boolean };
  const bins: Bin[] = [];

  if (unit === "mm") {
    const pairs: [number, number][] = [
      [25, 25],
      [100, 50],
      [10, 5],
      [2070, 30],
      [0, 100],
      [500, 250],
      [12.7, 12.7],
      [1, 2],
      [3048, 25.4],
      [99.9, 0.1],
    ];
    for (const [a, b] of pairs) {
      bins.push({ a, op: "+", b, out: inchesFromQty(a + b, unit) });
      bins.push({ a, op: "−", b, out: inchesFromQty(a - b, unit) });
      // ×÷ bare RHS = scalar (not mm length) when no unit key
      bins.push({ a, op: "×", b, out: inchesFromQty(a, unit) * b });
      if (b !== 0) bins.push({ a, op: "÷", b, out: inchesFromQty(a, unit) / b });
    }
  } else if (unit === "decimal-ft") {
    const pairs: [number, number][] = [
      [1, 1],
      [3, 2],
      [6, 3],
      [6.25, 1.75],
      [8, 2],
      [0, 5],
      [10.5, 0.5],
      [4, 4],
      [12, 3],
      [2.5, 1.25],
    ];
    for (const [a, b] of pairs) {
      bins.push({ a, op: "+", b, out: inchesFromQty(a + b, unit) });
      bins.push({ a, op: "−", b, out: inchesFromQty(a - b, unit) });
      bins.push({ a, op: "×", b, out: inchesFromQty(a, unit) * b });
      if (b !== 0) bins.push({ a, op: "÷", b, out: inchesFromQty(a, unit) / b });
    }
  } else {
    // inches-based modes
    const pairs: [number, number][] = [
      [12, 12],
      [36, 12],
      [81.5, 0.5],
      [100, 25],
      [0, 48],
      [72, 24],
      [48, 16],
      [7, 3],
      [15.25, 4.75],
      [96, 8],
    ];
    for (const [a, b] of pairs) {
      bins.push({ a, op: "+", b, out: a + b });
      bins.push({ a, op: "−", b, out: a - b });
      bins.push({ a, op: "×", b, out: a * b });
      if (b !== 0) bins.push({ a, op: "÷", b, out: a / b });
    }
  }

  let binIdx = 0;
  for (const b of bins) {
    binIdx++;
    const unitless = b.unitless ?? false;
    push({
      id: `arith-${binIdx}-${b.op}`,
      tokens: `${qtyTokens(b.a)} ${b.op} ${qtyTokens(b.b)} =`,
      expect: {
        resultIn: b.out,
        resultUnitless: unitless,
        error: null,
        primary: fmtPrimary(b.out, unitless, unit),
      },
    });
  }

  // ——— Repeat-equals ———
  if (unit === "mm") {
    // 10 mm + = → 20 mm, = → 30 mm
    const ten = inchesFromQty(10, "mm");
    push({
      id: "repeat-plus-2",
      tokens: `${qtyTokens(10)} + =`,
      after: ["eq"],
      expect: { resultIn: ten * 3, resultUnitless: false, primary: fmtPrimary(ten * 3, false, unit) },
    });
    push({
      id: "repeat-times-2",
      tokens: `${qtyTokens(5)} × =`,
      after: ["eq"],
      expect: {
        resultIn: inchesFromQty(5, "mm") * 5 * 5,
        resultUnitless: false,
      },
    });
  } else if (unit === "decimal-ft") {
    push({
      id: "repeat-plus-2",
      tokens: "2 + =",
      after: ["eq"],
      expect: { resultIn: 72, resultUnitless: false, primary: fmtPrimary(72, false, unit) }, // 2+2+2 ft
    });
    push({
      id: "repeat-times-explicit",
      tokens: "2 × 3 =",
      after: ["eq"],
      expect: { resultIn: 216, resultUnitless: false }, // 6ft * 3 = 18ft = 216in, then *3 = 648? Wait
      // 2ft × 3 = 6ft = 72in; repeat ×3 → 216in
    });
  } else {
    push({
      id: "repeat-plus-classic",
      tokens: "7 + =",
      after: ["eq", "eq"],
      expect: { resultIn: 28, resultUnitless: false, primary: fmtPrimary(28, false, unit) },
    });
    push({
      id: "repeat-times",
      tokens: "5 × =",
      after: ["eq"],
      expect: { resultIn: 125, resultUnitless: false },
    });
    push({
      id: "repeat-plus-rhs",
      tokens: "7 + 3 =",
      after: ["eq"],
      expect: { resultIn: 13, resultUnitless: false },
    });
    push({
      id: "repeat-minus",
      tokens: "20 − 5 =",
      after: ["eq", "eq"],
      expect: { resultIn: 5, resultUnitless: false },
    });
    push({
      id: "repeat-div",
      tokens: "64 ÷ 2 =",
      after: ["eq", "eq"],
      expect: { resultIn: 8, resultUnitless: false },
    });
  }

  // ——— Edge: 0, div-by-zero ———
  push({
    id: "zero-plus",
    tokens: `${qtyTokens(0)} + ${qtyTokens(unit === "decimal-ft" ? 1 : unit === "mm" ? 25 : 12)} =`,
    expect: {
      resultIn: inchesFromQty(unit === "decimal-ft" ? 1 : unit === "mm" ? 25 : 12, unit),
      resultUnitless: false,
      error: null,
    },
  });
  push({
    id: "div-by-zero",
    tokens: `${qtyTokens(unit === "mm" ? 100 : unit === "decimal-ft" ? 6 : 36)} ÷ 0 =`,
    expect: {
      error: "Can't divide by zero.",
      // resultIn stays at left operand (pre-equals left)
      resultIn: inchesFromQty(unit === "mm" ? 100 : unit === "decimal-ft" ? 6 : 36, unit),
    },
  });
  push({
    id: "zero-times",
    tokens: `${qtyTokens(unit === "mm" ? 50 : 24)} × 0 =`,
    expect: { resultIn: 0, resultUnitless: false, error: null },
  });

  // ——— Long chained expressions ———
  if (unit === "mm") {
    push({
      id: "chain-add",
      tokens: "10 + 10 + 10 + 10 =",
      expect: { resultIn: inchesFromQty(40, "mm"), resultUnitless: false },
    });
    push({
      id: "chain-mixed",
      tokens: "100 + 50 − 25 × 2 =",
      // PEMDAS: 100+50-(25×2) = 100 mm
      expect: { resultIn: inchesFromQty(100, "mm"), resultUnitless: false },
    });
  } else if (unit === "decimal-ft") {
    push({
      id: "chain-add",
      tokens: "1 + 1 + 1 + 1 =",
      expect: { resultIn: 48, resultUnitless: false },
    });
    push({
      id: "chain-mixed",
      tokens: "2 + 1 − 0 . 5 × 2 =",
      // PEMDAS: 2+1-(0.5×2) = 2 ft = 24 in
      expect: { resultIn: 24, resultUnitless: false },
    });
  } else {
    push({
      id: "chain-add",
      tokens: "10 + 10 + 10 + 10 =",
      expect: { resultIn: 40, resultUnitless: false },
    });
    push({
      id: "chain-mixed",
      tokens: "100 + 50 − 25 × 2 =",
      // PEMDAS: 100+50-(25×2) = 100
      expect: { resultIn: 100, resultUnitless: false },
    });
    push({
      id: "chain-long",
      tokens: "1 + 2 + 3 + 4 + 5 + 6 + 7 + 8 + 9 =",
      expect: { resultIn: 45, resultUnitless: false },
    });
  }

  // ——— CONV mid-value (cycles display mode on state, value unchanged) ———
  {
    const tok =
      unit === "mm"
        ? "2070 ="
        : unit === "decimal-ft"
          ? "6 . 7 5 ="
          : "8 1 . 5 =";
    const inches =
      unit === "mm"
        ? inchesFromQty(2070, "mm")
        : unit === "decimal-ft"
          ? 81
          : 81.5;
    push({
      id: "conv-preserves-inches",
      tokens: tok,
      after: ["conv", "conv"],
      expect: { shownInches: inches, resultIn: inches, resultUnitless: false },
      note: "CONV cycles s.conv; shownInches/resultIn unchanged",
    });
  }

  // ——— Unit-display switch (same inches, different primary via format) ———
  {
    const inches = unit === "mm" ? inchesFromQty(254, "mm") : unit === "decimal-ft" ? 36 : 36;
    const tok =
      unit === "mm" ? "254 =" : unit === "decimal-ft" ? "3 =" : "36 =";
    push({
      id: "unit-switch-format-in-frac",
      tokens: tok,
      expect: {
        resultIn: inches,
        primary: formatConv(inches, "in-frac", 16),
      },
      note: "re-check: primary under in-frac display of same inches — handled in runner via altUnit",
    });
  }

  // ——— Free decimals (DEC modes + mm) ———
  if (unit === "decimal-in") {
    for (const d of ["1.2345", "0.0625", "81.123456", "3.14159", "12.0001"]) {
      const n = Number(d);
      push({
        id: `free-dec-${d}`,
        tokens: `${qtyTokens(d)} =`,
        expect: {
          resultIn: n,
          primary: fmtPrimary(n, false, unit),
          resultUnitless: false,
        },
        note: "no 1/16 snap",
      });
    }
    // prove not snapped
    push({
      id: "free-dec-no-snap",
      tokens: "1 . 2 3 4 5 =",
      expect: {
        resultIn: 1.2345,
        primary: '1.2345"',
      },
    });
  }
  if (unit === "decimal-ft") {
    for (const d of ["6.25", "0.5", "1.2345", "10.0625", "3.14159"]) {
      const n = Number(d);
      push({
        id: `free-dec-ft-${d}`,
        tokens: `${qtyTokens(d)} =`,
        expect: {
          resultIn: n * 12,
          primary: fmtPrimary(n * 12, false, unit),
          resultUnitless: false,
        },
      });
    }
  }
  if (unit === "mm") {
    for (const d of ["25.4", "12.7", "0.5", "100.25", "3.175"]) {
      const n = Number(d);
      push({
        id: `free-mm-${d}`,
        tokens: `${qtyTokens(d)} =`,
        expect: {
          resultIn: n / 25.4,
          primary: fmtPrimary(n / 25.4, false, unit),
        },
      });
    }
  }

  // ——— Fractions (IN / FT-IN only) ———
  if (unit === "in-frac" || unit === "ft-in-frac") {
    const fracs: { tok: string; inches: number }[] = [
      { tok: "1/2", inches: 0.5 },
      { tok: "1/4", inches: 0.25 },
      { tok: "3/4", inches: 0.75 },
      { tok: "1/8", inches: 0.125 },
      { tok: "1/16", inches: 1 / 16 },
      { tok: "3/16", inches: 3 / 16 },
      { tok: "5/16", inches: 5 / 16 },
      { tok: "7/8", inches: 0.875 },
      { tok: "1 1/2", inches: 1.5 }, // digit then frac key — use "1 1/2" as tokens "1 1/2"
      { tok: "81 1/2 IN", inches: 81.5 },
      { tok: "6 FT 3 IN 1/4", inches: 75.25 },
      { tok: "10 FT 6 IN", inches: 126 },
      { tok: "3 FT", inches: 36 },
      { tok: "12 IN", inches: 12 },
      { tok: "6 . 2 5 FT", inches: 75 },
    ];
    for (const f of fracs) {
      push({
        id: `frac-${f.tok.replace(/\s+/g, "_")}`,
        tokens: `${f.tok} =`,
        expect: {
          resultIn: f.inches,
          resultUnitless: false,
          primary: fmtPrimary(f.inches, false, unit),
        },
      });
    }

    // frac arithmetic
    push({
      id: "frac-add",
      tokens: "1/2 + 1/4 =",
      expect: { resultIn: 0.75, resultUnitless: false },
    });
    push({
      id: "frac-sub",
      tokens: "1 IN − 1/4 =",
      expect: { resultIn: 0.75, resultUnitless: false },
    });
    push({
      id: "ft-add",
      tokens: "6 FT + 3 FT =",
      expect: { resultIn: 108, resultUnitless: false, primary: fmtPrimary(108, false, unit) },
    });
    push({
      id: "ft-sub",
      tokens: "10 FT − 2 FT 6 IN =",
      expect: { resultIn: 90, resultUnitless: false },
    });
  }

  // ——— FT-IN Construction-Master tagging (critical) ———
  if (unit === "ft-in-frac") {
    const ftin: { id: string; tokens: string; resultIn: number; unitless: boolean; primary: string }[] = [
      {
        id: "ftin-div-count",
        tokens: "10 FT 6 IN ÷ 15 =",
        resultIn: 8.4,
        unitless: false,
        primary: fmtPrimary(8.4, false, unit),
      },
      {
        id: "ftin-div-length-in",
        tokens: "10 FT 6 IN ÷ 15 IN =",
        resultIn: 8.4,
        unitless: true,
        primary: "8.4",
      },
      {
        id: "ftin-div-length-ft",
        tokens: "6 FT ÷ 2 FT =",
        resultIn: 3,
        unitless: true,
        primary: "3",
      },
      {
        id: "ftin-mul-count",
        tokens: "6 FT × 2 =",
        resultIn: 144,
        unitless: false,
        primary: fmtPrimary(144, false, unit),
      },
      {
        id: "ftin-add-len",
        tokens: "6 FT + 3 FT =",
        resultIn: 108,
        unitless: false,
        primary: fmtPrimary(108, false, unit),
      },
      {
        id: "ftin-sub-len",
        tokens: "10 FT − 2 FT 6 IN =",
        resultIn: 90,
        unitless: false,
        primary: fmtPrimary(90, false, unit),
      },
      {
        id: "ftin-div-count-2",
        tokens: "12 FT ÷ 4 =",
        resultIn: 36,
        unitless: false,
        primary: fmtPrimary(36, false, unit),
      },
      {
        id: "ftin-div-len-2",
        tokens: "12 FT ÷ 4 FT =",
        resultIn: 3,
        unitless: true,
        primary: "3",
      },
      {
        id: "ftin-mul-3",
        tokens: "8 FT × 3 =",
        resultIn: 288,
        unitless: false,
        primary: fmtPrimary(288, false, unit),
      },
      {
        id: "ftin-div-in-count",
        tokens: "96 IN ÷ 8 =",
        resultIn: 12,
        unitless: false,
        primary: fmtPrimary(12, false, unit),
      },
      {
        id: "ftin-div-in-len",
        tokens: "96 IN ÷ 8 IN =",
        resultIn: 12,
        unitless: true,
        primary: "12",
      },
      {
        id: "ftin-mixed-div",
        tokens: "5 FT 3 IN ÷ 21 IN =",
        resultIn: 3,
        unitless: true,
        primary: "3",
      },
      {
        id: "ftin-mixed-div-count",
        tokens: "5 FT 3 IN ÷ 3 =",
        resultIn: 21,
        unitless: false,
        primary: fmtPrimary(21, false, unit),
      },
      {
        id: "ftin-1ft-div-1in",
        tokens: "1 FT ÷ 1 IN =",
        resultIn: 12,
        unitless: true,
        primary: "12",
      },
      {
        id: "ftin-frac-div-len",
        tokens: "3 IN 1/2 ÷ 1/2 =",
        // 3.5 ÷ 0.5 — wait, 1/2 as frac is a length chunk (entryIsLength)
        // onFrac commits chunk → length ÷ length → unitless 7
        resultIn: 7,
        unitless: true,
        primary: "7",
      },
    ];
    for (const c of ftin) {
      push({
        id: c.id,
        tokens: c.tokens,
        expect: {
          resultIn: c.resultIn,
          resultUnitless: c.unitless,
          primary: c.primary,
          error: null,
        },
      });
    }

    // CLR clears unitless
    push({
      id: "ftin-clr-unitless",
      tokens: "6 FT ÷ 2 FT =",
      after: ["clr", "clr"],
      expect: { resultIn: 0, resultUnitless: false },
    });
  }

  // ——— IN mode with FT/IN tags (length÷length still unitless) ———
  if (unit === "in-frac") {
    push({
      id: "in-div-ft-len",
      tokens: "6 FT ÷ 2 FT =",
      expect: { resultIn: 3, resultUnitless: true, primary: "3" },
    });
    push({
      id: "in-div-bare-count",
      tokens: "36 ÷ 2 =",
      expect: { resultIn: 18, resultUnitless: false, primary: fmtPrimary(18, false, unit) },
    });
    push({
      id: "in-mul-bare",
      tokens: "36 × 2 =",
      expect: { resultIn: 72, resultUnitless: false },
    });
    push({
      id: "in-div-tagged",
      tokens: "36 IN ÷ 12 IN =",
      expect: { resultIn: 3, resultUnitless: true, primary: "3" },
    });
  }

  // ——— Memory quick checks ———
  push({
    id: "mem-mplus-mr",
    tokens:
      unit === "mm"
        ? "25 M+ CLR CLR 25 + MR ="
        : unit === "decimal-ft"
          ? "1 M+ CLR CLR 1 + MR ="
          : "12 M+ CLR CLR 12 + MR =",
    expect: {
      resultIn: inchesFromQty(unit === "mm" ? 50 : unit === "decimal-ft" ? 2 : 24, unit),
      resultUnitless: false,
    },
  });

  // Pad to ~100 with generated systematic ops if short
  let pad = 0;
  while (cases.length < 100) {
    pad++;
    const a = (pad % 20) + 1;
    const b = (pad % 7) + 1;
    if (unit === "mm") {
      push({
        id: `pad-mm-${pad}`,
        tokens: `${qtyTokens(a * 10)} + ${qtyTokens(b * 5)} =`,
        expect: { resultIn: inchesFromQty(a * 10 + b * 5, "mm"), resultUnitless: false },
      });
    } else if (unit === "decimal-ft") {
      const af = a / 4;
      const bf = b / 4;
      push({
        id: `pad-ft-${pad}`,
        tokens: `${qtyTokens(af)} + ${qtyTokens(bf)} =`,
        expect: { resultIn: (af + bf) * 12, resultUnitless: false },
      });
    } else {
      push({
        id: `pad-in-${pad}`,
        tokens: `${qtyTokens(a)} + ${qtyTokens(b)} =`,
        expect: { resultIn: a + b, resultUnitless: false },
      });
    }
  }

  return cases.slice(0, Math.max(100, cases.length));
}

type CaseResult = {
  mode: UnitDisplay;
  id: string;
  tokens: string;
  pass: boolean;
  expect: Expect;
  actual: {
    resultIn: number;
    primary: string;
    resultUnitless: boolean;
    error: string | null;
    shownInches: number;
  };
  failures: string[];
};

function runCase(unit: UnitDisplay, c: Case): CaseResult {
  let s: CalcState = runTokens(c.tokens, undefined, 16, unit);
  for (const step of c.after ?? []) {
    if (step === "eq") s = reduceCalc(s, { t: "eq" }, 16, unit);
    else if (step === "conv") s = reduceCalc(s, { t: "conv" }, 16, unit);
    else if (step === "clr") s = reduceCalc(s, { t: "clr" }, 16, unit);
  }

  // Special: unit-switch-format cases check format under in-frac, not mode primary
  let primary: string;
  if (c.id === "unit-switch-format-in-frac") {
    primary = formatConv(s.resultIn, "in-frac", 16);
  } else {
    primary = primaryDisplay(s, 16, unit);
  }

  const actual = {
    resultIn: s.resultIn,
    primary,
    resultUnitless: s.resultUnitless,
    error: s.error,
    shownInches: shownInches(s, unit),
  };

  const failures: string[] = [];
  const e = c.expect;
  if (e.resultIn !== undefined && !approx(actual.resultIn, e.resultIn)) {
    failures.push(`resultIn expected ${e.resultIn} got ${actual.resultIn}`);
  }
  if (e.resultUnitless !== undefined && actual.resultUnitless !== e.resultUnitless) {
    failures.push(`resultUnitless expected ${e.resultUnitless} got ${actual.resultUnitless}`);
  }
  if (e.error !== undefined && actual.error !== e.error) {
    failures.push(`error expected ${JSON.stringify(e.error)} got ${JSON.stringify(actual.error)}`);
  }
  if (e.errorSet && !actual.error) {
    failures.push(`expected error to be set`);
  }
  if (e.primary !== undefined && actual.primary !== e.primary) {
    failures.push(`primary expected ${JSON.stringify(e.primary)} got ${JSON.stringify(actual.primary)}`);
  }
  if (e.shownInches !== undefined && !approx(actual.shownInches, e.shownInches)) {
    failures.push(`shownInches expected ${e.shownInches} got ${actual.shownInches}`);
  }

  return {
    mode: unit,
    id: c.id,
    tokens: c.tokens + (c.after?.length ? ` [after:${c.after.join(",")}]` : ""),
    pass: failures.length === 0,
    expect: e,
    actual,
    failures,
  };
}

function main() {
  mkdirSync(ARTIFACT_DIR, { recursive: true });

  const allResults: CaseResult[] = [];
  const summaryLines: string[] = [];
  summaryLines.push(`CutBoss calc-batch-100 — 2026-09-12`);
  summaryLines.push(`Engine: runTokens / reduceCalc / primaryDisplay / shownInches / resultUnitless`);
  summaryLines.push("");

  const perMode: Record<string, { pass: number; fail: number; total: number }> = {};

  for (const mode of MODES) {
    const cases = buildCasesForMode(mode);
    let pass = 0;
    let fail = 0;
    for (const c of cases) {
      const r = runCase(mode, c);
      allResults.push(r);
      if (r.pass) pass++;
      else fail++;
    }
    perMode[mode] = { pass, fail, total: cases.length };
    summaryLines.push(
      `${MODE_LABEL[mode].padEnd(8)} (${mode}): ${pass}/${cases.length} pass, ${fail} fail`,
    );
  }

  const failures = allResults.filter((r) => !r.pass);
  summaryLines.push("");
  summaryLines.push(`TOTAL: ${allResults.filter((r) => r.pass).length}/${allResults.length} pass`);
  summaryLines.push(`FAILURES: ${failures.length}`);

  const failLines: string[] = [];
  failLines.push(`# Failures — calc-batch-100 2026-09-12`);
  failLines.push(`Count: ${failures.length}`);
  failLines.push("");
  for (const f of failures) {
    failLines.push(`## [${MODE_LABEL[f.mode]}] ${f.id}`);
    failLines.push(`tokens: ${f.tokens}`);
    failLines.push(`expected: ${JSON.stringify(f.expect)}`);
    failLines.push(`actual: ${JSON.stringify(f.actual)}`);
    failLines.push(`diffs: ${f.failures.join("; ")}`);
    failLines.push("");
  }

  writeFileSync(join(ARTIFACT_DIR, "results.json"), JSON.stringify({ perMode, results: allResults }, null, 2));
  writeFileSync(join(ARTIFACT_DIR, "failures.txt"), failLines.join("\n"));
  writeFileSync(join(ARTIFACT_DIR, "summary.txt"), summaryLines.join("\n") + "\n");

  console.log(summaryLines.join("\n"));
  if (failures.length) {
    console.log("\n--- First 20 failures ---");
    for (const f of failures.slice(0, 20)) {
      console.log(`[${f.mode}] ${f.id}: ${f.failures.join("; ")}`);
      console.log(`  tokens: ${f.tokens}`);
      console.log(`  expect: ${JSON.stringify(f.expect)}`);
      console.log(`  actual: ${JSON.stringify(f.actual)}`);
    }
  }

  // exit 0 always — Dig decides ship-ready from counts; script is the harness
  process.exit(0);
}

main();
