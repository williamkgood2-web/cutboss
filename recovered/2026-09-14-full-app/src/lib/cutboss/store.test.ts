import assert from "node:assert/strict";
import { test } from "node:test";
import { DEFAULT_JOB_ID } from "./defaults.ts";
import { useCutBoss } from "./store.ts";
import { inchesFromTicks } from "./units.ts";

function resetStore() {
  const { jobs } = useCutBoss.getState();
  const keep = jobs.find((j) => j.id === DEFAULT_JOB_ID) ?? jobs[0]!;
  useCutBoss.setState({
    jobs: [{ ...keep, stickMaterials: keep.stickMaterials.map((m) => ({ ...m, parts: [], lastSequence: null })), sheetMaterials: keep.sheetMaterials.map((m) => ({ ...m, parts: [], lastSequence: null })), offcuts: [], notes: "" }],
    activeJobId: keep.id,
  });
}

test("addStickPart writes sixteenths, group, pair, done on the material", () => {
  resetStore();
  useCutBoss.getState().addStickPart({
    label: "DR1 L leg",
    lengthIn: 81.5,
    qty: 2,
    group: "DR1",
    pairKey: "DR1-legs",
  });
  const job = useCutBoss.getState().jobs[0]!;
  const part = job.stickMaterials.find((m) => m.id === job.activeStickMaterialId)!.parts[0]!;
  assert.equal(part.label, "DR1 L leg");
  assert.equal(inchesFromTicks(part.lengthTicks), 81.5);
  assert.equal(part.qty, 2);
  assert.equal(part.group, "DR1");
  assert.equal(part.pairKey, "DR1-legs");
  assert.equal(part.done, false);
});

test("addSheetPart writes width, length, grain", () => {
  resetStore();
  useCutBoss.getState().addSheetPart({
    label: "upper L side",
    widthIn: 23.75,
    lengthIn: 34.5,
    qty: 1,
    grain: "across",
    group: "Kitchen",
  });
  const job = useCutBoss.getState().jobs[0]!;
  const part = job.sheetMaterials.find((m) => m.id === job.activeSheetMaterialId)!.parts[0]!;
  assert.equal(part.label, "upper L side");
  assert.equal(inchesFromTicks(part.widthTicks), 23.75);
  assert.equal(inchesFromTicks(part.lengthTicks), 34.5);
  assert.equal(part.grain, "across");
  assert.equal(part.group, "Kitchen");
  assert.equal(part.done, false);
});

test("offcuts stay in the vault until consumeOffcuts", () => {
  resetStore();
  const { jobs, activeJobId } = useCutBoss.getState();
  const job = jobs.find((j) => j.id === activeJobId)!;
  const offId = "off-keep";
  useCutBoss.setState({
    jobs: jobs.map((j) =>
      j.id === job.id
        ? {
            ...j,
            stickMaterials: j.stickMaterials.map((m) => ({
              ...m,
              selectedOffcutIds: [],
              lastSequence: null,
            })),
            offcuts: [
              {
                id: offId,
                type: "stick",
                materialName: j.stickMaterials[0]!.name,
                lengthTicks: 40 * 16,
                sourceJobId: j.id,
                sourceJobName: j.name,
                date: 1,
                keep: true,
                note: "",
              },
            ],
          }
        : j,
    ),
  });
  useCutBoss.getState().toggleStickOffcut(offId);
  const selected = useCutBoss
    .getState()
    .jobs[0]!.stickMaterials.find((m) => m.id === job.activeStickMaterialId)!;
  assert.deepEqual(selected.selectedOffcutIds, [offId]);
  assert.equal(useCutBoss.getState().jobs[0]!.offcuts.length, 1);
  useCutBoss.getState().consumeOffcuts([offId]);
  assert.equal(useCutBoss.getState().jobs[0]!.offcuts.length, 0);
  assert.deepEqual(
    useCutBoss.getState().jobs[0]!.stickMaterials[0]!.selectedOffcutIds,
    [],
  );
});

test("saveStickSequenceOffcuts appends keepers once", () => {
  resetStore();
  const state = useCutBoss.getState();
  const job = state.jobs[0]!;
  const mat = job.stickMaterials[0]!;
  useCutBoss.setState({
    jobs: [
      {
        ...job,
        stickMaterials: [
          {
            ...mat,
            lastSequence: {
              ok: true,
              mode: "by-room",
              sticks: [
                {
                  id: "s1",
                  index: 1,
                  source: "stock",
                  stockLengthTicks: 192 * 16,
                  stockLabel: "16'",
                  cuts: [],
                  leftoverTicks: 40 * 16,
                  leftoverKeep: true,
                  leftoverTag: "leftover, 40, paint",
                  mixedRooms: false,
                },
              ],
              unplaced: [],
              buy: [],
              yieldPct: 50,
              leftoverTicks: 40 * 16,
              usedOffcutIds: [],
              leftoversSaved: false,
            },
          },
        ],
      },
    ],
  });
  const n = useCutBoss.getState().saveStickSequenceOffcuts();
  assert.equal(n, 1);
  assert.equal(useCutBoss.getState().jobs[0]!.offcuts.length, 1);
  assert.equal(useCutBoss.getState().jobs[0]!.offcuts[0]!.lengthTicks, 40 * 16);
  const again = useCutBoss.getState().saveStickSequenceOffcuts();
  assert.equal(again, 0);
  assert.equal(useCutBoss.getState().jobs[0]!.offcuts.length, 1);
});

test("addManualOffcut lands in the vault as keep", () => {
  resetStore();
  const id = useCutBoss.getState().addManualOffcut({
    type: "stick",
    materialName: "casing",
    lengthTicks: 28 * 16,
  });
  const off = useCutBoss.getState().jobs[0]!.offcuts.find((o) => o.id === id);
  assert.ok(off);
  assert.equal(off!.keep, true);
  assert.equal(off!.type, "stick");
  assert.equal(off!.lengthTicks, 28 * 16);
});

test("setSheetStockQty clears lastSequence so nest must resequence", () => {
  resetStore();
  const state = useCutBoss.getState();
  const job = state.jobs[0]!;
  const mat = job.sheetMaterials[0]!;
  const stock = mat.stockSheets[0]!;
  useCutBoss.setState({
    jobs: [
      {
        ...job,
        sheetMaterials: [
          {
            ...mat,
            lastSequence: {
              ok: true,
              mode: "by-rip-width",
              sheets: [],
              unplaced: [],
              buy: [],
              yieldPct: 0,
              usedOffcutIds: [],
              leftoversSaved: false,
            },
            stockSheets: mat.stockSheets.map((st, i) =>
              i === 0 ? { ...st, qty: 2 } : st,
            ),
          },
        ],
      },
    ],
  });
  useCutBoss.getState().setSheetStockQty(stock.widthTicks, stock.lengthTicks, 4);
  const next = useCutBoss.getState().jobs[0]!.sheetMaterials[0]!;
  assert.equal(next.lastSequence, null);
  assert.equal(next.stockSheets[0]!.qty, 4);
});

test("patchSheetMaterial grainAlong and grainDefault clear lastSequence", () => {
  resetStore();
  const state = useCutBoss.getState();
  const job = state.jobs[0]!;
  const mat = job.sheetMaterials[0]!;
  const fakeSeq = {
    ok: true,
    mode: "by-rip-width" as const,
    sheets: [],
    unplaced: [],
    buy: [],
    yieldPct: 0,
    usedOffcutIds: [],
    leftoversSaved: false,
  };
  useCutBoss.setState({
    jobs: [{ ...job, sheetMaterials: [{ ...mat, lastSequence: fakeSeq }] }],
  });
  useCutBoss.getState().patchSheetMaterial(mat.id, { grainAlong: "width" });
  assert.equal(useCutBoss.getState().jobs[0]!.sheetMaterials[0]!.lastSequence, null);
  assert.equal(useCutBoss.getState().jobs[0]!.sheetMaterials[0]!.grainAlong, "width");

  useCutBoss.setState({
    jobs: [
      {
        ...useCutBoss.getState().jobs[0]!,
        sheetMaterials: [
          { ...useCutBoss.getState().jobs[0]!.sheetMaterials[0]!, lastSequence: fakeSeq },
        ],
      },
    ],
  });
  useCutBoss.getState().patchSheetMaterial(mat.id, { grainDefault: "across" });
  assert.equal(useCutBoss.getState().jobs[0]!.sheetMaterials[0]!.lastSequence, null);
  assert.equal(useCutBoss.getState().jobs[0]!.sheetMaterials[0]!.grainDefault, "across");
});

test("patchSheetPart grain clears lastSequence", () => {
  resetStore();
  useCutBoss.getState().addSheetPart({
    label: "side",
    widthIn: 24,
    lengthIn: 30,
    qty: 1,
    grain: "with-sheet",
  });
  const job = useCutBoss.getState().jobs[0]!;
  const mat = job.sheetMaterials.find((m) => m.id === job.activeSheetMaterialId)!;
  const partId = mat.parts[0]!.id;
  useCutBoss.setState({
    jobs: [
      {
        ...job,
        sheetMaterials: [
          {
            ...mat,
            lastSequence: {
              ok: true,
              mode: "by-rip-width",
              sheets: [],
              unplaced: [],
              buy: [],
              yieldPct: 0,
              usedOffcutIds: [],
              leftoversSaved: false,
            },
          },
        ],
      },
    ],
  });
  useCutBoss.getState().patchSheetPart(partId, { grain: "across" });
  const next = useCutBoss.getState().jobs[0]!.sheetMaterials[0]!;
  assert.equal(next.lastSequence, null);
  assert.equal(next.parts[0]!.grain, "across");
});

test("deleteJob removes a non-last job and keeps another active", () => {
  resetStore();
  const a = useCutBoss.getState().activeJobId;
  const b = useCutBoss.getState().addJob();
  assert.equal(useCutBoss.getState().jobs.length, 2);
  useCutBoss.getState().deleteJob(b);
  const state = useCutBoss.getState();
  assert.equal(state.jobs.length, 1);
  assert.equal(state.jobs[0]!.id, a);
  assert.equal(state.activeJobId, a);
});

test("deleteJob on last job replaces with a fresh default", () => {
  resetStore();
  const only = useCutBoss.getState().jobs[0]!;
  useCutBoss.getState().renameJob(only.id, "Doomed job");
  useCutBoss.getState().addStickPart({
    label: "gone",
    lengthIn: 12,
    qty: 1,
  });
  useCutBoss.getState().deleteJob(only.id);
  const state = useCutBoss.getState();
  assert.equal(state.jobs.length, 1);
  // makeDefaultJob reuses DEFAULT_JOB_ID; freshness is empty materials + new name
  assert.equal(state.activeJobId, state.jobs[0]!.id);
  assert.notEqual(state.jobs[0]!.name, "Doomed job");
  const stick = state.jobs[0]!.stickMaterials.find(
    (m) => m.id === state.jobs[0]!.activeStickMaterialId,
  )!;
  assert.equal(stick.parts.length, 0);
});

test("deleteJob on active among many activates the first remaining", () => {
  resetStore();
  const first = useCutBoss.getState().activeJobId;
  const second = useCutBoss.getState().addJob();
  useCutBoss.getState().addJob();
  useCutBoss.setState({ activeJobId: second });
  useCutBoss.getState().deleteJob(second);
  const state = useCutBoss.getState();
  assert.equal(state.jobs.length, 2);
  assert.equal(state.activeJobId, first);
  assert.ok(!state.jobs.some((j) => j.id === second));
});
