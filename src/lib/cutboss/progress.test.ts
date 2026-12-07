import assert from "node:assert/strict";
import { test } from "node:test";
import { formatCutProgress, sheetCutProgress, stickCutProgress } from "./progress.ts";
import type { SequencedSheet, SequencedStick, SheetSequenceResult, StickSequenceResult } from "./types.ts";

test("stick progress counts checked cuts", () => {
  const stick: SequencedStick = {
    id: "s1",
    index: 1,
    source: "stock",
    stockLengthTicks: 192 * 16,
    stockLabel: "16'",
    cuts: [
      { id: "c1", partId: "p", label: "a", lengthTicks: 100, group: "", pairKey: "", fromLeftTicks: 0, done: true },
      { id: "c2", partId: "p", label: "b", lengthTicks: 100, group: "", pairKey: "", fromLeftTicks: 100, done: false },
    ],
    leftoverTicks: 0,
    leftoverKeep: false,
    leftoverTag: "",
    mixedRooms: false,
  };
  const result: StickSequenceResult = {
    ok: true,
    mode: "by-room",
    sticks: [stick],
    unplaced: [],
    buy: [],
    yieldPct: 50,
    leftoverTicks: 0,
    usedOffcutIds: [],
  };
  assert.deepEqual(stickCutProgress(result), { done: 1, total: 2 });
  assert.equal(formatCutProgress({ done: 1, total: 2 }), "1 / 2 cuts");
});

test("sheet progress counts rips and crosscuts", () => {
  const sheet: SequencedSheet = {
    id: "h1",
    index: 1,
    source: "stock",
    widthTicks: 48 * 16,
    lengthTicks: 96 * 16,
    stockLabel: "48 x 96",
    ripAlong: "length",
    strips: [
      {
        id: "r1",
        index: 1,
        widthTicks: 24 * 16,
        alongTicks: 96 * 16,
        offFactoryEdge: true,
        ripDone: true,
        cuts: [
          { id: "x1", partId: "p", label: "cab", alongTicks: 80 * 16, fromEndTicks: 0, group: "", pairKey: "", done: true },
        ],
        leftover: null,
      },
    ],
    leftoverBand: null,
  };
  const result: SheetSequenceResult = {
    ok: true,
    mode: "by-sheet",
    sheets: [sheet],
    unplaced: [],
    buy: [],
    yieldPct: 50,
    usedOffcutIds: [],
  };
  assert.deepEqual(sheetCutProgress(result), { done: 2, total: 2 });
});
