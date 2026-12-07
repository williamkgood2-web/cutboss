import { writeFileSync, mkdirSync } from "node:fs";
import { makeDefaultJob, makeSheetMaterial, makeStickMaterial, DEFAULT_SETTINGS } from "../src/lib/cutboss/defaults.ts";
import { ticksFromInches, TICK } from "../src/lib/cutboss/units.ts";
import { sequenceSheets } from "../src/lib/optimize/sheets.ts";
import { sequenceSticks } from "../src/lib/optimize/sticks.ts";
import { newId } from "../src/lib/cutboss/ids.ts";
import type { Job, Settings } from "../src/lib/cutboss/types.ts";

function partSheet(
  label: string,
  wIn: number,
  lIn: number,
  qty: number,
  grain: "with-sheet" | "across" | "dont-care",
  group: string,
) {
  return {
    id: newId("shtpt"),
    label,
    widthTicks: ticksFromInches(wIn),
    lengthTicks: ticksFromInches(lIn),
    qty,
    group,
    pairKey: "",
    grain,
  };
}

function partStick(label: string, lenIn: number, qty: number, group: string, pairKey = "") {
  return {
    id: newId("stkpt"),
    label,
    lengthTicks: ticksFromInches(lenIn),
    qty,
    group,
    pairKey,
  };
}

const settings: Settings = {
  ...DEFAULT_SETTINGS,
  sheetsSequence: "by-rip-width",
  sticksSequence: "by-room",
  pro: true,
};

const sheet = makeSheetMaterial({
  name: "3/4 birch ply",
  thicknessLabel: "3/4",
  grade: "stain",
  kerfTicks: TICK.eighth,
  grainDefault: "with-sheet",
  grainAlong: "length",
  stockSheets: [
    { widthTicks: ticksFromInches(48), lengthTicks: ticksFromInches(96), qty: 4 },
  ],
  parts: [
    partSheet("L gable", 23.75, 34.5, 2, "with-sheet", "Base-1"),
    partSheet("R gable", 23.75, 34.5, 2, "with-sheet", "Base-1"),
    partSheet("Bottom", 23.75, 22.5, 2, "dont-care", "Base-1"),
    partSheet("Back", 34.5, 22.5, 2, "dont-care", "Base-1"),
    partSheet("Shelf", 22.5, 22.25, 4, "dont-care", "Base-1"),
    partSheet("Door", 14.875, 30.5, 4, "with-sheet", "Doors"),
    partSheet("Up gable", 11.75, 30, 2, "with-sheet", "Upper-1"),
    partSheet("Up bottom", 11.75, 22.5, 1, "dont-care", "Upper-1"),
    partSheet("Up top", 11.75, 22.5, 1, "dont-care", "Upper-1"),
    partSheet("Up shelf", 11.5, 22.25, 2, "dont-care", "Upper-1"),
  ],
});

const stick = makeStickMaterial({
  name: "3-1/4 colonial casing, paint",
  grade: "paint",
  kerfTicks: TICK.eighth,
  stockLengths: [
    { lengthTicks: ticksFromInches(96), qty: 0 },
    { lengthTicks: ticksFromInches(144), qty: 6 },
    { lengthTicks: ticksFromInches(192), qty: 2 },
  ],
  parts: [
    partStick("DR1 L leg", 81.5, 1, "Door-1", "DR1"),
    partStick("DR1 R leg", 81.5, 1, "Door-1", "DR1"),
    partStick("DR1 head", 32.25, 1, "Door-1", "DR1"),
    partStick("DR2 L leg", 81.5, 1, "Door-2", "DR2"),
    partStick("DR2 R leg", 81.5, 1, "Door-2", "DR2"),
    partStick("DR2 head", 36, 1, "Door-2", "DR2"),
    partStick("Base shoe run", 96, 3, "Base"),
  ],
});

const job: Job = {
  ...makeDefaultJob(),
  id: "job-mock-millwork",
  name: "Mock Millwork QA 2026-09-11",
  stickMaterials: [stick],
  sheetMaterials: [sheet],
  activeStickMaterialId: stick.id,
  activeSheetMaterialId: sheet.id,
};

const sheetResult = sequenceSheets(job, settings, { vault: [] });
const stickResult = sequenceSticks(job, settings, { vault: [] });

const report = {
  job: job.name,
  settings: {
    sheetsSequence: settings.sheetsSequence,
    sticksSequence: settings.sticksSequence,
    kerfIn: 0.125,
  },
  sheets: {
    ok: sheetResult.ok,
    reason: sheetResult.reason ?? null,
    yieldPct: sheetResult.yieldPct,
    sheetCount: sheetResult.sheets.length,
    buy: sheetResult.buy.map((b) => ({
      qty: b.qty,
      wIn: b.widthTicks / 16,
      lIn: b.lengthTicks / 16,
    })),
    unplaced: sheetResult.unplaced,
    mode: sheetResult.mode,
    sheetsDetail: sheetResult.sheets.map((sh) => ({
      index: sh.index,
      stockLabel: sh.stockLabel,
      strips: sh.strips.map((st) => ({
        ripIn: st.widthTicks / 16,
        cuts: st.cuts.map((c) => ({ label: c.label, alongIn: c.alongTicks / 16 })),
      })),
    })),
  },
  sticks: {
    ok: stickResult.ok,
    reason: stickResult.reason ?? null,
    yieldPct: stickResult.yieldPct,
    stickCount: stickResult.sticks.length,
    buy: stickResult.buy.map((b) => ({
      qty: b.qty,
      lenIn: b.lengthTicks / 16,
    })),
    unplaced: stickResult.unplaced,
    mode: stickResult.mode,
    sticksDetail: stickResult.sticks.map((s) => ({
      stockIn: s.stockLengthTicks / 16,
      pieces: s.cuts.map((c) => ({ label: c.label, lenIn: c.lengthTicks / 16, group: c.group })),
      leftoverIn: s.leftoverTicks / 16,
    })),
  },
};

mkdirSync("/workspace/cutboss-qa/mock-job-2026-09-11", { recursive: true });
writeFileSync("/workspace/cutboss-qa/mock-job-2026-09-11/result.json", JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
