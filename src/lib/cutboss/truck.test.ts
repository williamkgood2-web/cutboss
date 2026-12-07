import assert from "node:assert/strict";
import { test } from "node:test";
import { DEFAULT_SETTINGS, makeDefaultJob, makeSheetMaterial, makeStickMaterial } from "./defaults.ts";
import { normalizeSheetMaterial, normalizeStickMaterial } from "./migrate.ts";
import { sheetProcedureText, stickProcedureText } from "./share-text.ts";
import { sheetTruckList, stickTruckList, stockOriginLabel } from "./truck.ts";
import type { SheetPart, StickPart } from "./types.ts";
import { ticksFromInches } from "./units.ts";
import { sequenceSheets } from "../optimize/sheets.ts";
import { sequenceSticks } from "../optimize/sticks.ts";

const FT = (ft: number) => ticksFromInches(ft * 12);

function stickPart(id: string, lengthIn: number, qty: number, group: string): StickPart {
  return { id, label: `${group} ${id}`, qty, lengthTicks: ticksFromInches(lengthIn), group, pairKey: "", done: false };
}

/** Two doors with two 16-footers on the truck: two truck sticks, one 8' to buy. */
function stickPlan() {
  const material = makeStickMaterial({
    id: "mat",
    name: "casing",
    kerfTicks: ticksFromInches(0.125),
    endTrimTicks: 0,
    stockLengths: [8, 10, 12, 16].map((ft) => ({ lengthTicks: FT(ft), qty: ft === 16 ? 2 : 0 })),
    parts: [
      stickPart("leg1", 81.5, 2, "DR1"),
      stickPart("head1", 32.25, 1, "DR1"),
      stickPart("leg2", 81.5, 2, "DR2"),
      stickPart("head2", 32.25, 1, "DR2"),
    ],
  });
  const job = makeDefaultJob();
  job.stickMaterials = [material];
  job.activeStickMaterialId = material.id;
  const result = sequenceSticks(job, { ...DEFAULT_SETTINGS, sticksSequence: "by-room" });
  return { material, result };
}

/** Four cabinet sides with one 4x8 on the truck: one truck sheet, three to buy. */
function sheetPlan() {
  const side: SheetPart = {
    id: "side",
    label: "cab side",
    qty: 4,
    widthTicks: ticksFromInches(24.75),
    lengthTicks: ticksFromInches(81.5),
    grain: "with-sheet",
    group: "",
    pairKey: "",
    done: false,
  };
  const material = makeSheetMaterial({
    id: "mat",
    kerfTicks: ticksFromInches(0.125),
    edgeTrimTicks: 0,
    stockSheets: [{ widthTicks: ticksFromInches(48), lengthTicks: ticksFromInches(96), qty: 1 }],
    parts: [side],
  });
  const job = makeDefaultJob();
  job.sheetMaterials = [material];
  job.activeSheetMaterialId = material.id;
  const result = sequenceSheets(job, { ...DEFAULT_SETTINGS, sheetsSequence: "by-sheet" });
  return { material, result };
}

test("origin label: truck, buy, and nothing for a leftover or an old plan", () => {
  assert.equal(stockOriginLabel({ source: "stock", fromTruck: true }), "on truck");
  assert.equal(stockOriginLabel({ source: "stock", fromTruck: false }), "buy");
  assert.equal(stockOriginLabel({ source: "offcut" }), "");
  assert.equal(stockOriginLabel({ source: "stock" }), "", "a plan saved before 2026-12-07");
});

test("truck list counts the truck sticks and sheets in a plan", () => {
  assert.deepEqual(stickTruckList(stickPlan().result.sticks), [{ lengthTicks: FT(16), qty: 2 }]);
  assert.deepEqual(sheetTruckList(sheetPlan().result.sheets), [
    { widthTicks: ticksFromInches(48), lengthTicks: ticksFromInches(96), qty: 1 },
  ]);
});

test("shared text says what comes off the truck and what to buy", () => {
  const sticks = stickPlan();
  const stickText = stickProcedureText(sticks.material, sticks.result);
  assert.match(stickText, /^From truck 2 × 16'$/m);
  assert.match(stickText, /^Buy 1 × 8'$/m);
  assert.match(stickText, /^STICK 1  16'  on truck$/m);
  assert.match(stickText, /^STICK 3  8'  buy$/m);

  const sheets = sheetPlan();
  const sheetText = sheetProcedureText(sheets.material, sheets.result);
  assert.match(sheetText, /^From truck 1 × 48×96$/m);
  assert.match(sheetText, /^Buy 3 × 48×96$/m);
  assert.match(sheetText, /^SHEET 1 .* on truck$/m);
  assert.match(sheetText, /^SHEET 2 .* buy$/m);
});

test("a saved plan keeps its truck and buy labels when the app loads it again", () => {
  const sticks = stickPlan();
  const savedStick = JSON.parse(JSON.stringify({ ...sticks.material, lastSequence: sticks.result }));
  const loadedStick = normalizeStickMaterial(savedStick).lastSequence!;
  assert.deepEqual(
    loadedStick.sticks.map((s) => s.fromTruck),
    sticks.result.sticks.map((s) => s.fromTruck),
  );
  assert.deepEqual(loadedStick.buy, sticks.result.buy);

  const sheets = sheetPlan();
  const savedSheet = JSON.parse(JSON.stringify({ ...sheets.material, lastSequence: sheets.result }));
  const loadedSheet = normalizeSheetMaterial(savedSheet).lastSequence!;
  assert.deepEqual(
    loadedSheet.sheets.map((s) => s.fromTruck),
    [true, false, false, false],
  );
});

test("a plan saved before the truck-first rule still loads, with no label", () => {
  // What the app wrote before 2026-12-07: the same plan without fromTruck on any stick or sheet.
  const sticks = stickPlan();
  const oldStick = JSON.parse(JSON.stringify({ ...sticks.material, lastSequence: sticks.result }));
  for (const s of oldStick.lastSequence.sticks) delete s.fromTruck;
  const loadedStick = normalizeStickMaterial(oldStick);
  assert.ok(loadedStick.lastSequence);
  assert.equal(loadedStick.lastSequence!.sticks.length, sticks.result.sticks.length);
  assert.ok(loadedStick.lastSequence!.sticks.every((s) => s.fromTruck === undefined));
  assert.deepEqual(loadedStick.lastSequence!.buy, sticks.result.buy, "its buy list is untouched");
  const stickText = stickProcedureText(loadedStick, loadedStick.lastSequence!);
  assert.match(stickText, /^STICK 1  16'$/m, "no label is guessed");
  assert.doesNotMatch(stickText, /From truck/);

  const sheets = sheetPlan();
  const oldSheet = JSON.parse(JSON.stringify({ ...sheets.material, lastSequence: sheets.result }));
  for (const s of oldSheet.lastSequence.sheets) delete s.fromTruck;
  const loadedSheet = normalizeSheetMaterial(oldSheet);
  assert.equal(loadedSheet.lastSequence!.sheets.length, 4);
  assert.ok(loadedSheet.lastSequence!.sheets.every((s) => s.fromTruck === undefined));
  assert.doesNotMatch(sheetProcedureText(loadedSheet, loadedSheet.lastSequence!), /on truck|From truck/);
});
