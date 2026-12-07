import assert from "node:assert/strict";
import { test } from "node:test";
import { parseBackup, serializeBackup } from "./backup.ts";
import { DEFAULT_SETTINGS, makeDefaultJob } from "./defaults.ts";

test("backup round-trips jobs and the pro flag", () => {
  const job = makeDefaultJob(1);
  job.name = "Hall";
  const json = serializeBackup({
    settings: { ...DEFAULT_SETTINGS, pro: true, precision: 8 },
    jobs: [job],
    activeJobId: job.id,
    calcMemoryIn: 12,
    calcTape: [],
  });
  const out = parseBackup(json);
  assert.equal(out.ok, true);
  if (!out.ok) return;
  assert.equal(out.slice.settings.pro, true);
  assert.equal(out.slice.settings.precision, 8);
  assert.equal(out.slice.jobs[0]!.name, "Hall");
  assert.equal(out.slice.calcMemoryIn, 12);
});

test("backup accepts a zustand persist envelope", () => {
  const job = makeDefaultJob(1);
  const envelope = JSON.stringify({
    state: {
      settings: DEFAULT_SETTINGS,
      jobs: [job],
      activeJobId: job.id,
      calcMemoryIn: 0,
      calcTape: [],
    },
    version: 4,
  });
  const out = parseBackup(envelope);
  assert.equal(out.ok, true);
});

test("junk JSON is rejected", () => {
  const out = parseBackup("not json");
  assert.equal(out.ok, false);
});

test("a backup made before 64ths (v 5) restores at the same lengths", () => {
  const old = JSON.stringify({
    v: 5,
    settings: { ...DEFAULT_SETTINGS, leftoverKeepStickTicks: 256, leftoverKeepSheetTicks: 96 },
    jobs: [
      {
        id: "a",
        name: "Hall",
        stickMaterials: [
          { id: "s", name: "casing", kerfTicks: 2, parts: [{ id: "p", label: "L", lengthTicks: 1304, qty: 1 }] },
        ],
        sheetMaterials: [],
        offcuts: [],
      },
    ],
    activeJobId: "a",
    calcMemoryIn: 0,
    calcTape: [],
  });
  const out = parseBackup(old);
  assert.equal(out.ok, true);
  if (!out.ok) return;
  assert.equal(out.slice.jobs[0]!.stickMaterials[0]!.parts[0]!.lengthTicks / 64, 81.5);
  assert.equal(out.slice.settings.leftoverKeepStickTicks / 64, 16);
});

test("a new backup is not scaled again", () => {
  const job = makeDefaultJob(1);
  const json = serializeBackup({
    settings: DEFAULT_SETTINGS,
    jobs: [job],
    activeJobId: job.id,
    calcMemoryIn: 0,
    calcTape: [],
  });
  const out = parseBackup(json);
  assert.equal(out.ok, true);
  if (!out.ok) return;
  assert.equal(out.slice.settings.leftoverKeepStickTicks, DEFAULT_SETTINGS.leftoverKeepStickTicks);
  assert.equal(
    out.slice.jobs[0]!.stickMaterials[0]!.kerfTicks,
    job.stickMaterials[0]!.kerfTicks,
  );
});
