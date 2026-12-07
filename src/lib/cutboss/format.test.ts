import assert from "node:assert/strict";
import { test } from "node:test";
import {
  formatConv,
  formatSecondary,
  formatSheetStockLabel,
  formatShortDate,
  formatStickStockLabel,
  exactPrecision,
  formatTicks,
  formatTicksCompact,
} from "./format.ts";
import { ticksFromInches } from "./units.ts";

test("stock sticks print as whole feet", () => {
  assert.equal(formatStickStockLabel(ticksFromInches(96)), "8'");
  assert.equal(formatStickStockLabel(ticksFromInches(120)), "10'");
  assert.equal(formatStickStockLabel(ticksFromInches(144)), "12'");
  assert.equal(formatStickStockLabel(ticksFromInches(192)), "16'");
});

test("sheet presets print 4' × 8'", () => {
  assert.equal(
    formatSheetStockLabel(ticksFromInches(48), ticksFromInches(96)),
    "4' × 8'",
  );
  assert.equal(
    formatSheetStockLabel(ticksFromInches(60), ticksFromInches(60)),
    "5' × 5'",
  );
});

test("IN mode keeps 36 inches as 36\" — does not promote to feet", () => {
  const ticks = ticksFromInches(36);
  assert.equal(formatTicks(ticks, { precision: 16, unit: "in-frac" }), "36\"");
  assert.equal(formatTicks(ticks, { precision: 16, unit: "ft-in-frac" }), "3'-0");
});

test("81-1/2\" round-trips across the five display modes", () => {
  const inches = 81.5;
  assert.equal(formatConv(inches, "in-frac", 16), "81½\"");
  assert.equal(formatConv(inches, "ft-in-frac", 16), "6'-9½");
  assert.equal(formatConv(inches, "decimal-in", 16), "81.5\"");
  assert.equal(formatConv(inches, "decimal-ft", 16), "6.79166667'");
  assert.match(formatConv(inches, "mm", 16), /2070/);
});

test("display follows unit setting", () => {
  const ticks = ticksFromInches(16);
  assert.equal(formatTicks(ticks, { precision: 16, unit: "in-frac" }), "16\"");
  assert.equal(formatTicks(ticks, { precision: 16, unit: "ft-in-frac" }), "1'-4");
  assert.match(formatTicks(ticks, { precision: 16, unit: "decimal-in" }), /16/);
  assert.match(formatTicks(ticks, { precision: 16, unit: "decimal-ft" }), /1\.333/);
  assert.match(formatTicks(ticks, { precision: 16, unit: "mm" }), /mm/);
});

test("MM trims trailing zeros so 25 mm stays 25 mm", () => {
  assert.equal(formatConv(25 / 25.4, "mm", 16), "25 mm");
});

test("MM secondary is the inch equivalent", () => {
  assert.equal(formatSecondary(81.5, "mm", 16), "81½\"");
});

test("secondary line is the next two formats", () => {
  const line = formatSecondary(81.5, "in-frac", 16);
  assert.match(line, /6'/);
  assert.match(line, /81\.5"/);
  assert.equal(line.includes("mm"), false);
});



test("IN DEC / FT DEC keep free decimals — no sixteenth snap", () => {
  // 1.2345" is not on a 1/16" tick; must stay 1.2345 not 1.25 / 1-1/4
  assert.equal(formatConv(1.2345, "decimal-in", 16), "1.2345\"");
  assert.notEqual(formatConv(1.2345, "decimal-in", 16), "1.25\"");
  // past 4 places
  assert.equal(formatConv(1.234567, "decimal-in", 16), "1.234567\"");
  // FT DEC: 1.2345" → feet
  assert.equal(formatConv(1.2345, "decimal-ft", 16), "0.102875\'");
  // fractional modes still snap/format as fractions
  assert.equal(formatConv(1.2345, "in-frac", 16), "1¼\"");
  assert.equal(formatConv(1.25, "in-frac", 16), "1¼\"");
});

test("unit switch reformats same inches to single active unit string", () => {
  const inches = 81.5;
  assert.equal(formatConv(inches, "decimal-in", 16), "81.5\"");
  assert.equal(formatConv(inches, "decimal-ft", 16), "6.79166667\'");
  assert.equal(formatConv(inches, "in-frac", 16), "81½\"");
  // each string is single-unit (no dual · glance)
  for (const u of ["decimal-in", "decimal-ft", "in-frac", "ft-in-frac", "mm"] as const) {
    const s = formatConv(inches, u, 16);
    assert.equal(s.includes(" · "), false);
  }
});

test("short date", () => {
  const local = new Date(2026, 8, 9, 12).getTime();
  assert.equal(formatShortDate(local), "Sep 9");
});

test("compact ticks drop 0' on kerf-size lengths", () => {
  assert.equal(
    formatTicksCompact(ticksFromInches(0.125), { precision: 16, unit: "ft-in-frac" }),
    "⅛\"",
  );
  assert.equal(
    formatTicksCompact(ticksFromInches(16), { precision: 16, unit: "ft-in-frac" }),
    "1'-4",
  );
  assert.equal(
    formatTicksCompact(ticksFromInches(0.125), { precision: 16, unit: "in-frac" }),
    "⅛\"",
  );
  assert.equal(
    formatTicksCompact(ticksFromInches(16), { precision: 16, unit: "in-frac" }),
    "16\"",
  );
});

test("FT-IN fraction glyphs: vulgar where available, else super⁄sub", () => {
  assert.equal(formatConv(81.5, "ft-in-frac", 16), "6'-9½");
  assert.equal(formatConv(75.25, "ft-in-frac", 16), "6'-3¼");
  assert.equal(formatConv(8.375, "ft-in-frac", 16), "0'-8⅜");
  assert.equal(formatConv(12.3125, "ft-in-frac", 16), "1'-0⁵⁄₁₆");
  assert.equal(formatConv(12.0625, "ft-in-frac", 16), "1'-0¹⁄₁₆");
  assert.equal(formatConv(12.6875, "ft-in-frac", 16), "1'-0¹¹⁄₁₆");
  // no half-baked super-num + tall ASCII den
  assert.equal(formatConv(12.3125, "ft-in-frac", 16).includes("⁵/16"), false);
  assert.equal(formatConv(81.5, "ft-in-frac", 16).includes("¹/2"), false);
});

test("IN mode fraction glyphs: 10¼\" not 10-1/4\"", () => {
  assert.equal(formatConv(10.25, "in-frac", 16), "10¼\"");
  assert.equal(formatConv(0.5, "in-frac", 16), "½\"");
  assert.equal(formatConv(0.25, "in-frac", 16), "¼\"");
  assert.equal(formatConv(10.3125, "in-frac", 16), "10⁵⁄₁₆\"");
  assert.equal(formatConv(0.3125, "in-frac", 16), "⁵⁄₁₆\"");
  assert.equal(formatConv(36, "in-frac", 16), "36\"");
  assert.equal(formatConv(10.25, "in-frac", 16).includes("1/4"), false);
  assert.equal(formatConv(10.25, "in-frac", 16).includes("-"), false);
});

test("negative FT-IN under 1' drops leading 0' — uses signed inch-fraction", () => {
  // Bug: −0'-2 / −0'-0½ → fix: −2" / −½"
  assert.equal(formatConv(-2, "ft-in-frac", 16), "−2\"");
  assert.equal(formatConv(-0.5, "ft-in-frac", 16), "−½\"");
  assert.equal(formatConv(-8.375, "ft-in-frac", 16), "−8⅜\"");
  assert.equal(formatConv(-11.9375, "ft-in-frac", 16), "−11¹⁵⁄₁₆\"");
  // never paint −0'-…
  assert.equal(formatConv(-2, "ft-in-frac", 16).includes("0'"), false);
  assert.equal(formatConv(-0.5, "ft-in-frac", 16).includes("0'"), false);
});

test("negative FT-IN with feet ≥ 1 keeps −F'-I…", () => {
  assert.equal(formatConv(-12, "ft-in-frac", 16), "−1'-0");
  assert.equal(formatConv(-81.5, "ft-in-frac", 16), "−6'-9½");
  assert.equal(formatConv(-14, "ft-in-frac", 16), "−1'-2");
  assert.equal(formatConv(-24.25, "ft-in-frac", 16), "−2'-0¼");
});

test("positive FT-IN sub-foot still paints 0'-…", () => {
  assert.equal(formatConv(8.375, "ft-in-frac", 16), "0'-8⅜");
  assert.equal(formatConv(2, "ft-in-frac", 16), "0'-2");
  assert.equal(formatConv(0.5, "ft-in-frac", 16), "0'-0½");
});

test("negatives consistent across all five display modes", () => {
  const cases: { inches: number; mode: "in-frac" | "ft-in-frac" | "decimal-in" | "decimal-ft" | "mm"; expect: string | RegExp }[] = [
    { inches: -2, mode: "in-frac", expect: "−2\"" },
    { inches: -0.5, mode: "in-frac", expect: "−½\"" },
    { inches: -81.5, mode: "in-frac", expect: "−81½\"" },
    { inches: -2, mode: "ft-in-frac", expect: "−2\"" },
    { inches: -0.5, mode: "ft-in-frac", expect: "−½\"" },
    { inches: -81.5, mode: "ft-in-frac", expect: "−6'-9½" },
    { inches: -12, mode: "ft-in-frac", expect: "−1'-0" },
    { inches: -2, mode: "decimal-in", expect: "−2\"" },
    { inches: -0.5, mode: "decimal-in", expect: "−0.5\"" },
    { inches: -81.5, mode: "decimal-in", expect: "−81.5\"" },
    { inches: -2, mode: "decimal-ft", expect: "−0.16666667'" },
    { inches: -12, mode: "decimal-ft", expect: "−1'" },
    { inches: -81.5, mode: "decimal-ft", expect: "−6.79166667'" },
    { inches: -1, mode: "mm", expect: "−25.4 mm" },
    { inches: -2, mode: "mm", expect: /−50\.8 mm/ },
  ];
  for (const c of cases) {
    const got = formatConv(c.inches, c.mode, 16);
    if (c.expect instanceof RegExp) {
      assert.match(got, c.expect, `${c.mode} ${c.inches}`);
    } else {
      assert.equal(got, c.expect, `${c.mode} ${c.inches}`);
    }
  }
});

test("−42.75 mm screenshot: IN/FT-IN are −1¹¹⁄₁₆\" not −0'-…", () => {
  const inches = -42.75 / 25.4;
  assert.equal(formatConv(inches, "mm", 16), "−42.75 mm");
  assert.equal(formatConv(inches, "in-frac", 16), "−1¹¹⁄₁₆\"");
  assert.equal(formatConv(inches, "ft-in-frac", 16), "−1¹¹⁄₁₆\"");
  assert.equal(formatConv(inches, "ft-in-frac", 16).includes("0'"), false);
  assert.equal(formatConv(8.375, "ft-in-frac", 16), "0'-8⅜");
});

test("a stored length never prints rounded: finer fraction when needed", () => {
  const opts = { precision: 16 as const, unit: "in-frac" as const };
  // 81 13/32" is 5210 ticks (64ths)
  assert.equal(formatTicks(5210, opts), '81¹³⁄₃₂"');
  // lands on a sixteenth: unchanged
  assert.equal(formatTicks(5216, opts), '81½"');
  // an odd 64th still prints exactly
  assert.equal(formatTicks(3, opts), '³⁄₆₄"');
  assert.equal(exactPrecision(5210, 16), 32);
  assert.equal(exactPrecision(5216, 4), 4);
  assert.equal(exactPrecision(5210, 32), 32);
});
