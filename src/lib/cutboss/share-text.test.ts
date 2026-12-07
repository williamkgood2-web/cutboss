import assert from "node:assert/strict";
import { test } from "node:test";
import { makeDefaultJob, makeSheetMaterial, makeStickMaterial } from "./defaults.ts";
import { jobShareText, sheetProcedureText, stickProcedureText } from "./share-text.ts";
import { ticksFromInches } from "./units.ts";

test("stick procedure uses STICK blocks", () => {
  const mat = makeStickMaterial({ name: "casing" });
  const text = stickProcedureText(mat, {
    ok: true,
    mode: "by-room",
    sticks: [
      {
        id: "s1",
        index: 1,
        source: "stock",
        stockLengthTicks: ticksFromInches(192),
        stockLabel: "16'",
        cuts: [
          {
            id: "c1",
            partId: "p",
            label: "DR1 L jamb",
            lengthTicks: ticksFromInches(81.5),
            group: "DR1",
            pairKey: "",
            fromLeftTicks: 0,
            done: false,
          },
        ],
        leftoverTicks: ticksFromInches(28.875),
        leftoverKeep: true,
        leftoverTag: "DR2 leftover, 28-7/8, paint",
        mixedRooms: false,
      },
    ],
    unplaced: [],
    buy: [{ lengthTicks: ticksFromInches(192), qty: 1 }],
    yieldPct: 80,
    leftoverTicks: ticksFromInches(28.875),
    usedOffcutIds: [],
  });
  assert.match(text, /STICK 1  16'/);
  assert.match(text, /DR1 L jamb  81½/);
  assert.match(text, /leftover  28⅞"  KEEP/);
});

test("sheet procedure uses SHEET / RIP / X blocks", () => {
  const mat = makeSheetMaterial({ name: "3/4 birch ply", thicknessLabel: "3/4" });
  const text = sheetProcedureText(mat, {
    ok: true,
    mode: "by-sheet",
    sheets: [
      {
        id: "h1",
        index: 1,
        source: "stock",
        widthTicks: ticksFromInches(48),
        lengthTicks: ticksFromInches(96),
        stockLabel: "48 x 96",
        ripAlong: "length",
        strips: [
          {
            id: "r1",
            index: 1,
            widthTicks: ticksFromInches(24.75),
            alongTicks: ticksFromInches(96),
            offFactoryEdge: true,
            ripDone: false,
            cuts: [
              {
                id: "x1",
                partId: "p",
                label: "cab side",
                alongTicks: ticksFromInches(81.5),
                fromEndTicks: 0,
                group: "",
                pairKey: "",
                done: false,
              },
            ],
            leftover: {
              widthTicks: ticksFromInches(14.5),
              lengthTicks: ticksFromInches(24.75),
              keep: true,
              tag: "14-1/2 × 24-3/4, stain",
            },
          },
        ],
        leftoverBand: {
          widthTicks: ticksFromInches(0.5),
          lengthTicks: ticksFromInches(96),
          keep: false,
          tag: "0-1/2 × 96, stain",
        },
      },
    ],
    unplaced: [],
    buy: [{ widthTicks: ticksFromInches(48), lengthTicks: ticksFromInches(96), qty: 2 }],
    yieldPct: 61.1,
    usedOffcutIds: [],
  });
  assert.match(text, /SHEET 1 — 3\/4 birch ply  48 x 96/);
  assert.match(text, /RIP 1/);
  assert.match(text, /24¾"  off factory long edge/);
  assert.match(text, /X1/);
  assert.match(text, /cab side  81½/);
  assert.match(text, /leftover strip  14½" × 24¾"  KEEP/);
});

test("job share concatenates sequenced materials", () => {
  const job = makeDefaultJob();
  job.name = "Hall";
  job.stickMaterials[0]!.lastSequence = {
    ok: true,
    mode: "by-room",
    sticks: [
      {
        id: "s1",
        index: 1,
        source: "stock",
        stockLengthTicks: ticksFromInches(192),
        stockLabel: "16'",
        cuts: [
          {
            id: "c1",
            partId: "p",
            label: "head",
            lengthTicks: ticksFromInches(36),
            group: "",
            pairKey: "",
            fromLeftTicks: 0,
            done: false,
          },
        ],
        leftoverTicks: 0,
        leftoverKeep: false,
        leftoverTag: "",
        mixedRooms: false,
      },
    ],
    unplaced: [],
    buy: [],
    yieldPct: 20,
    leftoverTicks: 0,
    usedOffcutIds: [],
  };
  const text = jobShareText(job);
  assert.match(text, /CutBoss  Hall/);
  assert.match(text, /STICK 1/);
});
