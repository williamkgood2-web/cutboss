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
  | { t: "recall"; inches: number };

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
}

export interface TapeLine {
  id: string;
  expr: string;
  resultIn: number;
  /** length÷length (and similar) — display as plain ratio, not inches. */
  resultUnitless?: boolean;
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
    ...partial,
  };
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

function formatResultValue(
  value: number,
  unitless: boolean,
  precision: Precision,
  unit: UnitDisplay,
): string {
  if (unitless) return formatUnitless(value);
  return formatConv(value, unit, precision);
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


/** Phone-calc primary line: running expression while building; result after =. */
export function primaryDisplay(
  s: CalcState,
  precision: Precision = 16,
  unit: UnitDisplay = "in-frac",
): string {
  // After equals — result alone in the big display (no expression replay).
  if (s.justEquals && !hasEntry(s) && s.ops.length === 0) {
    return formatResultValue(s.resultIn, s.resultUnitless, precision, unit);
  }

  // Multi-op expression — show as typed (terms + ops + pending entry).
  if (s.terms.length > 0) {
    const parts: string[] = [];
    for (let i = 0; i < s.terms.length; i++) {
      parts.push(s.terms[i]!.text);
      if (i < s.ops.length) parts.push(s.ops[i]!);
    }
    if (hasEntry(s)) parts.push(entryText(s));
    return parts.join(" ");
  }

  // Typing first operand (keeps trailing "." etc.)
  if (hasEntry(s)) return entryText(s);

  return formatResultValue(s.resultIn, s.resultUnitless, precision, unit);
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
    return { ...s, conv: nextUnit };
  }
  const inches = shownInches(s, prevUnit);
  return {
    ...s,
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
  resultUnitless = false,
): CalcState {
  const line: TapeLine = { id: tapeId(), expr, resultIn, resultUnitless };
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
  if (b === 0) return { error: "Can't divide by zero." };
  return a / b;
}

function isMulDiv(op: Op | null | undefined): boolean {
  return op === "×" || op === "÷";
}

/** ×÷ bind tighter than +−; same precedence left-associative. */
function evaluateExpr(
  terms: ExprTerm[],
  ops: Op[],
): { value: number; unitless: boolean } | { error: string } {
  if (terms.length === 0) return { value: 0, unitless: false };
  if (ops.length !== terms.length - 1) {
    return { error: "Incomplete expression." };
  }
  const vals = terms.map((t) => ({ ...t }));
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
      const unitless = op === "÷" && b.isLength ? true : a.unitless;
      const isLength = unitless ? false : a.isLength || b.isLength;
      vals.splice(i, 2, { value: out, text: "", isLength, unitless });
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
    vals.splice(i, 2, {
      value: out,
      text: "",
      isLength: true,
      unitless: false,
    });
    opList.splice(i, 1);
  }

  const last = vals[0]!;
  return { value: last.value, unitless: last.unitless };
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
  const value = asMulDiv ? mulDivScalar(s, unit) : liveInches(s, unit);
  // Bare ×÷ RHS stays plain digits (Construction-Master FT-IN tagging).
  // Length / +− operands use unit format (matches pre-PEMDAS left face).
  const text =
    asMulDiv && !isLength
      ? entryText(s) || formatUnitless(value)
      : formatConv(value, unit, precision);
  return {
    value,
    text,
    isLength: asMulDiv ? isLength : true,
    unitless: false,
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
      return onRecall(state, key.inches, precision, unit);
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
  if (s.slashNumer !== null) {
    s = { ...s, slashNumer: null, pending: "" };
  }
  const p = pendingScalar(s);
  if (p !== null && s.slashNumer === null && s.pending !== "") {
    const mixed = p + f;
    return { ...s, pending: trimNum(mixed), error: null };
  }
  return commitChunk(s, f, label);
}

function onOperator(s: CalcState, op: Op, precision: Precision, unit: UnitDisplay): CalcState {
  s = { ...s, error: null };
  // +/−/× start a length-oriented chain — drop unitless-ratio display kind.
  // ÷ may preserve prior unitless left until a new length entry lands.
  const clearUnitlessForOp = op !== "÷";

  if (s.justEquals) {
    const unitless = clearUnitlessForOp ? false : s.resultUnitless;
    const term: ExprTerm = {
      value: s.resultIn,
      text: formatResultValue(s.resultIn, unitless, precision, unit),
      isLength: !unitless,
      unitless,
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
    };
  }

  // Replace pending operator when no new entry yet (5 + → 5 ×).
  if (!hasEntry(s) && s.terms.length > 0 && s.ops.length === s.terms.length) {
    const ops = [...s.ops.slice(0, -1), op];
    return {
      ...s,
      ops,
      ...syncAccOp(s.terms, ops),
      resultUnitless: clearUnitlessForOp ? false : s.resultUnitless,
    };
  }

  s = flushSlashAsInches(s);

  // First operand with no typed entry → liveInches (0 on blank), same as pre-PEMDAS.
  if (!hasEntry(s) && s.terms.length === 0) {
    const left = liveInches(s, unit);
    const term: ExprTerm = {
      value: left,
      text: formatOpLeft(left, precision, unit),
      isLength: true,
      unitless: false,
    };
    const terms = [term];
    const ops: Op[] = [op];
    return {
      ...s,
      terms,
      ops,
      ...syncAccOp(terms, ops),
      resultIn: left,
      chunks: [],
      pending: "",
      slashNumer: null,
      lastExpr: term.text,
      resultUnitless: false,
    };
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
  };
}

function onEquals(s: CalcState, precision: Precision, unit: UnitDisplay): CalcState {
  s = { ...s, error: null };
  s = flushSlashAsInches(s);

  // Classic repeat-equals: keep applying lastOp + lastRhs to the running result.
  if (s.justEquals && s.lastOp !== null && s.lastRhs !== null) {
    const out = applyOp(s.resultIn, s.lastOp, s.lastRhs);
    if (typeof out === "object") return { ...s, error: out.error };
    const unitless = s.resultUnitless;
    const leftFmt = formatResultValue(s.resultIn, unitless, precision, unit);
    const rhsFmt =
      s.lastOp === "×" || s.lastOp === "÷"
        ? formatMulDivRhs(s.lastRhs, false, precision, unit)
        : formatOpLeft(s.lastRhs, precision, unit);
    const expr = `${leftFmt} ${s.lastOp} ${rhsFmt}`;
    const outFmt = formatResultValue(out, unitless, precision, unit);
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
        resultUnitless: unitless,
      },
      `${expr}  =  ${outFmt}`,
      out,
      unitless,
    );
  }

  // Expression with pending operator(s) — commit RHS if any, then PEMDAS eval.
  if (s.ops.length > 0 && s.terms.length === s.ops.length) {
    let terms = s.terms;
    let lastRhs: number;
    let lastOp = s.ops[s.ops.length - 1]!;
    const hadEntry = hasEntry(s);

    if (hadEntry) {
      const precedingOp = lastOp;
      const term = entryToTerm(s, precedingOp, precision, unit);
      terms = [...terms, term];
      lastRhs = term.value;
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

    const { value: out, unitless } = evaluated;
    const expr = formatExpr(terms, s.ops);
    const outFmt = formatResultValue(out, unitless, precision, unit);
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
        lastExpr: expr,
        resultUnitless: unitless,
      },
      `${expr}  =  ${outFmt}`,
      out,
      unitless,
    );
  }

  // Lone entry / result — no operators.
  const value = hasEntry(s) ? liveInches(s, unit) : s.resultIn;
  const expr = hasEntry(s)
    ? entryText(s) || formatOpLeft(value, precision, unit)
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
    },
    expr,
    value,
    false,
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
  if (hasEntry(s) || s.error) {
    return {
      ...s,
      chunks: [],
      pending: "",
      slashNumer: null,
      error: null,
      justEquals: false,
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

function onRecall(s: CalcState, inches: number, precision: Precision, unit: UnitDisplay = "in-frac"): CalcState {
  const text = formatConv(inches, unit, precision);
  return {
    ...s,
    chunks: [{ inches, text }],
    pending: "",
    slashNumer: null,
    justEquals: false,
    lastExpr: "",
    error: null,
    resultUnitless: false,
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
