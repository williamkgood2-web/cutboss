import assert from "node:assert/strict";
import { test } from "node:test";
import {
  applyUnitDisplayChange,
  formatDimValue,
  isRounded,
  liveInches,
  primaryDisplay,
  reduceCalc,
  resultDimOf,
  runTokens,
  shownInches,
} from "./calc-engine.ts";
import { formatConv, formatFtInFrac, formatInFrac, formatSecondary } from "./format.ts";

test("6 FT 3 IN 1/4 → 6'-3¼", () => {
  const s = runTokens("6 FT 3 IN 1/4");
  assert.equal(liveInches(s), 75.25);
  assert.equal(formatFtInFrac(liveInches(s), 16), "6'-3¼");
});

test("75 IN 1/2 → 75.5\"", () => {
  const s = runTokens("75 IN 1/2");
  assert.equal(liveInches(s), 75.5);
});

test("6.25 FT converts decimal feet", () => {
  const s = runTokens("6 . 2 5 FT");
  assert.equal(liveInches(s), 75);
  assert.equal(formatFtInFrac(liveInches(s), 16), "6'-3");
});

test("81 1/2 IN mixed number", () => {
  const s = runTokens("8 1 1/2 IN");
  assert.equal(liveInches(s), 81.5);
});

test("entry and display are separate — 36 IN in IN mode is 36\"", () => {
  const s = runTokens("36 IN");
  assert.equal(liveInches(s), 36);
  assert.equal(formatConv(liveInches(s), "in-frac", 16), "36\"");
  assert.equal(formatConv(liveInches(s), "ft-in-frac", 16), "3'-0");
});

test("IN mode: typing 36 without the IN key is 36\"", () => {
  const s = runTokens("36", undefined, 16, "in-frac");
  assert.equal(liveInches(s, "in-frac"), 36);
  assert.equal(formatConv(liveInches(s, "in-frac"), "in-frac", 16), "36\"");
});

test("3 FT in IN mode is 36\"", () => {
  const s = runTokens("3 FT");
  assert.equal(liveInches(s), 36);
  assert.equal(formatConv(liveInches(s), "in-frac", 16), "36\"");
});

test("MM mode: 25 is 25 mm, not 25 inches", () => {
  const s = runTokens("25", undefined, 16, "mm");
  const inches = liveInches(s, "mm");
  assert.ok(Math.abs(inches - 25 / 25.4) < 1e-9);
  assert.equal(formatConv(inches, "mm", 16), "25 mm");
  assert.notEqual(formatConv(inches, "mm", 16), formatConv(25, "mm", 16));
});

test("MM mode: 2070 is 2070 mm, secondary about 81-1/2\"", () => {
  const s = runTokens("2070", undefined, 16, "mm");
  const inches = liveInches(s, "mm");
  assert.equal(formatConv(inches, "mm", 16), "2070 mm");
  assert.equal(formatInFrac(inches, 16), "81½\"");
  assert.equal(formatSecondary(inches, "mm", 16), "81½\"");
});

test("MM CONV glance does not change input unit", () => {
  let s = runTokens("2070", undefined, 16, "mm");
  s = reduceCalc(s, { t: "conv" }, 16, "mm");
  assert.notEqual(s.conv, "mm");
  s = reduceCalc(s, { t: "digit", d: "0" }, 16, "mm");
  const inches = liveInches(s, "mm");
  assert.equal(formatConv(inches, "mm", 16), "20700 mm");
});

test("FT DEC: 6.75 is 6.75 feet", () => {
  const s = runTokens("6 . 7 5", undefined, 16, "decimal-ft");
  assert.equal(liveInches(s, "decimal-ft"), 81);
  assert.equal(formatConv(liveInches(s, "decimal-ft"), "decimal-ft", 16), "6.75'");
});

test("IN DEC: 81.5 is 81.5 inches", () => {
  const s = runTokens("8 1 . 5", undefined, 16, "decimal-in");
  assert.equal(liveInches(s, "decimal-in"), 81.5);
  assert.equal(formatConv(liveInches(s, "decimal-in"), "decimal-in", 16), "81.5\"");
});


test("IN DEC entry past 4 places stays free decimal (not 1/16 snap)", () => {
  const s = runTokens("1 . 2 3 4 5", undefined, 16, "decimal-in");
  const inches = liveInches(s, "decimal-in");
  assert.equal(inches, 1.2345);
  assert.equal(formatConv(inches, "decimal-in", 16), "1.2345\"");
  assert.notEqual(formatConv(inches, "decimal-in", 16), "1.25\"");
  // fractional mode still formats as common fraction
  assert.equal(formatConv(inches, "in-frac", 16), "1¼\"");
});

test("unit switch IN DEC ↔ FT DEC ↔ IN converts same inches, single-unit string", () => {
  const s = runTokens("1 . 2 3 4 5", undefined, 16, "decimal-in");
  const inches = liveInches(s, "decimal-in");
  const inDec = formatConv(inches, "decimal-in", 16);
  const ftDec = formatConv(inches, "decimal-ft", 16);
  const inFrac = formatConv(inches, "in-frac", 16);
  assert.equal(inDec, "1.2345\"");
  assert.equal(ftDec, "0.102875\'");
  assert.equal(inFrac, "1¼\"");
  assert.equal(inDec.includes(" · "), false);
  assert.equal(ftDec.includes(" · "), false);
  assert.equal(inFrac.includes(" · "), false);
});

test("left-to-right add", () => {
  const s = runTokens("6 FT + 3 FT =");
  assert.equal(s.resultIn, 108);
});

test("MM add stays in millimetres", () => {
  const s = runTokens("25 + 25 =", undefined, 16, "mm");
  assert.ok(Math.abs(s.resultIn - 50 / 25.4) < 1e-9);
  assert.equal(formatConv(s.resultIn, "mm", 16), "50 mm");
});

test("multiply by a unitless count", () => {
  const s = runTokens("6 FT × 2 =");
  assert.equal(s.resultIn, 144);
});

test("divide by zero stays put", () => {
  const s = runTokens("6 FT ÷ 0 =");
  assert.equal(s.error, "Can't divide by zero. Press CLR to start over.");
  assert.equal(s.resultIn, 72);
});

test("CONV cycles display, not the value, and does not start on feet-inch", () => {
  let s = runTokens("6 FT 3 IN 1/4");
  const inches = liveInches(s);
  assert.equal(s.conv, "in-frac");
  s = reduceCalc(s, { t: "conv" });
  s = reduceCalc(s, { t: "conv" });
  assert.equal(shownInches(s), inches);
  assert.equal(s.conv, "decimal-in");
});

test("memory add and recall", () => {
  let s = runTokens("1 2 IN M+");
  s = runTokens("CLR CLR 3 IN + MR =", s);
  assert.equal(s.resultIn, 15);
});

test("tape equals then recall", () => {
  let s = runTokens("2 FT + 1 FT =");
  assert.equal(s.tape.length, 1);
  assert.equal(s.tape[0]!.resultIn, 36);
  s = reduceCalc(s, { t: "recall", inches: s.tape[0]!.resultIn });
  assert.equal(liveInches(s), 36);
});

test("BACK strips last digit then last unit", () => {
  let s = runTokens("6 FT 3");
  s = reduceCalc(s, { t: "back" });
  assert.equal(s.pending, "");
  s = reduceCalc(s, { t: "back" });
  assert.equal(s.chunks.length, 0);
});

test("primary display mid-expression shows both operands and + before equals", () => {
  const s = runTokens("6 . 2 5 + 3 . 2 5", undefined, 16, "decimal-in");
  const primary = primaryDisplay(s, 16, "decimal-in");
  assert.match(primary, /6\.25/);
  assert.match(primary, /\+/);
  assert.match(primary, /3\.25/);
  assert.equal(s.justEquals, false);
});

test("primary display after equals is result only (no secondary preview)", () => {
  const s = runTokens("6 . 2 5 + 3 . 2 5 =", undefined, 16, "decimal-in");
  const primary = primaryDisplay(s, 16, "decimal-in");
  assert.equal(primary, '9.5"');
  assert.equal(s.justEquals, true);
  // expression may live on lastExpr/tape, but primary is result alone
  assert.equal(primary.includes("+"), false);
});

test("primary display after op before second entry shows left+op", () => {
  const s = runTokens("6 . 2 5 +", undefined, 16, "decimal-in");
  const primary = primaryDisplay(s, 16, "decimal-in");
  assert.match(primary, /6\.25/);
  assert.match(primary, /\+/);
  assert.equal(primary.includes("3.25"), false);
});

test("classic repeat-equals: 7 + = → 14, = → 21, = → 28", () => {
  let s = runTokens("7 + =", undefined, 16, "decimal-in");
  assert.equal(s.resultIn, 14);
  assert.equal(primaryDisplay(s, 16, "decimal-in"), '14"');
  s = reduceCalc(s, { t: "eq" }, 16, "decimal-in");
  assert.equal(s.resultIn, 21);
  s = reduceCalc(s, { t: "eq" }, 16, "decimal-in");
  assert.equal(s.resultIn, 28);
});

test("classic repeat-equals multiply: 5 × = → 25, = → 125", () => {
  let s = runTokens("5 × =", undefined, 16, "decimal-in");
  assert.equal(s.resultIn, 25);
  s = reduceCalc(s, { t: "eq" }, 16, "decimal-in");
  assert.equal(s.resultIn, 125);
});

test("classic repeat-equals with explicit RHS: 7 + 3 = = → 13", () => {
  let s = runTokens("7 + 3 =", undefined, 16, "decimal-in");
  assert.equal(s.resultIn, 10);
  s = reduceCalc(s, { t: "eq" }, 16, "decimal-in");
  assert.equal(s.resultIn, 13);
});

test("FT-IN: length ÷ unitless count → length (10\'6\" ÷ 15)", () => {
  const s = runTokens("10 FT 6 IN ÷ 15 =", undefined, 16, "ft-in-frac");
  assert.ok(Math.abs(s.resultIn - 8.4) < 1e-9);
  assert.equal(s.resultUnitless, false);
  // length result — FT-IN format (~8.4" → 0'-8³/8), not bare ratio
  assert.equal(primaryDisplay(s, 16, "ft-in-frac"), "0'-8⅜");
});

test("FT-IN: length ÷ length → unitless ratio (10\'6\" ÷ 15\")", () => {
  const s = runTokens("10 FT 6 IN ÷ 15 IN =", undefined, 16, "ft-in-frac");
  assert.ok(Math.abs(s.resultIn - 8.4) < 1e-9);
  assert.equal(s.resultUnitless, true);
  const primary = primaryDisplay(s, 16, "ft-in-frac");
  assert.equal(primary, "8.4");
  assert.equal(primary.includes('"'), false);
  assert.equal(primary.includes("'"), false);
});

test("FT-IN: 6 FT ÷ 2 FT = → unitless 3 (not 3\")", () => {
  const s = runTokens("6 FT ÷ 2 FT =", undefined, 16, "ft-in-frac");
  assert.equal(s.resultIn, 3);
  assert.equal(s.resultUnitless, true);
  assert.equal(primaryDisplay(s, 16, "ft-in-frac"), "3");
});

test("FT-IN: length × unitless count → length", () => {
  const s = runTokens("6 FT × 2 =", undefined, 16, "ft-in-frac");
  assert.equal(s.resultIn, 144);
  assert.equal(s.resultUnitless, false);
  assert.equal(primaryDisplay(s, 16, "ft-in-frac"), "12'-0");
});

test("FT-IN: length + length → length", () => {
  const s = runTokens("6 FT + 3 FT =", undefined, 16, "ft-in-frac");
  assert.equal(s.resultIn, 108);
  assert.equal(s.resultUnitless, false);
  assert.equal(primaryDisplay(s, 16, "ft-in-frac"), "9'-0");
});

test("FT-IN: length − length → length", () => {
  const s = runTokens("10 FT − 2 FT 6 IN =", undefined, 16, "ft-in-frac");
  assert.equal(s.resultIn, 90);
  assert.equal(s.resultUnitless, false);
  assert.equal(primaryDisplay(s, 16, "ft-in-frac"), "7'-6");
});

test("CLR clears resultUnitless after length÷length", () => {
  let s = runTokens("6 FT ÷ 2 FT =", undefined, 16, "ft-in-frac");
  assert.equal(s.resultUnitless, true);
  s = reduceCalc(s, { t: "clr" }, 16, "ft-in-frac");
  s = reduceCalc(s, { t: "clr" }, 16, "ft-in-frac");
  assert.equal(s.resultUnitless, false);
  assert.equal(s.resultIn, 0);
});

test("chain ± then × uses length RHS for pending − (mm) — PEMDAS", () => {
  // Was LTR ((100+50)-25)*2 = 250 mm. PEMDAS: 100+50-(25×2) = 100 mm.
  // Operand shape still follows the op being applied (− → length 25 mm, not raw 25).
  const s = runTokens("100 + 50 − 25 × 2 =", undefined, 16, "mm");
  assert.ok(Math.abs(s.resultIn - 100 / 25.4) < 1e-9);
  assert.equal(primaryDisplay(s, 16, "mm"), "100 mm");
});

test("chain ± then × uses length RHS for pending − (FT DEC) — PEMDAS", () => {
  // Was LTR 5'. PEMDAS: 2+1-(0.5×2) = 2' = 24 in.
  const s = runTokens("2 + 1 − 0 . 5 × 2 =", undefined, 16, "decimal-ft");
  assert.equal(s.resultIn, 24);
  assert.equal(primaryDisplay(s, 16, "decimal-ft"), "2'");
});

test("mm pending-unary × = uses display scalar, not inches²", () => {
  let s = runTokens("5 × =", undefined, 16, "mm");
  assert.ok(Math.abs(s.resultIn - 25 / 25.4) < 1e-9);
  assert.equal(primaryDisplay(s, 16, "mm"), "25 mm");
  s = reduceCalc(s, { t: "eq" }, 16, "mm");
  assert.ok(Math.abs(s.resultIn - 125 / 25.4) < 1e-9);
  assert.equal(primaryDisplay(s, 16, "mm"), "125 mm");
});

test("FT DEC pending-unary × = uses feet scalar", () => {
  let s = runTokens("2 × =", undefined, 16, "decimal-ft");
  assert.equal(s.resultIn, 48); // 4'
  s = reduceCalc(s, { t: "eq" }, 16, "decimal-ft");
  assert.equal(s.resultIn, 96); // 8'
});


test("FT-IN mid-expr: bare ÷ RHS stays plain 15 (not 1' 3\")", () => {
  const s = runTokens("15 FT 5 IN ÷ 1 5", undefined, 16, "ft-in-frac");
  const primary = primaryDisplay(s, 16, "ft-in-frac");
  assert.match(primary, /÷\s*15/);
  assert.equal(/1'[\s\u00a0-]*3/.test(primary), false);
});

test("FT-IN: 15'5\" ÷ 15 = → length 1'-0⁵⁄₁₆, not unitless", () => {
  const s = runTokens("15 FT 5 IN ÷ 15 =", undefined, 16, "ft-in-frac");
  assert.ok(Math.abs(s.resultIn - 185 / 15) < 1e-9);
  assert.equal(s.resultUnitless, false);
  const primary = primaryDisplay(s, 16, "ft-in-frac");
  assert.equal(primary.includes("÷"), false);
  assert.equal(primary, "1'-0⁵⁄₁₆");
});

test("FT-IN mid-expr: 6 FT × 2 shows × 2 not × 0' 2\"", () => {
  const s = runTokens("6 FT × 2", undefined, 16, "ft-in-frac");
  const primary = primaryDisplay(s, 16, "ft-in-frac");
  assert.match(primary, /×\s*2/);
  assert.equal(/0'[\s\u00a0-]*2/.test(primary), false);
});

test("unit chip IN→FT-IN keeps bare ×÷ RHS as plain digits", () => {
  let s = runTokens("15 FT 5 IN ÷ 15", undefined, 16, "in-frac");
  s = applyUnitDisplayChange(s, "in-frac", "ft-in-frac", 16);
  const primary = primaryDisplay(s, 16, "ft-in-frac");
  assert.match(primary, /÷\s*15/);
  assert.equal(/1'[\s\u00a0-]*3/.test(primary), false);
  assert.equal(s.pending, "15");
  assert.equal(s.chunks.length, 0);
  // tape/equals expr also stays bare
  s = reduceCalc(s, { t: "eq" }, 16, "ft-in-frac");
  assert.match(s.lastExpr, /÷\s*15/);
  assert.equal(/1'[\s\u00a0-]*3/.test(s.lastExpr), false);
  assert.equal(s.resultUnitless, false);
});

test("unit chip still converts length entry (first operand)", () => {
  let s = runTokens("15", undefined, 16, "in-frac");
  s = applyUnitDisplayChange(s, "in-frac", "ft-in-frac", 16);
  assert.equal(s.chunks.length, 1);
  assert.equal(s.chunks[0]?.text, "1'-3");
  assert.equal(s.pending, "");
});

// ——— PEMDAS (Will YES 2026-09-14) ———

test("PEMDAS: 5 + 7 ÷ 3 × 9 = → 26 (not LTR 36)", () => {
  // 5 + (7/3)*9 = 5 + 21 = 26. LTR would be ((5+7)/3)*9 = 36.
  const s = runTokens("5 + 7 ÷ 3 × 9 =", undefined, 16, "decimal-in");
  assert.ok(Math.abs(s.resultIn - 26) < 1e-9);
  assert.equal(primaryDisplay(s, 16, "decimal-in"), '26"');
});

test("PEMDAS mid-expr display stays as typed", () => {
  const s = runTokens("5 + 7 ÷ 3 × 9", undefined, 16, "decimal-in");
  const primary = primaryDisplay(s, 16, "decimal-in");
  assert.match(primary, /5/);
  assert.match(primary, /\+/);
  assert.match(primary, /7/);
  assert.match(primary, /÷/);
  assert.match(primary, /3/);
  assert.match(primary, /×/);
  assert.match(primary, /9/);
  // Must not have folded LTR intermediate into a single left operand.
  assert.equal(s.terms.length, 3);
  assert.equal(s.ops.join(""), "+÷×");
});

test("PEMDAS vs LTR contrast: 10 − 2 × 3 = → 4 (LTR would be 24)", () => {
  const s = runTokens("10 − 2 × 3 =", undefined, 16, "decimal-in");
  assert.equal(s.resultIn, 4);
});

test("PEMDAS same-precedence left-assoc: 16 ÷ 4 ÷ 2 = → 2", () => {
  const s = runTokens("16 ÷ 4 ÷ 2 =", undefined, 16, "decimal-in");
  assert.equal(s.resultIn, 2);
});

test("PEMDAS same-precedence left-assoc: 2 × 3 × 4 = → 24", () => {
  const s = runTokens("2 × 3 × 4 =", undefined, 16, "decimal-in");
  assert.equal(s.resultIn, 24);
});

test("PEMDAS: 1 + 2 + 3 × 4 = → 15", () => {
  const s = runTokens("1 + 2 + 3 × 4 =", undefined, 16, "decimal-in");
  assert.equal(s.resultIn, 15);
});

test("PEMDAS preserves length × unitless: 6 FT × 2 + 1 FT = → 13'", () => {
  const s = runTokens("6 FT × 2 + 1 FT =", undefined, 16, "ft-in-frac");
  assert.equal(s.resultIn, 156); // 12'+1' = 13'
  assert.equal(s.resultUnitless, false);
  assert.equal(primaryDisplay(s, 16, "ft-in-frac"), "13'-0");
});

test("PEMDAS preserves length ÷ length unitless: 6 FT ÷ 2 FT + 1 = → 4", () => {
  // (6FT/2FT) + 1" = 3 + 1 = 4 unitless? + clears unitless in pass-2 → length 4".
  // Documented: +/− after a unitless ratio yields a length result (unitless cleared).
  const s = runTokens("6 FT ÷ 2 FT + 1 =", undefined, 16, "in-frac");
  assert.equal(s.resultIn, 4);
  assert.equal(s.resultUnitless, false);
});

test("PEMDAS repeat-equals uses last op/rhs: 5 + 7 ÷ 3 × 9 = = → 26×9", () => {
  let s = runTokens("5 + 7 ÷ 3 × 9 =", undefined, 16, "decimal-in");
  assert.ok(Math.abs(s.resultIn - 26) < 1e-9);
  assert.equal(s.lastOp, "×");
  assert.equal(s.lastRhs, 9);
  s = reduceCalc(s, { t: "eq" }, 16, "decimal-in");
  assert.ok(Math.abs(s.resultIn - 234) < 1e-9); // 26 × 9
});

test("IN mode fraction key reads out as a fraction, not a decimal", () => {
  const s = runTokens("1/2", undefined, 16, "in-frac");
  assert.equal(liveInches(s, "in-frac"), 0.5);
  const primary = primaryDisplay(s, 16, "in-frac", "in-frac");
  assert.equal(primary, '½"');
  assert.equal(primary.includes("0.5"), false);
});

test("IN mode mixed whole + fraction key is 36½\", not 36.5", () => {
  const s = runTokens("36 1/2", undefined, 16, "in-frac");
  assert.equal(liveInches(s, "in-frac"), 36.5);
  const primary = primaryDisplay(s, 16, "in-frac", "in-frac");
  assert.equal(primary, '36½"');
  assert.equal(primary.includes("36.5"), false);
});

test("FT-IN mid-entry: 5 FT 6 11/16 shows fractional inches, not 6.6875", () => {
  const s = runTokens("5 FT 6 11/16", undefined, 16, "ft-in-frac");
  assert.equal(liveInches(s, "ft-in-frac"), 66.6875);
  const primary = primaryDisplay(s, 16, "ft-in-frac", "ft-in-frac");
  assert.equal(primary, "5'-6¹¹⁄₁₆");
  assert.equal(primary.includes("6.6875"), false);
  assert.equal(primary.includes("."), false);
});

test("FT-IN mid-entry: bare 6 11/16 paints fraction, not decimal pending", () => {
  const s = runTokens("6 11/16", undefined, 16, "ft-in-frac");
  assert.equal(liveInches(s, "ft-in-frac"), 6.6875);
  const primary = primaryDisplay(s, 16, "ft-in-frac", "ft-in-frac");
  assert.equal(primary, "0'-6¹¹⁄₁₆");
  assert.equal(primary.includes("6.6875"), false);
});

test("FT-IN hanging whole inches after FT still show raw digits (5' 6)", () => {
  const s = runTokens("5 FT 6", undefined, 16, "ft-in-frac");
  assert.equal(primaryDisplay(s, 16, "ft-in-frac", "ft-in-frac"), "5' 6");
});

test("FT-IN result after equals: 5 FT 6 11/16 = stays fractional", () => {
  const s = runTokens("5 FT 6 11/16 =", undefined, 16, "ft-in-frac");
  assert.equal(primaryDisplay(s, 16, "ft-in-frac"), "5'-6¹¹⁄₁₆");
  assert.equal(s.resultIn, 66.6875);
});

test("blank − does not seed a zero left term", () => {
  const s = runTokens("−", undefined, 16, "mm");
  assert.equal(primaryDisplay(s, 16, "mm"), "−");
  assert.equal(s.terms.length, 0);
  assert.equal(s.ops.length, 0);
  assert.equal(s.pendingNegate, true);
  assert.equal(s.lastExpr.includes("0 mm"), false);
});

test("blank + and ×÷ on blank do not seed zero", () => {
  for (const op of ["+", "×", "÷"] as const) {
    const s = runTokens(op, undefined, 16, "mm");
    assert.equal(s.terms.length, 0, op);
    assert.equal(s.ops.length, 0, op);
    assert.equal(s.pendingNegate, false, op);
  }
});

test("− 43 = paints −43 mm (not 0 mm − 43 mm)", () => {
  const s = runTokens("− 43 =", undefined, 16, "mm");
  assert.equal(primaryDisplay(s, 16, "mm"), "−43 mm");
  assert.equal(s.lastExpr, "−43 mm");
  assert.equal(s.lastExpr.includes("0 mm"), false);
  assert.ok(Math.abs(s.resultIn - -43 / 25.4) < 1e-9);
});

test("− 4 2 . 7 5 = unit-switch: MM/IN/FT-IN/IN DEC/FT DEC", () => {
  const s = runTokens("− 4 2 . 7 5 =", undefined, 16, "mm");
  assert.equal(primaryDisplay(s, 16, "mm"), "−42.75 mm");
  assert.equal(primaryDisplay(s, 16, "in-frac"), "−1¹¹⁄₁₆\"");
  assert.equal(primaryDisplay(s, 16, "ft-in-frac"), "−1¹¹⁄₁₆\"");
  assert.equal(primaryDisplay(s, 16, "decimal-in"), "−1.68307087\"");
  assert.equal(primaryDisplay(s, 16, "decimal-ft"), "−0.14025591'");
  // no fake −0'- / 0- prefix on IN / FT-IN
  assert.equal(primaryDisplay(s, 16, "in-frac").includes("0'"), false);
  assert.equal(primaryDisplay(s, 16, "ft-in-frac").includes("0'"), false);
  assert.equal(primaryDisplay(s, 16, "in-frac").startsWith("0"), false);
});

test("explicit 0 − 43 = still allows typed zero left", () => {
  const s = runTokens("0 − 43 =", undefined, 16, "mm");
  assert.equal(primaryDisplay(s, 16, "mm"), "−43 mm");
  assert.equal(s.lastExpr, "0 mm − 43 mm");
});

test("justEquals then − still uses result as left", () => {
  const s = runTokens("5 = − 2 =", undefined, 16, "mm");
  assert.equal(primaryDisplay(s, 16, "mm"), "3 mm");
  assert.equal(s.lastExpr, "5 mm − 2 mm");
});

test("− 43 + 1 = commits negated first term", () => {
  const mid = runTokens("− 43 +", undefined, 16, "mm");
  assert.equal(mid.terms.length, 1);
  assert.equal(mid.terms[0]!.text, "−43 mm");
  assert.ok(mid.terms[0]!.value < 0);
  assert.equal(mid.pendingNegate, false);
  const s = runTokens("− 43 + 1 =", undefined, 16, "mm");
  assert.equal(primaryDisplay(s, 16, "mm"), "−42 mm");
  assert.equal(s.lastExpr, "−43 mm + 1 mm");
});

// ——— Unary − after binary op (Will bug: −5 − −5) ———

test("−5 − −5 = → 0 (unary RHS after binary −)", () => {
  const s = runTokens("− 5 − − 5 =", undefined, 16, "decimal-in");
  assert.equal(s.resultIn, 0);
  assert.equal(primaryDisplay(s, 16, "decimal-in"), '0"');
  assert.equal(s.lastExpr, '−5" − −5"');
});

test("5 − −3 = → 8", () => {
  const s = runTokens("5 − − 3 =", undefined, 16, "decimal-in");
  assert.equal(s.resultIn, 8);
  assert.equal(primaryDisplay(s, 16, "decimal-in"), '8"');
  assert.equal(s.lastExpr, '5" − −3"');
});

test("−5 + −5 = → −10 (unary after +)", () => {
  const s = runTokens("− 5 + − 5 =", undefined, 16, "decimal-in");
  assert.equal(s.resultIn, -10);
  assert.equal(primaryDisplay(s, 16, "decimal-in"), '−10"');
  assert.equal(s.lastExpr, '−5" + −5"');
});

test("5 + −3 = → 2 keeps + and negates RHS", () => {
  const s = runTokens("5 + − 3 =", undefined, 16, "decimal-in");
  assert.equal(s.resultIn, 2);
  assert.equal(s.lastExpr, '5" + −3"');
});

test("5 × −2 = → −10 (unary after ×)", () => {
  const s = runTokens("5 × − 2 =", undefined, 16, "decimal-in");
  assert.equal(s.resultIn, -10);
  assert.equal(s.lastExpr, '5" × −2');
});

test("after op, − sets pendingNegate without replacing binary op", () => {
  const s = runTokens("5 − −", undefined, 16, "decimal-in");
  assert.equal(s.ops.join(""), "−");
  assert.equal(s.terms.length, 1);
  assert.equal(s.terms[0]!.value, 5);
  assert.equal(s.pendingNegate, true);
  assert.equal(primaryDisplay(s, 16, "decimal-in"), '5" − −');
});

test("after op + pendingNegate, digits show signed RHS", () => {
  const s = runTokens("5 − − 3", undefined, 16, "decimal-in");
  assert.equal(s.pendingNegate, true);
  assert.equal(s.ops.join(""), "−");
  assert.match(primaryDisplay(s, 16, "decimal-in"), /−3/);
});

test("toggle unary after op: 5 − − − clears pendingNegate", () => {
  const s = runTokens("5 − − −", undefined, 16, "decimal-in");
  assert.equal(s.pendingNegate, false);
  assert.equal(s.ops.join(""), "−");
  assert.equal(primaryDisplay(s, 16, "decimal-in"), '5" −');
});

test("unary after op then + cancels pending negate", () => {
  const s = runTokens("5 − − +", undefined, 16, "decimal-in");
  assert.equal(s.pendingNegate, false);
  assert.equal(s.ops.join(""), "−");
});

test("× / ÷ still replace pending binary op (and clear unary)", () => {
  let s = runTokens("5 + − ×", undefined, 16, "decimal-in");
  assert.equal(s.ops.join(""), "×");
  assert.equal(s.pendingNegate, false);
  s = runTokens("5 − ÷", undefined, 16, "decimal-in");
  assert.equal(s.ops.join(""), "÷");
});

test("mm: −5 − −5 = → 0 mm", () => {
  const s = runTokens("− 5 − − 5 =", undefined, 16, "mm");
  assert.ok(Math.abs(s.resultIn) < 1e-9);
  assert.equal(primaryDisplay(s, 16, "mm"), "0 mm");
});

// ---------------------------------------------------------------------------
// Fixes from 2026-12-03. They first shipped as patches to the built files;
// these tests pin them in source.
// ---------------------------------------------------------------------------

test("CLR after an error starts over (no stale 5 ÷)", () => {
  let s = runTokens("5 ÷ 0 =");
  assert.equal(s.error, "Can't divide by zero. Press CLR to start over.");
  s = reduceCalc(s, { t: "clr" });
  assert.equal(s.error, null);
  assert.equal(s.terms.length, 0);
  assert.equal(s.ops.length, 0);
  assert.equal(s.op, null);
  for (const key of [{ t: "digit", d: "3" }, { t: "eq" }] as const) {
    s = reduceCalc(s, key);
  }
  assert.equal(s.error, null);
  assert.equal(s.resultIn, 3);
});

test("inches × inches is square inches", () => {
  const s = runTokens("5 IN × 10 IN =");
  assert.equal(s.resultIn, 50);
  assert.equal(s.resultDim, 2);
  assert.equal(primaryDisplay(s, 16, "in-frac", "in-frac"), "50 sq in");
  assert.equal(s.tape[0]!.resultDim, 2);
  assert.match(s.tape[0]!.expr, /=\s+50 sq in$/);
});

test("feet × feet shows square feet in a feet unit", () => {
  const s = runTokens("2 FT × 3 FT =", undefined, 16, "ft-in-frac");
  assert.equal(s.resultIn, 864);
  assert.equal(s.resultDim, 2);
  assert.equal(primaryDisplay(s, 16, "ft-in-frac", "ft-in-frac"), "6 sq ft");
});

test("three lengths multiplied is a volume", () => {
  const s = runTokens("2 IN × 3 IN × 4 IN =");
  assert.equal(s.resultIn, 24);
  assert.equal(s.resultDim, 3);
  assert.equal(primaryDisplay(s, 16, "in-frac", "in-frac"), "24 cu in");
});

test("a length times a plain number stays a length", () => {
  const s = runTokens("5 IN × 3 =");
  assert.equal(s.resultIn, 15);
  assert.equal(s.resultDim, 1);
  assert.equal(primaryDisplay(s, 16, "in-frac", "in-frac"), '15"');
});

test("area ÷ length is a length again", () => {
  let s = runTokens("5 IN × 10 IN =");
  for (const t of ["÷", "2", "IN", "="]) {
    s = reduceCalc(s, t === "÷" ? { t: "op", op: "÷" } : t === "IN" ? { t: "in" } : t === "=" ? { t: "eq" } : { t: "digit", d: t });
  }
  assert.equal(s.resultIn, 25);
  assert.equal(s.resultDim, 1);
  assert.equal(primaryDisplay(s, 16, "in-frac", "in-frac"), '25"');
});

test("length ÷ length is a plain number", () => {
  const s = runTokens("6 FT ÷ 2 FT =");
  assert.equal(s.resultIn, 3);
  assert.equal(s.resultDim, 0);
  assert.equal(s.resultUnitless, true);
  assert.equal(primaryDisplay(s, 16, "in-frac", "in-frac"), "3");
});

test("metric areas and volumes pick a readable unit", () => {
  const mm = (n: number) => n / 25.4;
  assert.equal(formatDimValue(mm(100) * mm(200), 2, 16, "mm"), "20000 mm²");
  assert.equal(formatDimValue(mm(1000) * mm(2000), 2, 16, "mm"), "2 m²");
  assert.equal(formatDimValue(Math.pow(mm(100), 3), 3, 16, "mm"), "1000 cm³");
  // Stays in cm³ until 0.1 m³ so small volumes keep their digits.
  assert.equal(formatDimValue(mm(100) * mm(100) * mm(123.4), 3, 16, "mm"), "1234 cm³");
  assert.equal(formatDimValue(mm(1000) * mm(1000) * mm(500), 3, 16, "mm"), "0.5 m³");
});

test("in mm, a bare number after × is a count, so the result stays a length", () => {
  const s = runTokens("1 0 0 × 2 =", undefined, 16, "mm");
  assert.equal(s.resultDim, 1);
  assert.equal(primaryDisplay(s, 16, "mm", "mm"), "200 mm");
});

test("repeat = on an area keeps the unit straight", () => {
  let s = runTokens("5 IN × 10 IN =");
  s = reduceCalc(s, { t: "eq" });
  // 50 sq in × 10 in = 500 cu in
  assert.equal(s.resultIn, 500);
  assert.equal(s.resultDim, 3);
});

test("a second fraction key replaces the first (after digits)", () => {
  const s = runTokens("5 3/8 5/8");
  assert.equal(liveInches(s), 5.625);
});

test("a second fraction key replaces the first (fraction alone)", () => {
  const s = runTokens("3/8 5/8");
  assert.equal(liveInches(s), 0.625);
  assert.equal(s.chunks.length, 1);
});

test("a second fraction key replaces the first (after IN)", () => {
  const s = runTokens("2 FT 3 IN 3/8 3/4");
  assert.equal(liveInches(s), 27.75);
});

test("digits and the decimal point do nothing right after a fraction", () => {
  const before = runTokens("5 3/8");
  assert.equal(liveInches(runTokens("5 3/8 7")), liveInches(before));
  assert.equal(liveInches(runTokens("5 3/8 .")), liveInches(before));
});

test("BACK right after a fraction removes only the fraction", () => {
  const s = runTokens("5 3/8 BACK");
  assert.equal(liveInches(s), 5);
  assert.equal(s.pending, "5");
  // and typing carries on from there
  assert.equal(liveInches(runTokens("5 3/8 BACK 2")), 52);
});

test("an operator ends fraction-replace: 5 3/8 + 5/8 adds", () => {
  const s = runTokens("5 3/8 + 5/8 =");
  assert.equal(s.resultIn, 6);
});

test("isRounded: true only when the value misses the chosen fraction", () => {
  assert.equal(isRounded(5.375, 16), false);
  assert.equal(isRounded(5.375, 4), true);
  assert.equal(isRounded(1 / 3, 16), true);
  assert.equal(isRounded(11 / 32, 16), true);
  assert.equal(isRounded(11 / 32, 32), false);
});

test("recalling an area from the tape gives a plain number, not a length", () => {
  let s = runTokens("5 IN × 10 IN =");
  const line = s.tape[0]!;
  s = reduceCalc(s, { t: "recall", inches: line.resultIn, dim: resultDimOf(line) });
  assert.equal(s.pending, "50");
  assert.equal(s.chunks.length, 0);
});

test("recalling a length from the tape still gives a length", () => {
  let s = runTokens("2 FT + 6 IN =");
  s = reduceCalc(s, { t: "recall", inches: s.tape[0]!.resultIn });
  assert.equal(liveInches(s), 30);
  assert.equal(s.chunks.length, 1);
});

test("old tape lines without a dimension still read correctly", () => {
  assert.equal(resultDimOf({ resultUnitless: true }), 0);
  assert.equal(resultDimOf({ resultUnitless: false }), 1);
  assert.equal(resultDimOf({}), 1);
  assert.equal(resultDimOf({ resultDim: 2, resultUnitless: false }), 2);
});

/* ---------- IN tab: the readout while a length is being typed ---------- */

/** The readout after each key, on the given unit tab. */
function readouts(tokens: string, unit: "in-frac" | "ft-in-frac" = "in-frac"): string[] {
  const keys = tokens.trim().split(/\s+/);
  return keys.map((_, i) => {
    const s = runTokens(keys.slice(0, i + 1).join(" "), undefined, 16, unit);
    return primaryDisplay(s, 16, unit, unit);
  });
}

test("IN tab: 3 FT 3 IN 3 / 1 6 reads as typed, and never counts the half-typed fraction as inches", () => {
  // It used to read 3", 36", 39", 39", 42", 39", 42", 39-3/16".
  assert.deepEqual(readouts("3 FT 3 IN 3 / 1 6"), [
    '3"',
    '36"',
    '36" 3',
    '39"',
    '39" 3',
    '39" 3/',
    '39" 3/1',
    '39" 3/16',
  ]);
  const done = runTokens("3 FT 3 IN 3 / 1 6 =");
  assert.equal(done.resultIn, 39 + 3 / 16);
  assert.equal(primaryDisplay(done, 16, "in-frac", "in-frac"), '39³⁄₁₆"');
});

test("IN tab: the readout never shows a length that was not typed", () => {
  // Every step is the committed inches, alone or followed by exactly what is being typed.
  for (const shown of readouts("5 IN 1 3 / 3 2")) {
    assert.match(shown, /^5"( 1| 13| 13\/| 13\/3| 13\/32)?$/, shown);
  }
  // A fraction with nothing before it.
  assert.deepEqual(readouts("3 / 1 6"), ['3"', "3/", "3/1", "3/16"]);
  assert.equal(runTokens("3 / 1 6 =").resultIn, 3 / 16);
});

test("IN tab: a fraction typed after an operator reads as typed too", () => {
  assert.deepEqual(readouts("5 IN + 3 / 1 6").slice(-3), ['5" + 3/', '5" + 3/1', '5" + 3/16']);
  assert.equal(runTokens("5 IN + 3 / 1 6 =").resultIn, 5 + 3 / 16);
});

test("IN tab: the answers are unchanged, and the fraction keys still read as one length", () => {
  assert.equal(liveInches(runTokens("3 FT 3 IN 3 / 1 6")), 39 + 3 / 16);
  assert.equal(liveInches(runTokens("3 FT 3")), 39, "bare digits after FT are still inches when used");
  assert.deepEqual(readouts("3 FT 3 IN 3/16").slice(-1), ['39³⁄₁₆"']);
  assert.deepEqual(readouts("3 FT 6 3/16").slice(-1), ['42³⁄₁₆"'], "a whole number joined to a fraction key");
  assert.deepEqual(readouts("7 5").slice(-1), ['75"'], "the first bare digits are inches");
});

test("FT-IN tab: the readout while typing is unchanged", () => {
  assert.deepEqual(readouts("3 FT 3 IN 3 / 1 6", "ft-in-frac"), [
    "3",
    "3'-0",
    "3' 3",
    "3'-3",
    "3'-3 3",
    "3'-3 3/",
    "3'-3 3/1",
    "3'-3 3/16",
  ]);
});
