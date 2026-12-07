import assert from "node:assert/strict";
import { test } from "node:test";
import { ticksFromInches as t } from "../cutboss/units.ts";
import { planRun, scribeFiller, splitFillers, type RunBox } from "./run.ts";

const SIXTEENTH = t(1 / 16);
let n = 0;
const box = (inches: number, qty = 1): RunBox => ({ id: `b${++n}`, label: "", widthTicks: t(inches), qty });

test("wall minus boxes, split evenly across two fillers", () => {
  // 123" wall, 36 + 30 + 24 + 30 = 120" of boxes, 3" left, 1 1/2" each end
  const out = planRun({ wallTicks: t(123), boxes: [box(36), box(30, 2), box(24)], fillers: 2 }, SIXTEENTH);
  assert.equal(out.status, "ok");
  assert.equal(out.boxCount, 4);
  assert.equal(out.boxesTicks, t(120));
  assert.equal(out.remainderTicks, t(3));
  assert.deepEqual(out.fillerTicks, [t(1.5), t(1.5)]);
  assert.equal(out.even, true);
});

test("an uneven leftover gives saw-settable widths that still add up", () => {
  // 3 1/16" across two fillers in sixteenths: 1 9/16" and 1 1/2"
  const out = planRun({ wallTicks: t(123 + 1 / 16), boxes: [box(120)], fillers: 2 }, SIXTEENTH);
  assert.deepEqual(out.fillerTicks, [t(1 + 9 / 16), t(1.5)]);
  assert.equal(out.even, false);
  assert.equal(out.fillerTicks.reduce((a, b) => a + b, 0), out.remainderTicks);
});

test("three fillers share an awkward leftover exactly", () => {
  const widths = splitFillers(t(4 + 5 / 16), 3, SIXTEENTH);
  assert.equal(widths.length, 3);
  assert.equal(widths.reduce((a, b) => a + b, 0), t(4 + 5 / 16));
  // no two differ by more than one sixteenth
  assert.ok(widths[0]! - widths[2]! <= SIXTEENTH);
  for (const w of widths) assert.equal(w % SIXTEENTH, 0);
});

test("a leftover in 32nds stays exact when working in sixteenths", () => {
  const widths = splitFillers(t(3 + 1 / 32), 2, SIXTEENTH);
  assert.equal(widths.reduce((a, b) => a + b, 0), t(3 + 1 / 32));
  assert.deepEqual(widths, [t(1.5 + 1 / 32), t(1.5)]);
});

test("boxes wider than the wall are reported, not split", () => {
  const out = planRun({ wallTicks: t(100), boxes: [box(36, 3)], fillers: 2 }, SIXTEENTH);
  assert.equal(out.status, "over");
  assert.equal(out.remainderTicks, t(-8));
  assert.deepEqual(out.fillerTicks, []);
});

test("an exact fit leaves nothing for fillers", () => {
  const out = planRun({ wallTicks: t(96), boxes: [box(24, 4)], fillers: 2 }, SIXTEENTH);
  assert.equal(out.status, "ok");
  assert.equal(out.remainderTicks, 0);
  assert.deepEqual(out.fillerTicks, []);
});

test("no wall width yet", () => {
  const out = planRun({ wallTicks: 0, boxes: [box(30)], fillers: 2 }, SIXTEENTH);
  assert.equal(out.status, "empty");
  assert.equal(out.boxesTicks, t(30));
});

test("no fillers: the leftover is reported and nothing is split", () => {
  const out = planRun({ wallTicks: t(100), boxes: [box(96)], fillers: 0 }, SIXTEENTH);
  assert.equal(out.remainderTicks, t(4));
  assert.deepEqual(out.fillerTicks, []);
});

test("blank rows and zero quantities are ignored", () => {
  const out = planRun({ wallTicks: t(60), boxes: [box(30), box(0), box(24, 0)], fillers: 1 }, SIXTEENTH);
  assert.equal(out.boxCount, 1);
  assert.deepEqual(out.fillerTicks, [t(30)]);
});

test("scribe: rip to the widest gap plus the allowance", () => {
  // wall leans: 1 1/2" at the top, 1 3/8" in the middle, 1 1/4" at the bottom
  const out = scribeFiller({ topTicks: t(1.5), middleTicks: t(1.375), bottomTicks: t(1.25), allowanceTicks: t(0.25) });
  assert.equal(out.ready, true);
  assert.equal(out.ripTicks, t(1.75));
  assert.equal(out.widestAt, "top");
  assert.equal(out.taperTicks, t(0.25));
  assert.deepEqual(
    out.readings.map((r) => [r.point, r.takeOffTicks]),
    [
      ["top", t(0.25)],
      ["middle", t(0.375)],
      ["bottom", t(0.5)],
    ],
  );
});

test("scribe: the middle reading is optional", () => {
  const out = scribeFiller({ topTicks: t(2), middleTicks: 0, bottomTicks: t(2.125), allowanceTicks: 0 });
  assert.equal(out.readings.length, 2);
  assert.equal(out.ripTicks, t(2.125));
  assert.equal(out.widestAt, "bottom");
  assert.equal(out.taperTicks, t(0.125));
});

test("scribe: nothing entered yet", () => {
  const out = scribeFiller({ topTicks: 0, middleTicks: 0, bottomTicks: 0, allowanceTicks: t(0.25) });
  assert.equal(out.ready, false);
  assert.equal(out.readings.length, 0);
});
