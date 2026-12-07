import assert from "node:assert/strict";
import { test } from "node:test";
import { migratePersisted, scaleLegacyTicks } from "./migrate.ts";
import { inchesFromTicks, ticksFromInches } from "./units.ts";

test("v1 job lands as materials[] with parts on the material", () => {
  const out = migratePersisted(
    {
      settings: { precision: 16, leftoverKeepIn: 12, kerfIn: 0.125, theme: "dark" },
      jobs: [
        {
          id: "job-1",
          name: "Hall",
          createdAt: 1,
          updatedAt: 2,
          stickMaterial: { name: "Casing", stockLengthIn: 192 },
          sheetMaterial: { name: "Ply", widthIn: 48, heightIn: 96, grainAlong: "height" },
          stickParts: [
            { id: "p1", label: "DR1 L", lengthIn: 81.5, qty: 2, room: "DR1", checked: false },
          ],
          sheetParts: [],
          stickSequence: null,
          sheetSequence: null,
        },
      ],
      activeJobId: "job-1",
      offcuts: [
        {
          id: "o1",
          kind: "stick",
          materialName: "Casing",
          lengthIn: 28,
          jobId: "job-1",
          kept: true,
        },
      ],
    },
    1,
  );

  assert.equal(out.jobs.length, 1);
  const job = out.jobs[0]!;
  assert.equal(job.stickMaterials.length, 1);
  assert.equal(job.stickMaterials[0]!.parts.length, 1);
  assert.equal(job.stickMaterials[0]!.parts[0]!.group, "DR1");
  assert.equal(inchesFromTicks(job.stickMaterials[0]!.parts[0]!.lengthTicks), 81.5);
  assert.equal(job.sheetMaterials[0]!.name, "Ply");
  assert.equal(out.settings.leftoverKeepStickTicks, ticksFromInches(12));
  assert.equal(out.settings.leftoverKeepSheetTicks, ticksFromInches(6));
  assert.equal(job.offcuts.length, 1);
  assert.equal(job.offcuts[0]!.keep, true);
  assert.equal(job.offcuts[0]!.sourceJobId, "job-1");
  assert.equal(job.stickMaterials[0]!.stockLengths.some((s) => s.qty >= 1), true);
});

test("v2 jobs pass through", () => {
  const v2 = migratePersisted(
    {
      settings: {
        precision: 8,
        leftoverKeepStickTicks: 256,
        leftoverKeepSheetTicks: 96,
        unitDisplay: "mm",
        theme: "light",
        sticksSequence: "min-stock",
        sheetsSequence: "by-rip-width",
      },
      jobs: [
        {
          id: "a",
          name: "Job Sep 9",
          notes: "site",
          createdAt: 1,
          updatedAt: 2,
          stickMaterials: [
            {
              id: "s",
              name: "casing",
              grade: "paint",
              kerfTicks: 2,
              endTrimTicks: 0,
              stockLengths: [],
              parts: [],
              lastSequence: null,
            },
          ],
          sheetMaterials: [
            {
              id: "h",
              name: "ply",
              thicknessLabel: "3/4",
              grade: "stain",
              kerfTicks: 2,
              edgeTrimTicks: 0,
              partOversizeTicks: 0,
              grainDefault: "with-sheet",
              stockSheets: [],
              parts: [],
              lastSequence: null,
            },
          ],
          activeStickMaterialId: "s",
          activeSheetMaterialId: "h",
          offcuts: [],
        },
      ],
      activeJobId: "a",
    },
    2,
  );
  assert.equal(v2.jobs[0]!.notes, "site");
  assert.equal(v2.settings.precision, 8);
  assert.equal(v2.jobs[0]!.stickMaterials[0]!.stockLengths.length, 4);
  assert.equal(v2.jobs[0]!.sheetMaterials[0]!.stockSheets.length, 3);
});

test("incomplete v2 job gets stock presets, ticks, and keep defaults", () => {
  const out = migratePersisted(
    {
      jobs: [
        {
          id: "a",
          name: "Hall",
          stickMaterials: [
            {
              id: "s",
              name: "casing",
              parts: [{ id: "p", label: "DR1 L", lengthTicks: 1204, qty: 2, group: "DR1" }],
            },
          ],
          sheetMaterials: [{ id: "h", name: "ply", parts: [] }],
        },
      ],
      activeJobId: "a",
    },
    2,
  );
  const stick = out.jobs[0]!.stickMaterials[0]!;
  assert.equal(stick.stockLengths.length, 4);
  assert.equal(stick.kerfTicks, ticksFromInches(1 / 8));
  assert.equal(stick.grade, "paint");
  // 1204 sixteenths (75 1/4") saved by an old version comes back as the same length in 64ths.
  assert.equal(stick.parts[0]!.lengthTicks, 4816);
  assert.equal(inchesFromTicks(stick.parts[0]!.lengthTicks), 75.25);
  assert.equal(stick.parts[0]!.group, "DR1");
  assert.equal(stick.endTrimTicks, 0);
  assert.equal(out.jobs[0]!.sheetMaterials[0]!.stockSheets.length, 3);
  assert.equal(out.settings.leftoverKeepStickTicks, ticksFromInches(16));
  assert.equal(out.settings.leftoverKeepSheetTicks, ticksFromInches(6));
});

test("lengths saved in sixteenths (before version 7) are scaled to 64ths once", () => {
  const saved = {
    settings: { leftoverKeepStickTicks: 256, leftoverKeepSheetTicks: 96 },
    jobs: [
      {
        id: "a",
        name: "Hall",
        stickMaterials: [
          {
            id: "s",
            name: "casing",
            kerfTicks: 2,
            endTrimTicks: 4,
            stockLengths: [{ lengthTicks: 96 * 16, qty: 3 }],
            parts: [{ id: "p", label: "DR1 L", lengthTicks: 1304, qty: 2, group: "DR1" }],
          },
        ],
        sheetMaterials: [
          {
            id: "h",
            name: "ply",
            kerfTicks: 2,
            parts: [{ id: "q", label: "Side", widthTicks: 23 * 16, lengthTicks: 30 * 16, qty: 2 }],
          },
        ],
        offcuts: [{ id: "o", type: "stick", materialName: "casing", lengthTicks: 28 * 16, keep: true }],
      },
    ],
    activeJobId: "a",
  };
  const fromV5 = migratePersisted(saved, 5);
  const stick = fromV5.jobs[0]!.stickMaterials[0]!;
  assert.equal(inchesFromTicks(stick.parts[0]!.lengthTicks), 81.5);
  assert.equal(inchesFromTicks(stick.kerfTicks), 1 / 8);
  assert.equal(inchesFromTicks(stick.endTrimTicks), 1 / 4);
  assert.equal(inchesFromTicks(stick.stockLengths.find((s) => s.qty === 3)!.lengthTicks), 96);
  const sheetPart = fromV5.jobs[0]!.sheetMaterials[0]!.parts[0]!;
  assert.equal(inchesFromTicks(sheetPart.widthTicks), 23);
  assert.equal(inchesFromTicks(sheetPart.lengthTicks), 30);
  assert.equal(inchesFromTicks(fromV5.jobs[0]!.offcuts[0]!.lengthTicks!), 28);
  assert.equal(inchesFromTicks(fromV5.settings.leftoverKeepStickTicks), 16);
  assert.equal(inchesFromTicks(fromV5.settings.leftoverKeepSheetTicks), 6);

  // Data already saved in 64ths (version 7) is left alone.
  const fromV7 = migratePersisted(fromV5, 7);
  assert.equal(fromV7.jobs[0]!.stickMaterials[0]!.parts[0]!.lengthTicks, stick.parts[0]!.lengthTicks);
  assert.equal(fromV7.settings.leftoverKeepStickTicks, fromV5.settings.leftoverKeepStickTicks);
});

test("scaleLegacyTicks only touches numbers whose key ends in Ticks", () => {
  const out = scaleLegacyTicks({
    lengthTicks: 3,
    qty: 3,
    kerfIn: 0.125,
    nested: [{ widthTicks: 5, label: "5 Ticks" }],
  }) as { lengthTicks: number; qty: number; kerfIn: number; nested: { widthTicks: number; label: string }[] };
  assert.equal(out.lengthTicks, 12);
  assert.equal(out.qty, 3);
  assert.equal(out.kerfIn, 0.125);
  assert.equal(out.nested[0]!.widthTicks, 20);
  assert.equal(out.nested[0]!.label, "5 Ticks");
});

test("the calculator-only app's saved data (version 6, no jobs) carries over", () => {
  const out = migratePersisted(
    {
      settings: { precision: 32, unitDisplay: "ft-in-frac", theme: "light", haptics: false },
      calcMemoryIn: 12.5,
      calcTape: [{ id: "t1", expr: "5 + 7 = 12", resultIn: 12 }],
    },
    6,
  );
  assert.equal(out.settings.precision, 32);
  assert.equal(out.settings.unitDisplay, "ft-in-frac");
  assert.equal(out.settings.theme, "light");
  assert.equal(out.settings.haptics, false);
  assert.equal(out.calcMemoryIn, 12.5);
  assert.equal(out.calcTape.length, 1);
  assert.equal(out.jobs.length, 1);
});

test("v4 ft-in-frac display migrates to inches; mm stays", () => {
  const fromFt = migratePersisted(
    {
      settings: { unitDisplay: "ft-in-frac" },
      jobs: [],
    },
    4,
  );
  assert.equal(fromFt.settings.unitDisplay, "in-frac");

  const fromMm = migratePersisted(
    {
      settings: { unitDisplay: "mm" },
      jobs: [],
    },
    4,
  );
  assert.equal(fromMm.settings.unitDisplay, "mm");

  const kept = migratePersisted(
    {
      settings: { unitDisplay: "ft-in-frac" },
      jobs: [],
    },
    5,
  );
  assert.equal(kept.settings.unitDisplay, "ft-in-frac");
});
