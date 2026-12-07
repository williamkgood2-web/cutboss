import assert from "node:assert/strict";
import { test } from "node:test";
import { parsePastedStickLines } from "./paste-parts.ts";
import {
  consumeLength,
  formatInchesFrac,
  inferGroup,
  parseLengthToInches,
  parseLengthToTicks,
} from "./parse-length.ts";
import { formatTicks } from "./format.ts";
import { inchesFromTicks, ticksFromInches } from "./units.ts";

test("81 1/2 is 81.5 inches", () => {
  assert.equal(parseLengthToInches("81 1/2"), 81.5);
  assert.equal(parseLengthToInches("81-1/2"), 81.5);
  assert.equal(parseLengthToInches("81.5"), 81.5);
});

test("6' 9-1/2\" is 81.5 inches", () => {
  assert.equal(parseLengthToInches("6' 9-1/2\""), 81.5);
  assert.equal(parseLengthToInches("6ft 9 1/2"), 81.5);
});

test("Will FT-IN dash + fraction glyphs round-trips", () => {
  // New proper glyphs
  assert.equal(parseLengthToInches("1'-0⁵⁄₁₆", "ft-in-frac"), 12.3125);
  assert.equal(parseLengthToInches("6'-9½", "ft-in-frac"), 81.5);
  assert.equal(parseLengthToInches("6'-3¼", "ft-in-frac"), 75.25);
  assert.equal(parseLengthToInches("0'-8⅜", "ft-in-frac"), 8.375);
  assert.equal(parseLengthToInches("6'-0", "ft-in-frac"), 72);
  // Legacy half-baked still parses
  assert.equal(parseLengthToInches("1'-0⁵/16", "ft-in-frac"), 12.3125);
  assert.equal(parseLengthToInches("6'-9¹/2", "ft-in-frac"), 81.5);
  assert.equal(parseLengthToInches("0'-8³/8", "ft-in-frac"), 8.375);
});


test("mm and decimal feet parse back to inches", () => {
  const mm = parseLengthToInches("2070.1 mm");
  assert.ok(mm != null);
  assert.ok(Math.abs(mm - 81.5) < 0.01);
  const ft = parseLengthToInches("6.7917'");
  assert.ok(ft != null);
  assert.ok(Math.abs(ft - 81.5) < 0.01);
});

test("bare number follows the selected input unit", () => {
  assert.equal(parseLengthToInches("36", "in-frac"), 36);
  const mm = parseLengthToInches("25", "mm");
  assert.ok(mm != null);
  assert.ok(Math.abs(mm - 25 / 25.4) < 1e-9);
  assert.equal(parseLengthToInches("6.75", "decimal-ft"), 81);
  assert.equal(parseLengthToInches("81.5", "decimal-in"), 81.5);
});

test("explicit inch mark is inches even in MM mode", () => {
  assert.equal(parseLengthToInches('25"', "mm"), 25);
});


test("consumeLength leaves the label", () => {
  const got = consumeLength("81 1/2 DR1 leg");
  assert.ok(got);
  assert.equal(got.inches, 81.5);
  assert.equal(got.rest, "DR1 leg");
});

test("inferGroup from DR1 / KIT / BA1", () => {
  assert.equal(inferGroup("DR1 leg"), "DR1");
  assert.equal(inferGroup("KIT stile"), "KIT");
  assert.equal(inferGroup("BA1 head"), "BA1");
  assert.equal(inferGroup("leg"), "");
});

test("paste list parses qty, length, label, group", () => {
  const out = parsePastedStickLines(`
2 @ 81 1/2 DR1 leg
1 @ 32 1/4 DR1 head
2 @ 81 1/2 DR2 leg
`);
  assert.equal(out.parts.length, 3);
  assert.equal(out.parts[0]!.qty, 2);
  assert.equal(out.parts[0]!.lengthTicks, Math.round(81.5 * 16));
  assert.equal(out.parts[0]!.group, "DR1");
});

test("paste list in MM mode treats bare numbers as millimetres", () => {
  const out = parsePastedStickLines(`2 @ 2070 DR1 leg`, "mm");
  assert.equal(out.parts.length, 1);
  assert.equal(out.parts[0]!.lengthTicks, Math.round((2070 / 25.4) * 16));
});


test("formatInchesFrac keeps the inch mark", () => {
  assert.equal(formatInchesFrac(36, 16), "36\"");
  assert.equal(formatInchesFrac(81.5, 16), "81-1/2\"");
});

test("decimal-ft bare 81.5 is inches; 6.75 is still feet", () => {
  assert.equal(parseLengthToInches("81.5", "decimal-ft"), 81.5);
  assert.equal(parseLengthToInches("6.75", "decimal-ft"), 81);
  assert.equal(parseLengthToInches("16", "decimal-ft"), 192);
  assert.equal(parseLengthToInches("8", "decimal-ft"), 96);
});

test("LengthEdit FT-IN / in-frac formatted strings round-trip", () => {
  for (const unit of ["in-frac", "ft-in-frac", "decimal-in", "decimal-ft"] as const) {
    for (const inches of [81.5, 32.25, 12, 24.5, 12.3125, 8.375, 75.25]) {
      const ticks = ticksFromInches(inches);
      const shown = formatTicks(ticks, { precision: 16, unit });
      const back = parseLengthToTicks(shown, unit);
      assert.ok(back != null, `round-trip ${inches} as ${unit}: ${shown}`);
      assert.equal(inchesFromTicks(back!), inches);
    }
  }
});

test("paste without @ keeps qty and length (not qty-as-feet)", () => {
  for (const unit of ["in-frac", "decimal-ft"] as const) {
    const out = parsePastedStickLines(`2 81 1/2 DR1 leg\n1 32 1/4 DR1 head`, unit);
    assert.equal(out.errors.length, 0, unit);
    assert.equal(out.parts.length, 2);
    assert.equal(out.parts[0]!.qty, 2);
    assert.equal(out.parts[0]!.lengthTicks, Math.round(81.5 * 16));
    assert.equal(out.parts[0]!.label, "DR1 leg");
    assert.equal(out.parts[1]!.qty, 1);
    assert.equal(out.parts[1]!.lengthTicks, Math.round(32.25 * 16));
    assert.equal(out.parts[1]!.label, "DR1 head");
  }
});
