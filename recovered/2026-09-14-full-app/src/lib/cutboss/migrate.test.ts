import assert from "node:assert/strict";
import { test } from "node:test";
import { migratePersisted } from "./migrate.ts";
import { inchesFromTicks } from "./units.ts";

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
  assert.equal(out.settings.leftoverKeepStickTicks, 12 * 16);
  assert.equal(out.settings.leftoverKeepSheetTicks, 6 * 16);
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
  assert.equal(stick.kerfTicks, 2);
  assert.equal(stick.grade, "paint");
  assert.equal(stick.parts[0]!.lengthTicks, 1204);
  assert.equal(stick.parts[0]!.group, "DR1");
  assert.equal(stick.endTrimTicks, 0);
  assert.equal(out.jobs[0]!.sheetMaterials[0]!.stockSheets.length, 3);
  assert.equal(out.settings.leftoverKeepStickTicks, 16 * 16);
  assert.equal(out.settings.leftoverKeepSheetTicks, 6 * 16);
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
