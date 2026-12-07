import assert from "node:assert/strict";
import { test } from "node:test";
import {
  parsePastedSheetLines,
  parsePastedStickLines,
  readPastedSheetLines,
  readPastedStickLines,
  unwrapPastedLine,
} from "./paste-parts.ts";
import { photoPrompt, photoPromptExamples } from "./photo-prompt.ts";
import type { UnitDisplay } from "./types.ts";
import { ticksFromInches } from "./units.ts";

const UNITS: UnitDisplay[] = ["in-frac", "ft-in-frac", "decimal-in", "decimal-ft", "mm"];

/* ---------- the prompt and the reader agree ---------- */

test("every example line in the Sticks prompt is read as the prompt means it, in every unit setting", () => {
  for (const unit of UNITS) {
    const lines = readPastedStickLines(photoPromptExamples("sticks", unit).map((e) => e.line).join("\n"), unit);
    const want = photoPromptExamples("sticks", unit);
    assert.equal(lines.length, want.length, unit);
    lines.forEach((got, i) => {
      assert.ok(got.part, `${unit}: ${want[i]!.line}`);
      assert.equal(got.part!.qty, want[i]!.qty, `${unit}: ${want[i]!.line}`);
      assert.equal(got.part!.lengthTicks, ticksFromInches(want[i]!.sizesIn[0]!), `${unit}: ${want[i]!.line}`);
      assert.equal(got.part!.label, want[i]!.label, `${unit}: ${want[i]!.line}`);
      assert.equal(got.unsure, want[i]!.line.includes("?"), `${unit}: ${want[i]!.line}`);
    });
  }
});

test("every example line in the Sheets prompt is read as the prompt means it, in every unit setting", () => {
  for (const unit of UNITS) {
    const want = photoPromptExamples("sheets", unit);
    const lines = readPastedSheetLines(want.map((e) => e.line).join("\n"), unit);
    assert.equal(lines.length, want.length, unit);
    lines.forEach((got, i) => {
      assert.ok(got.part, `${unit}: ${want[i]!.line}`);
      assert.equal(got.part!.qty, want[i]!.qty);
      assert.equal(got.part!.widthTicks, ticksFromInches(want[i]!.sizesIn[0]!), `${unit}: ${want[i]!.line}`);
      assert.equal(got.part!.lengthTicks, ticksFromInches(want[i]!.sizesIn[1]!), `${unit}: ${want[i]!.line}`);
      assert.equal(got.part!.label, want[i]!.label);
      assert.equal(got.part!.grain, want[i]!.line.includes("grain-across") ? "across" : "with-sheet");
    });
  }
});

test("the prompt carries its example lines and asks for a ? on an unsure number", () => {
  for (const kind of ["sticks", "sheets"] as const) {
    for (const unit of UNITS) {
      const prompt = photoPrompt(kind, unit);
      for (const e of photoPromptExamples(kind, unit)) assert.ok(prompt.includes(e.line), e.line);
      assert.match(prompt, /put a \? at the end of that line/);
      assert.match(prompt, /one code block/);
    }
  }
  assert.match(photoPrompt("sticks", "in-frac"), /QTY @ LENGTH LABEL/);
  assert.match(photoPrompt("sheets", "in-frac"), /QTY @ WIDTH x LENGTH LABEL/);
  assert.match(photoPrompt("sticks", "mm"), /treat the number as millimetres/);
  assert.match(photoPrompt("sticks", "in-frac"), /treat the number as inches/);
});

/* ---------- what an AI app wraps around its answer ---------- */

test("an AI answer pastes in: opening sentence, code block marks and closing note are ignored", () => {
  const answer = [
    "Here is your cut list:",
    "",
    "```",
    '2 @ 81 1/2" DR1 leg',
    '1 @ 32 1/4" DR1 head',
    "```",
    "",
    "Let me know if anything looks off!",
  ].join("\n");
  const out = parsePastedStickLines(answer);
  assert.deepEqual(out.errors, []);
  assert.deepEqual(
    out.parts.map((p) => [p.qty, p.lengthTicks, p.label]),
    [
      [2, ticksFromInches(81.5), "DR1 leg"],
      [1, ticksFromInches(32.25), "DR1 head"],
    ],
  );
});

test("bullets, list numbers and bold marks come off; the list is not changed", () => {
  assert.equal(unwrapPastedLine("- 2 @ 81 1/2 leg"), "2 @ 81 1/2 leg");
  assert.equal(unwrapPastedLine("* 2 @ 81 1/2 leg"), "2 @ 81 1/2 leg");
  assert.equal(unwrapPastedLine("• 2 @ 81 1/2 leg"), "2 @ 81 1/2 leg");
  assert.equal(unwrapPastedLine("3. 2 @ 81 1/2 leg"), "2 @ 81 1/2 leg");
  assert.equal(unwrapPastedLine("3) 2 @ 81 1/2 leg"), "2 @ 81 1/2 leg");
  assert.equal(unwrapPastedLine("**2 @ 81 1/2 leg**"), "2 @ 81 1/2 leg");
  assert.equal(unwrapPastedLine("`2 @ 81 1/2 leg`"), "2 @ 81 1/2 leg");
  assert.equal(unwrapPastedLine("```text"), "");
  // A decimal size is not a list number.
  assert.equal(unwrapPastedLine("24.75 x 81.5 side"), "24.75 x 81.5 side");
  assert.equal(unwrapPastedLine("81.5 leg"), "81.5 leg");

  const out = parsePastedSheetLines("1. 2 @ 24 3/4 x 81 1/2 cab side\n2. 4 @ 11 1/4 x 35 1/2 shelf");
  assert.deepEqual(out.errors, []);
  assert.deepEqual(out.parts.map((p) => p.qty), [2, 4]);
});

test('a "?" marks the line as unsure and is not part of the part', () => {
  const [line] = readPastedStickLines('2 @ 81 1/2" DR1 leg ?');
  assert.equal(line!.unsure, true);
  assert.equal(line!.part!.label, "DR1 leg");
  assert.equal(line!.part!.lengthTicks, ticksFromInches(81.5));
  assert.equal(line!.raw, '2 @ 81 1/2" DR1 leg ?', "the line is kept as pasted for the review step");

  const [sure] = readPastedStickLines('2 @ 81 1/2" DR1 leg');
  assert.equal(sure!.unsure, false);

  const [sheet] = readPastedSheetLines('1 @ 14" x 30"? panel');
  assert.equal(sheet!.unsure, true);
  assert.equal(sheet!.part!.lengthTicks, ticksFromInches(30));
});

test("a line that cannot be read is kept with its reason and line number, not dropped", () => {
  const lines = readPastedSheetLines("2 @ 24 3/4 x 81 1/2 side\n\n4 @ 11 1/4 by 35 1/2 shelf\nKitchen uppers");
  assert.equal(lines.length, 2, "the heading with no number is left out");
  assert.equal(lines[1]!.line, 3);
  assert.equal(lines[1]!.part, null);
  assert.equal(lines[1]!.error, "need width × length.");
  assert.equal(lines[1]!.raw, "4 @ 11 1/4 by 35 1/2 shelf");
});

/* ---------- counts written other ways ---------- */

test("a count in brackets, with pcs, or before the name is read as the count", () => {
  const read = (text: string) => {
    const p = parsePastedStickLines(text).parts[0]!;
    return [p.qty, p.lengthTicks / ticksFromInches(1), p.label];
  };
  assert.deepEqual(read('(2) 81-1/2" leg'), [2, 81.5, "leg"]);
  assert.deepEqual(read("2 pcs 81 1/2 leg"), [2, 81.5, "leg"]);
  assert.deepEqual(read("2 ea @ 81 1/2 leg"), [2, 81.5, "leg"]);
  // This one used to come in as a single 2" part called 'legs @ 6'-9 1/2"'.
  assert.deepEqual(read("2 legs @ 6'-9 1/2\""), [2, 81.5, "legs"]);
  // The forms that already worked still do.
  assert.deepEqual(read("2 @ 81 1/2 DR1 leg"), [2, 81.5, "DR1 leg"]);
  assert.deepEqual(read("2 81 1/2 leg"), [2, 81.5, "leg"]);
  assert.deepEqual(read("81 1/2 leg"), [1, 81.5, "leg"]);

  const sheet = parsePastedSheetLines("(2) 24 3/4 X 81 1/2 cab side\n2 pcs 24-3/4 x 81-1/2 cab side");
  assert.deepEqual(sheet.errors, []);
  assert.deepEqual(
    sheet.parts.map((p) => [p.qty, p.widthTicks, p.lengthTicks, p.label]),
    [
      [2, ticksFromInches(24.75), ticksFromInches(81.5), "cab side"],
      [2, ticksFromInches(24.75), ticksFromInches(81.5), "cab side"],
    ],
  );
});
