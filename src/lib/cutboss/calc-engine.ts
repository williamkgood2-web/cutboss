import {
  CONV_CYCLE,
  formatConv,
  formatUnitless,
  type ConvMode,
} from "./format.ts";
import type { Precision, UnitDisplay } from "./types.ts";
import { quantityToInches } from "./units.ts";

export type Op = "+" | "−" | "×" | "÷";

export type CalcKey =
  | { t: "digit"; d: string }
  | { t: "dot" }
  | { t: "ft" }
  | { t: "in" }
  | { t: "slash" }
  | { t: "frac"; num: number; den: number }
  | { t: "op"; op: Op }
  | { t: "eq" }
  | { t: "back" }
  | { t: "clr" }
  | { t: "conv" }
  | { t: "mplus" }
  | { t: "mr" }
  | { t: "mc" }
  | { t: "recall"; inches: number; dim?: number };

export interface Chunk {
  inches: number;
  text: string;
}

/** One committed operand in a multi-op expression (PEMDAS eval on =). */
export interface ExprTerm {
  value: number;
  text: string;
  /** FT/IN/frac chunks committed — length for Construction-Master ÷ tagging. */
  isLength: boolean;
  /** length÷length ratio (unitless display). */
  unitless: boolean;
  /** What the value measures: 0 plain number, 1 length, 2 area, 3 volume. */
  dim?: number;
}

export interface TapeLine {
  id: string;
  expr: string;
  resultIn: number;
  /** length÷length (and similar) — display as plain ratio, not inches. */
  resultUnitless?: boolean;
  /** 0 plain number, 1 length, 2 area, 3 volume. Lines saved before this existed lack it. */
  resultDim?: number;
}

export interface CalcState {
  chunks: Chunk[];
  pending: string;
  slashNumer: string | null;
  /**
   * Completed operands for the running expression. Ops are deferred until =
   * so ×÷ can bind tighter than +− (PEMDAS). `accIn`/`op` mirror the last
   * committed term / pending operator for M+ and unit-chip helpers.
   */
  terms: ExprTerm[];
  /** Pending operators; length === terms.length while waiting for next entry. */
  ops: Op[];
  accIn: number | null;
  op: Op | null;
  resultIn: number;
  justEquals: boolean;
  /** Last operator applied by = — used for classic repeat-equals. */
  lastOp: Op | null;
  /** Last RHS applied by = — used for classic repeat-equals. */
  lastRhs: number | null;
  memoryIn: number;
  conv: ConvMode;
  tape: TapeLine[];
  lastExpr: string;
  error: string | null;
  /**
   * After = (or chained ÷): result is a unitless ratio/count, not a length.
   * Set when ÷ and RHS was a length (FT/IN chunks). Cleared on new length
   * entry, CLR, +/−/×, etc.
   */
  resultUnitless: boolean;
  /** What the result measures: 0 plain number, 1 length, 2 area, 3 volume. */
  resultDim: number;
  /** Dimension of the last right-hand side, for repeat-equals. */
  lastRhsDim: number | null;
  /**
   * Set right after a fraction key, so a second fraction key replaces the first
   * instead of adding to it (5, 3/8, 5/8 is 5-5/8, not 6).
   * "pending": the fraction joined typed digits; base is what was typed before it.
   * "chunk": the fraction stands alone as the last chunk.
   */
  frac: { kind: "pending"; base: string } | { kind: "chunk" } | null;
  /**
   * Leading unary − on a blank expression (no zero-seed left term).
   * Cleared when the first operand is committed or on CLR.
   */
  pendingNegate: boolean;
}

const TAPE_MAX = 30;

function usesImperialKeys(unit: UnitDisplay): boolean {
  return unit === "in-frac" || unit === "ft-in-frac";
}

export function initialCalcState(partial?: Partial<CalcState>): CalcState {
  return {
    chunks: [],
    pending: "",
    slashNumer: null,
    terms: [],
    ops: [],
    accIn: null,
    op: null,
    resultIn: 0,
    justEquals: false,
    lastOp: null,
    lastRhs: null,
    memoryIn: 0,
    conv: "in-frac",
    tape: [],
    lastExpr: "",
    error: null,
    resultUnitless: false,
    resultDim: 1,
    lastRhsDim: null,
    frac: null,
    pendingNegate: false,
    ...partial,
  };
}

/** Dimension of a term: 0 plain number, 1 length, 2 area, 3 volume. */
function termDim(t: ExprTerm): number {
  if (typeof t.dim === "number") return t.dim;
  return t.unitless ? 0 : t.isLength ? 1 : 0;
}

/** Dimension of a result. Works for the live state and for saved tape lines. */
export function resultDimOf(r: { resultDim?: number; resultUnitless?: boolean }): number {
  if (typeof r.resultDim === "number") return r.resultDim;
  return r.resultUnitless ? 0 : 1;
}

/** in × in = sq in, sq in ÷ in = in, in ÷ in = plain number. + and − keep the unit. */
function combineDim(op: Op, a: number, b: number): number {
  if (op === "×") return a + b;
  if (op === "÷") return a - b;
  return a || b;
}

/** Format a value by what it measures. Values are stored in inches, sq in and cu in. */
export function formatDimValue(
  value: number,
  dim: number,
  precision: Precision,
  unit: UnitDisplay,
): string {
  if (dim === 1) return formatConv(value, unit, precision);
  if (dim !== 2 && dim !== 3) return formatUnitless(value);
  const neg = value < 0 ? "−" : "";
  const x = Math.abs(value);
  if (unit === "mm") {
    const mm = x * Math.pow(25.4, dim);
    if (dim === 2) {
      return mm >= 1e5
        ? `${neg}${formatUnitless(mm / 1e6, 4)} m²`
        : `${neg}${formatUnitless(mm, 1)} mm²`;
    }
    // Switch to m³ at 0.1 m³. (The 2026-12-03 patch switched at 0.001 m³, where
    // four decimals of m³ rounded a 1234 cm³ result to 0.0012 m³.)
    return mm >= 1e8
      ? `${neg}${formatUnitless(mm / 1e9, 4)} m³`
      : `${neg}${formatUnitless(mm / 1e3, 2)} cm³`;
  }
  const feet = unit === "ft-in-frac" || unit === "decimal-ft";
  const shown = feet ? x / Math.pow(12, dim) : x;
  const label = dim === 2 ? (feet ? "sq ft" : "sq in") : feet ? "cu ft" : "cu in";
  return `${neg}${formatUnitless(shown, 3)} ${label}`;
}

/** True when a length does not land on the chosen fraction, so the readout is rounded. */
export function isRounded(inches: number, precision: Precision): boolean {
  const steps = inches * precision;
  return Math.abs(steps - Math.round(steps)) > 1e-6;
}

function tapeId(): string {
  return `t-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function pendingScalar(s: CalcState): number | null {
  if (s.slashNumer !== null) {
    const den = Number(s.pending);
    if (!den) return null;
    const n = Number(s.slashNumer) / den;
    return Number.isFinite(n) ? n : null;
  }
  if (s.pending === "" || s.pending === ".") return null;
  const n = Number(s.pending);
  return Number.isFinite(n) ? n : null;
}

function committedIn(s: CalcState): number {
  return s.chunks.reduce((a, c) => a + c.inches, 0);
}

function pendingToInches(s: CalcState, unit: UnitDisplay): number {
  const n = pendingScalar(s);
  if (n === null) return 0;
  if (s.slashNumer !== null) return n;
  return quantityToInches(n, unit);
}

/** Inches → keypad quantity in the selected input unit (inverse of quantityToInches). */
function inchesToQuantity(inches: number, unit: UnitDisplay): number {
  if (unit === "mm") return inches * 25.4;
  if (unit === "decimal-ft") return inches / 12;
  return inches;
}

/** Live length in inches. Bare pending digits use the selected input unit. */
export function liveInches(s: CalcState, unit: UnitDisplay = "in-frac"): number {
  return committedIn(s) + pendingToInches(s, unit);
}

/** Operand used by × and ÷: unitless pending is a plain scalar, not a length. */
function mulDivScalar(s: CalcState, unit: UnitDisplay): number {
  if (s.chunks.length === 0) return pendingScalar(s) ?? 0;
  return liveInches(s, unit);
}

/**
 * Construction-Master FT-IN tagging: RHS/entry is a *length* only when FT/IN
 * (or fraction chunks) were committed. Bare pending digits after ×÷ = scalar.
 */
function entryIsLength(s: CalcState): boolean {
  return s.chunks.length > 0;
}

/** Format RHS in ×÷ expressions: scalar stays bare; length uses unit format. */
function formatMulDivRhs(
  value: number,
  asLength: boolean,
  precision: Precision,
  unit: UnitDisplay,
): string {
  if (!asLength) return formatUnitless(value);
  return formatConv(value, unit, precision);
}

export function hasEntry(s: CalcState): boolean {
  return (
    s.chunks.length > 0 ||
    s.pending !== "" ||
    s.slashNumer !== null
  );
}

export function entryText(s: CalcState): string {
  const parts = s.chunks.map((c) => c.text);
  if (s.slashNumer !== null) {
    parts.push(`${s.slashNumer}/${s.pending}`);
  } else if (s.pending !== "") {
    parts.push(s.pending);
  }
  return parts.join(" ");
}


/** Phone-calc primary line: running expression while building; result after =.
 *  Readout follows display mode. Frac modes never show a raw decimal pending.
 *  FT-IN / ×÷: untagged digits stay a count — never auto-promote 15 → 1' 3". */
export function primaryDisplay(
  s: CalcState,
  precision: Precision = 16,
  displayUnit: UnitDisplay = "in-frac",
  inputUnit: UnitDisplay = displayUnit,
): string {
  // After equals — result alone in the big display (no expression replay).
  if (s.justEquals && !hasEntry(s) && s.ops.length === 0) {
    return formatDimValue(s.resultIn, resultDimOf(s), precision, displayUnit);
  }

  // Multi-op expression — show as typed (terms + ops + pending entry).
  if (s.terms.length > 0) {
    const parts: string[] = [];
    for (let i = 0; i < s.terms.length; i++) {
      parts.push(s.terms[i]!.text);
      if (i < s.ops.length) parts.push(s.ops[i]!);
    }
    if (hasEntry(s)) {
      // Pending unary − after an op: paint signed RHS (display unit).
      if (s.pendingNegate) {
        const precedingOp =
          s.ops.length === s.terms.length && s.ops.length > 0
            ? s.ops[s.ops.length - 1]!
            : null;
        if (
          isMulDiv(precedingOp) &&
          s.chunks.length === 0 &&
          s.slashNumer === null
        ) {
          const n = pendingScalar(s) ?? 0;
          parts.push(formatUnitless(-n));
        } else {
          parts.push(
            formatConv(-liveInches(s, inputUnit), displayUnit, precision),
          );
        }
      } else {
        parts.push(formatOperand(s, precision, displayUnit, inputUnit));
      }
    } else if (s.pendingNegate) {
      parts.push("−");
    }
    return parts.join(" ");
  }

  // Leading unary − on blank / while first operand is typed (no 0-seed).
  if (s.pendingNegate) {
    if (hasEntry(s)) return `− ${formatOperand(s, precision, displayUnit, inputUnit)}`;
    return "−";
  }

  // Typing first operand
  if (hasEntry(s)) return formatOperand(s, precision, displayUnit, inputUnit);

  return formatDimValue(s.resultIn, resultDimOf(s), precision, displayUnit);
}

export function isFracMode(unit: UnitDisplay): boolean {
  return unit === "in-frac" || unit === "ft-in-frac";
}

/** Frac chips: format live inches (snap-to-nearest on readout). Decimal chips: keep raw typing.
 *  After ×÷, untagged digits are a count. FT-IN hanging digits stay raw until FT/IN. */
function formatOperand(
  s: CalcState,
  precision: Precision,
  displayUnit: UnitDisplay,
  inputUnit: UnitDisplay,
): string {
  if (
    isMulDiv(s.op) &&
    s.chunks.length === 0 &&
    s.slashNumer === null
  ) {
    return entryText(s);
  }
  if (displayUnit === "ft-in-frac") {
    return formatFtInOperand(s, precision);
  }
  if (displayUnit === "in-frac" && usesImperialKeys(inputUnit)) {
    return formatInOperand(s, precision);
  }
  if (isFracMode(displayUnit)) {
    return formatConv(liveInches(s, inputUnit), displayUnit, precision);
  }
  if (hasEntry(s) && s.chunks.length === 0) return entryText(s);
  return formatConv(liveInches(s, inputUnit), displayUnit, precision);
}

/**
 * IN building: what is committed shows as inches, and what is still being
 * typed shows as typed, the same way the FT-IN readout works.
 *
 * It used to show the running total, which counted a half-typed fraction as
 * whole inches: 3 FT 3 IN 3 / 1 6 read 39", 42", 39", 42", then 39-3/16".
 * The digits after a committed part may turn out to be inches (IN) or the top
 * of a fraction (/), so they are not added until the key that settles it.
 */
function formatInOperand(s: CalcState, precision: Precision): string {
  const typing =
    s.slashNumer !== null
      ? `${s.slashNumer}/${s.pending}`
      : s.pending;
  // A whole number joined to a fraction key is held as a decimal ("6.6875"): never paint that raw.
  const mixed = s.slashNumer === null && s.pending.includes(".");
  if (s.chunks.length === 0) {
    // The first bare digits are inches on this tab; a fraction in progress stays as typed.
    if (s.slashNumer !== null) return typing;
    return formatConv(pendingToInches(s, "in-frac"), "in-frac", precision);
  }
  if (typing === "" || mixed) {
    return formatConv(committedIn(s) + (mixed ? (pendingScalar(s) ?? 0) : 0), "in-frac", precision);
  }
  return `${formatConv(committedIn(s), "in-frac", precision)} ${typing}`;
}

/** FT-IN building: length only after FT/IN (or a committed fraction). Hanging digits stay raw.
 *  onFrac may stash mixed whole+fraction as a decimal pending (e.g. 6+11/16 → "6.6875");
 *  never paint that raw decimal — route through formatConv / formatFtInFrac. */
function formatFtInOperand(s: CalcState, precision: Precision): string {
  if (s.chunks.length === 0) {
    // Bare hanging digits stay raw until FT/IN; decimal pending is a mixed fraction.
    if (s.slashNumer === null && s.pending.includes(".")) {
      return formatConv(pendingScalar(s) ?? 0, "ft-in-frac", precision);
    }
    return entryText(s);
  }
  const tagged = formatConv(committedIn(s), "ft-in-frac", precision);
  if (s.slashNumer !== null) {
    const frac = s.pending === "" ? `${s.slashNumer}/` : `${s.slashNumer}/${s.pending}`;
    return `${tagged} ${frac}`;
  }
  if (s.pending === "") return tagged;
  // Mixed whole+fraction from onFrac (pending "6.6875") after feet → 5'-6¹¹⁄₁₆, not 5' 6.6875.
  if (s.pending.includes(".")) {
    return formatConv(
      committedIn(s) + (pendingScalar(s) ?? 0),
      "ft-in-frac",
      precision,
    );
  }
  const feet = committedIn(s) / 12;
  if (Number.isInteger(feet) && committedIn(s) !== 0) {
    const sign = feet < 0 ? "−" : "";
    return `${sign}${Math.abs(feet)}' ${s.pending}`;
  }
  return `${tagged} ${s.pending}`;
}

/**
 * Session unit-chip change. Length entries re-paint via formatConv in the new unit.
 * Bare pending after ×÷ is a unitless count — keep plain digits (never 15 → 1' 3").
 */
export function applyUnitDisplayChange(
  s: CalcState,
  prevUnit: UnitDisplay,
  nextUnit: UnitDisplay,
  precision: Precision,
): CalcState {
  if (prevUnit === nextUnit) return s;
  if (!hasEntry(s)) return { ...s, conv: nextUnit };
  // Construction-Master FT-IN tagging: bare ×÷ RHS is scalar until FT/IN pressed.
  if (
    isMulDiv(s.op) &&
    s.chunks.length === 0 &&
    s.slashNumer === null
  ) {
    return { ...s, conv: nextUnit, frac: null };
  }
  const inches = shownInches(s, prevUnit);
  return {
    ...s,
    frac: null,
    chunks: [{ inches, text: formatConv(inches, nextUnit, precision) }],
    pending: "",
    slashNumer: null,
    conv: nextUnit,
  };
}

function displayInches(s: CalcState, unit: UnitDisplay): number {
  if (hasEntry(s)) return liveInches(s, unit);
  if (s.accIn !== null && s.op) return s.accIn;
  return s.resultIn;
}

export function shownInches(s: CalcState, unit: UnitDisplay = "in-frac"): number {
  return displayInches(s, unit);
}

function pushTape(
  s: CalcState,
  expr: string,
  resultIn: number,
  dim = 1,
): CalcState {
  const line: TapeLine = {
    id: tapeId(),
    expr,
    resultIn,
    resultUnitless: dim === 0,
    resultDim: dim,
  };
  return { ...s, tape: [line, ...s.tape].slice(0, TAPE_MAX) };
}

function beginIfEquals(s: CalcState): CalcState {
  if (!s.justEquals) return { ...s, error: null };
  return {
    ...s,
    chunks: [],
    pending: "",
    slashNumer: null,
    terms: [],
    ops: [],
    accIn: null,
    op: null,
    justEquals: false,
    lastOp: null,
    lastRhs: null,
    lastExpr: "",
    error: null,
    resultUnitless: false,
    resultDim: 1,
    frac: null,
    pendingNegate: false,
  };
}

function commitChunk(s: CalcState, inches: number, text: string): CalcState {
  return {
    ...s,
    chunks: [...s.chunks, { inches, text }],
    pending: "",
    slashNumer: null,
    error: null,
  };
}

function applyOp(a: number, op: Op, b: number): number | { error: string } {
  if (op === "+") return a + b;
  if (op === "−") return a - b;
  if (op === "×") return a * b;
  if (b === 0) return { error: "Can't divide by zero. Press CLR to start over." };
  return a / b;
}

function isMulDiv(op: Op | null | undefined): boolean {
  return op === "×" || op === "÷";
}

/** ×÷ bind tighter than +−; same precedence left-associative. Units follow the math. */
function evaluateExpr(
  terms: ExprTerm[],
  ops: Op[],
): { value: number; dim: number } | { error: string } {
  if (terms.length === 0) return { value: 0, dim: 1 };
  if (ops.length !== terms.length - 1) {
    return { error: "Incomplete expression." };
  }
  const vals = terms.map((t) => ({ value: t.value, dim: termDim(t) }));
  const opList = [...ops];

  // Pass 1: × and ÷
  let i = 0;
  while (i < opList.length) {
    const op = opList[i]!;
    if (op === "×" || op === "÷") {
      const a = vals[i]!;
      const b = vals[i + 1]!;
      const out = applyOp(a.value, op, b.value);
      if (typeof out === "object") return out;
      vals.splice(i, 2, { value: out, dim: combineDim(op, a.dim, b.dim) });
      opList.splice(i, 1);
    } else {
      i++;
    }
  }

  // Pass 2: + and −
  i = 0;
  while (i < opList.length) {
    const op = opList[i]!;
    const a = vals[i]!;
    const b = vals[i + 1]!;
    const out = applyOp(a.value, op, b.value);
    if (typeof out === "object") return out;
    vals.splice(i, 2, { value: out, dim: combineDim(op, a.dim, b.dim) });
    opList.splice(i, 1);
  }

  const last = vals[0]!;
  return { value: last.value, dim: last.dim };
}

function formatExpr(terms: ExprTerm[], ops: Op[]): string {
  const parts: string[] = [];
  for (let i = 0; i < terms.length; i++) {
    parts.push(terms[i]!.text);
    if (i < ops.length) parts.push(ops[i]!);
  }
  return parts.join(" ");
}

/** Commit live entry as the next expression term (shape follows preceding op). */
function entryToTerm(
  s: CalcState,
  precedingOp: Op | null,
  precision: Precision,
  unit: UnitDisplay,
): ExprTerm {
  const asMulDiv = isMulDiv(precedingOp);
  const isLength = entryIsLength(s);
  let value = asMulDiv ? mulDivScalar(s, unit) : liveInches(s, unit);
  // Unary − (leading blank or after a pending binary op): negate the operand.
  if (s.pendingNegate) value = -value;
  // Bare ×÷ RHS stays plain digits (Construction-Master FT-IN tagging).
  // Length / +− operands use unit format (matches pre-PEMDAS left face).
  // Pending negate on a scalar must use formatUnitless so the sign is visible.
  const text =
    asMulDiv && !isLength
      ? s.pendingNegate
        ? formatUnitless(value)
        : entryText(s) || formatUnitless(value)
      : formatConv(value, unit, precision);
  return {
    value,
    text,
    isLength: asMulDiv ? isLength : true,
    unitless: false,
    dim: !asMulDiv || isLength ? 1 : 0,
  };
}

function syncAccOp(terms: ExprTerm[], ops: Op[]): Pick<CalcState, "accIn" | "op"> {
  return {
    accIn: terms.length ? terms[terms.length - 1]!.value : null,
    op: ops.length ? ops[ops.length - 1]! : null,
  };
}

function flushSlashAsInches(s: CalcState): CalcState {
  if (s.slashNumer === null) return s;
  const p = pendingScalar(s);
  if (p === null) {
    return { ...s, pending: s.slashNumer, slashNumer: null };
  }
  return commitChunk(s, p, `${s.slashNumer}/${s.pending}`);
}

function formatOpLeft(inches: number, precision: Precision, unit: UnitDisplay): string {
  return formatConv(inches, unit, precision);
}

export function reduceCalc(
  state: CalcState,
  key: CalcKey,
  precision: Precision = 16,
  unit: UnitDisplay = "in-frac",
): CalcState {
  // Right after a fraction joined typed digits (5 then 3/8), more digits or a
  // decimal point make no sense, and BACK removes only the fraction.
  const frac = state.frac;
  if (frac && frac.kind === "pending") {
    if (key.t === "digit" || key.t === "dot") return state;
    if (key.t === "back") {
      return { ...state, pending: frac.base, frac: null, error: null, justEquals: false };
    }
  }
  const next = reduceKey(state, key, precision, unit);
  // Any key other than another fraction ends fraction-replace mode.
  // CONV and M+ only look at the entry, so they leave it alone.
  if (next.frac && key.t !== "frac" && key.t !== "conv" && key.t !== "mplus") {
    return { ...next, frac: null };
  }
  return next;
}

function reduceKey(
  state: CalcState,
  key: CalcKey,
  precision: Precision,
  unit: UnitDisplay,
): CalcState {
  switch (key.t) {
    case "digit":
      return onDigit(state, key.d);
    case "dot":
      return onDot(state);
    case "ft":
      return onUnit(state, "FT", 12, unit);
    case "in":
      return onUnit(state, "IN", 1, unit);
    case "slash":
      return onSlash(state, unit);
    case "frac":
      return onFrac(state, key.num, key.den, unit);
    case "op":
      return onOperator(state, key.op, precision, unit);
    case "eq":
      return onEquals(state, precision, unit);
    case "back":
      return onBack(state);
    case "clr":
      return onClr(state);
    case "conv":
      return onConv(state);
    case "mplus":
      return onMPlus(state, unit);
    case "mr":
      return onMR(state, precision, unit);
    case "mc":
      return { ...state, memoryIn: 0, error: null };
    case "recall":
      return onRecall(state, key.inches, precision, unit, key.dim ?? 1);
  }
}

function onDigit(s: CalcState, d: string): CalcState {
  s = beginIfEquals(s);
  if (s.slashNumer !== null) {
    if (s.pending.length >= 3) return s;
    const pending = s.pending === "0" ? d : s.pending + d;
    return { ...s, pending, error: null };
  }
  if (s.pending.replace(".", "").length >= 8) return s;
  if (s.pending === "0" && d !== "0") return { ...s, pending: d, error: null };
  if (s.pending === "0" && d === "0") return s;
  return { ...s, pending: s.pending + d, error: null };
}

function onDot(s: CalcState): CalcState {
  s = beginIfEquals(s);
  if (s.slashNumer !== null) return s;
  if (s.pending.includes(".")) return s;
  return { ...s, pending: s.pending === "" ? "0." : s.pending + ".", error: null };
}

function onUnit(s: CalcState, label: "FT" | "IN", factor: number, unit: UnitDisplay): CalcState {
  if (!usesImperialKeys(unit)) return s;
  s = beginIfEquals(s);
  const n = pendingScalar(s);
  if (n === null) return s;
  const text = `${trimNum(n)} ${label}`;
  return commitChunk(s, n * factor, text);
}

function trimNum(n: number): string {
  if (Number.isInteger(n)) return String(n);
  return String(Number(n.toFixed(6)));
}

function onSlash(s: CalcState, unit: UnitDisplay): CalcState {
  if (!usesImperialKeys(unit)) return s;
  s = beginIfEquals(s);
  if (s.slashNumer !== null) return s;
  if (s.pending === "" || s.pending === ".") return s;
  return { ...s, slashNumer: s.pending, pending: "", error: null };
}

function onFrac(s: CalcState, num: number, den: number, unit: UnitDisplay): CalcState {
  if (!usesImperialKeys(unit)) return s;
  s = beginIfEquals(s);
  const f = num / den;
  const label = `${num}/${den}`;
  // A second fraction key replaces the first instead of adding to it.
  if (s.frac && s.frac.kind === "pending") {
    return { ...s, pending: trimNum(Number(s.frac.base || 0) + f), error: null };
  }
  if (s.frac && s.frac.kind === "chunk" && s.chunks.length > 0) {
    return {
      ...s,
      chunks: [...s.chunks.slice(0, -1), { inches: f, text: label }],
      error: null,
    };
  }
  if (s.slashNumer !== null) {
    s = { ...s, slashNumer: null, pending: "" };
  }
  const p = pendingScalar(s);
  if (p !== null && s.slashNumer === null && s.pending !== "") {
    const mixed = p + f;
    return {
      ...s,
      pending: trimNum(mixed),
      frac: { kind: "pending", base: s.pending },
      error: null,
    };
  }
  return { ...commitChunk(s, f, label), frac: { kind: "chunk" } };
}

function onOperator(s: CalcState, op: Op, precision: Precision, unit: UnitDisplay): CalcState {
  s = { ...s, error: null };
  // +/−/× start a length-oriented chain — drop unitless-ratio display kind.
  // ÷ may preserve prior unitless left until a new length entry lands.
  const clearUnitlessForOp = op !== "÷";

  if (s.justEquals) {
    // Continue from the result with its real unit: a 50 sq in result stays an area.
    const dim = resultDimOf(s);
    const unitless = dim === 0;
    const term: ExprTerm = {
      value: s.resultIn,
      text: formatDimValue(s.resultIn, dim, precision, unit),
      isLength: dim === 1,
      unitless,
      dim,
    };
    const terms = [term];
    const ops: Op[] = [op];
    return {
      ...s,
      terms,
      ops,
      ...syncAccOp(terms, ops),
      chunks: [],
      pending: "",
      slashNumer: null,
      justEquals: false,
      lastOp: null,
      lastRhs: null,
      lastExpr: term.text,
      resultUnitless: unitless,
      pendingNegate: false,
    };
  }

  // Waiting for next operand after a binary op (5 + … / 5 − …).
  // − starts (or toggles) a negative RHS; + cancels pending negate; other ops
  // replace the pending binary operator (5 + → 5 ×). Never treat a second −
  // as replacing the first — that broke −5 − −5 and 5 − −3.
  if (!hasEntry(s) && s.terms.length > 0 && s.ops.length === s.terms.length) {
    if (op === "−") {
      return {
        ...s,
        pendingNegate: !s.pendingNegate,
        resultUnitless: clearUnitlessForOp ? false : s.resultUnitless,
      };
    }
    if (op === "+" && s.pendingNegate) {
      return {
        ...s,
        pendingNegate: false,
        resultUnitless: clearUnitlessForOp ? false : s.resultUnitless,
      };
    }
    const ops = [...s.ops.slice(0, -1), op];
    return {
      ...s,
      ops,
      ...syncAccOp(s.terms, ops),
      pendingNegate: false,
      resultUnitless: clearUnitlessForOp ? false : s.resultUnitless,
    };
  }

  s = flushSlashAsInches(s);

  // Blank expression: unary − (no zero-seed). Unary + no-op. ×÷ ignored.
  if (!hasEntry(s) && s.terms.length === 0) {
    if (op === "−") {
      return { ...s, pendingNegate: !s.pendingNegate, resultUnitless: false };
    }
    if (op === "+") {
      // Unary plus: cancel pending negate if any; otherwise no-op.
      return s.pendingNegate ? { ...s, pendingNegate: false } : s;
    }
    // × / ÷ on completely blank — do not invent a 0 left term.
    return s;
  }

  if (!hasEntry(s)) {
    // No entry to commit and not in replace-op state — ignore.
    return s;
  }

  // Commit current entry; defer eval until = (PEMDAS). Preceding op shapes ×÷ RHS.
  const precedingOp =
    s.ops.length === s.terms.length && s.ops.length > 0
      ? s.ops[s.ops.length - 1]!
      : null;
  const term = entryToTerm(s, precedingOp, precision, unit);
  const terms = [...s.terms, term];
  const ops = [...s.ops, op];
  return {
    ...s,
    terms,
    ops,
    ...syncAccOp(terms, ops),
    resultIn: term.value,
    chunks: [],
    pending: "",
    slashNumer: null,
    lastExpr: formatExpr(terms, ops.slice(0, -1)),
    resultUnitless: false,
    pendingNegate: false,
  };
}

function onEquals(s: CalcState, precision: Precision, unit: UnitDisplay): CalcState {
  s = { ...s, error: null };
  s = flushSlashAsInches(s);

  // Classic repeat-equals: keep applying lastOp + lastRhs to the running result.
  if (s.justEquals && s.lastOp !== null && s.lastRhs !== null) {
    const out = applyOp(s.resultIn, s.lastOp, s.lastRhs);
    if (typeof out === "object") return { ...s, error: out.error };
    const rhsDim = s.lastRhsDim ?? (isMulDiv(s.lastOp) ? 0 : 1);
    const dim = combineDim(s.lastOp, resultDimOf(s), rhsDim);
    const leftFmt = formatDimValue(s.resultIn, resultDimOf(s), precision, unit);
    const rhsFmt = formatDimValue(s.lastRhs, rhsDim, precision, unit);
    const expr = `${leftFmt} ${s.lastOp} ${rhsFmt}`;
    const outFmt = formatDimValue(out, dim, precision, unit);
    return pushTape(
      {
        ...s,
        resultIn: out,
        terms: [],
        ops: [],
        accIn: null,
        op: null,
        chunks: [],
        pending: "",
        slashNumer: null,
        justEquals: true,
        lastExpr: expr,
        resultUnitless: dim === 0,
        resultDim: dim,
        pendingNegate: false,
      },
      `${expr}  =  ${outFmt}`,
      out,
      dim,
    );
  }

  // Expression with pending operator(s) — commit RHS if any, then PEMDAS eval.
  if (s.ops.length > 0 && s.terms.length === s.ops.length) {
    let terms = s.terms;
    let lastRhs: number;
    let rhsDim = 0;
    const lastOp = s.ops[s.ops.length - 1]!;
    const hadEntry = hasEntry(s);

    if (hadEntry) {
      const precedingOp = lastOp;
      const term = entryToTerm(s, precedingOp, precision, unit);
      terms = [...terms, term];
      lastRhs = term.value;
      rhsDim = termDim(term);
    } else {
      // Pending-unary: reuse last term as RHS (7 + = → 14; 5 × = → 25 in display unit).
      const left = terms[terms.length - 1]!;
      const right = isMulDiv(lastOp)
        ? inchesToQuantity(left.value, unit)
        : left.value;
      const rhsLength = false;
      const rhsText = isMulDiv(lastOp)
        ? formatMulDivRhs(right, rhsLength, precision, unit)
        : formatOpLeft(right, precision, unit);
      terms = [
        ...terms,
        {
          value: right,
          text: rhsText,
          isLength: false,
          unitless: false,
        },
      ];
      lastRhs = right;
    }

    const evaluated = evaluateExpr(terms, s.ops);
    if ("error" in evaluated) return { ...s, error: evaluated.error };

    const { value: out, dim } = evaluated;
    const expr = formatExpr(terms, s.ops);
    const outFmt = formatDimValue(out, dim, precision, unit);
    return pushTape(
      {
        ...s,
        resultIn: out,
        terms: [],
        ops: [],
        accIn: null,
        op: null,
        chunks: [],
        pending: "",
        slashNumer: null,
        justEquals: true,
        lastOp,
        lastRhs,
        lastRhsDim: rhsDim,
        lastExpr: expr,
        resultUnitless: dim === 0,
        resultDim: dim,
        pendingNegate: false,
      },
      `${expr}  =  ${outFmt}`,
      out,
      dim,
    );
  }

  // Lone entry / result — no operators.
  let value = hasEntry(s) ? liveInches(s, unit) : s.resultIn;
  if (s.pendingNegate && hasEntry(s)) value = -value;
  const expr = hasEntry(s)
    ? (
        s.pendingNegate
          ? formatOpLeft(value, precision, unit)
          : entryText(s) || formatOpLeft(value, precision, unit)
      )
    : formatOpLeft(value, precision, unit);
  return pushTape(
    {
      ...s,
      resultIn: value,
      terms: [],
      ops: [],
      accIn: null,
      op: null,
      chunks: [],
      pending: "",
      slashNumer: null,
      justEquals: true,
      lastOp: null,
      lastRhs: null,
      lastExpr: expr,
      resultUnitless: false,
      resultDim: 1,
      pendingNegate: false,
    },
    expr,
    value,
    1,
  );
}

function onBack(s: CalcState): CalcState {
  s = { ...s, error: null, justEquals: false };
  if (s.slashNumer !== null) {
    if (s.pending.length > 0) return { ...s, pending: s.pending.slice(0, -1) };
    return { ...s, pending: s.slashNumer, slashNumer: null };
  }
  if (s.pending.length > 0) return { ...s, pending: s.pending.slice(0, -1) };
  if (s.chunks.length > 0) return { ...s, chunks: s.chunks.slice(0, -1) };
  return s;
}

function onClr(s: CalcState): CalcState {
  // After an error nothing on screen can be trusted, so CLR starts over.
  // (Before: 5 ÷ 0 =, CLR, 3 = still divided by the stale 5.)
  if (s.error) {
    return {
      ...s,
      chunks: [],
      pending: "",
      slashNumer: null,
      terms: [],
      ops: [],
      accIn: null,
      op: null,
      resultIn: 0,
      justEquals: false,
      lastOp: null,
      lastRhs: null,
      lastRhsDim: null,
      lastExpr: "",
      error: null,
      resultUnitless: false,
      resultDim: 1,
      frac: null,
      pendingNegate: false,
    };
  }
  if (hasEntry(s) || s.pendingNegate) {
    return {
      ...s,
      chunks: [],
      pending: "",
      slashNumer: null,
      error: null,
      justEquals: false,
      pendingNegate: false,
    };
  }
  if (s.ops.length > 0 || s.terms.length > 0 || s.op || s.accIn !== null) {
    return {
      ...s,
      terms: [],
      ops: [],
      op: null,
      accIn: null,
      lastOp: null,
      lastRhs: null,
      lastExpr: "",
      error: null,
      resultUnitless: false,
      pendingNegate: false,
    };
  }
  return {
    ...s,
    resultIn: 0,
    terms: [],
    ops: [],
    lastOp: null,
    lastRhs: null,
    lastExpr: "",
    justEquals: false,
    error: null,
    resultUnitless: false,
    resultDim: 1,
    pendingNegate: false,
  };
}

function onConv(s: CalcState): CalcState {
  const i = CONV_CYCLE.indexOf(s.conv);
  const next = CONV_CYCLE[(i + 1) % CONV_CYCLE.length]!;
  return { ...s, conv: next, error: null };
}

function onMPlus(s: CalcState, unit: UnitDisplay): CalcState {
  const value = shownInches(s, unit);
  return { ...s, memoryIn: s.memoryIn + value, error: null };
}

function onMR(s: CalcState, precision: Precision = 16, unit: UnitDisplay = "in-frac"): CalcState {
  return onRecall(s, s.memoryIn, precision, unit);
}

function onRecall(
  s: CalcState,
  inches: number,
  precision: Precision,
  unit: UnitDisplay = "in-frac",
  dim = 1,
): CalcState {
  // Preserve leading unary −: MR after blank − loads a negated length entry.
  const signed = s.pendingNegate ? -inches : inches;
  // An area, volume or plain number comes back as a plain number, never as a length.
  if (dim !== 1) {
    return {
      ...s,
      chunks: [],
      pending: trimNum(Number(signed.toFixed(4))),
      slashNumer: null,
      justEquals: false,
      lastExpr: "",
      error: null,
      resultUnitless: false,
      resultDim: 1,
      frac: null,
      pendingNegate: false,
    };
  }
  const text = formatConv(signed, unit, precision);
  return {
    ...s,
    chunks: [{ inches: signed, text }],
    pending: "",
    slashNumer: null,
    justEquals: false,
    lastExpr: "",
    error: null,
    resultUnitless: false,
    pendingNegate: false,
  };
}

/** Parse a test-friendly token like "6", "FT", "1/4", "+", "=". */
export function parseToken(token: string): CalcKey {
  if (/^\d$/.test(token)) return { t: "digit", d: token };
  if (token === ".") return { t: "dot" };
  if (token === "FT") return { t: "ft" };
  if (token === "IN") return { t: "in" };
  if (token === "/") return { t: "slash" };
  if (token === "BACK") return { t: "back" };
  if (token === "CLR") return { t: "clr" };
  if (token === "CONV") return { t: "conv" };
  if (token === "M+") return { t: "mplus" };
  if (token === "MR") return { t: "mr" };
  if (token === "MC") return { t: "mc" };
  if (token === "=") return { t: "eq" };
  if (token === "+" || token === "−" || token === "×" || token === "÷") {
    return { t: "op", op: token };
  }
  if (token === "-") return { t: "op", op: "−" };
  if (token === "*") return { t: "op", op: "×" };
  const frac = /^(\d+)\/(\d+)$/.exec(token);
  if (frac) return { t: "frac", num: Number(frac[1]), den: Number(frac[2]) };
  throw new Error(`Unknown token: ${token}`);
}

export function runTokens(
  tokens: string,
  init?: Partial<CalcState>,
  precision: Precision = 16,
  unit: UnitDisplay = "in-frac",
): CalcState {
  let s = initialCalcState({ conv: unit, ...init });
  for (const raw of tokens.trim().split(/\s+/).filter(Boolean)) {
    if (/^\d{2,}$/.test(raw)) {
      for (const d of raw) s = reduceCalc(s, { t: "digit", d }, precision, unit);
      continue;
    }
    s = reduceCalc(s, parseToken(raw), precision, unit);
  }
  return s;
}
