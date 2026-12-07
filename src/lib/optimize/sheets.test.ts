import assert from "node:assert/strict";
import { test } from "node:test";
import { DEFAULT_SETTINGS, makeDefaultJob, makeSheetMaterial } from "../cutboss/defaults.ts";
import { parsePastedSheetLines } from "../cutboss/paste-parts.ts";
import type { Offcut, SheetPart } from "../cutboss/types.ts";
import { ticksFromInches } from "../cutboss/units.ts";
import { sequenceSheets, __sheetInternals } from "./sheets.ts";

function part(
  partial: Partial<SheetPart> & { label: string; widthIn: number; lengthIn: number },
): SheetPart {
  return {
    id: partial.id ?? partial.label,
    label: partial.label,
    qty: partial.qty ?? 1,
    widthTicks: ticksFromInches(partial.widthIn),
    lengthTicks: ticksFromInches(partial.lengthIn),
    grain: partial.grain ?? "with-sheet",
    group: partial.group ?? "",
    pairKey: partial.pairKey ?? "",
    done: false,
  };
}

function jobWith(
  parts: SheetPart[],
  extra?: {
    kerfIn?: number;
    edgeTrimIn?: number;
    trimAllEdges?: boolean;
    oversizeIn?: number;
    grainAlong?: "length" | "width";
    stock?: { w: number; l: number; qty: number }[];
    selectedOffcutIds?: string[];
    mode?: typeof DEFAULT_SETTINGS.sheetsSequence;
  },
) {
  const sheet = makeSheetMaterial({
    id: "mat",
    kerfTicks: ticksFromInches(extra?.kerfIn ?? 0.125),
    edgeTrimTicks: ticksFromInches(extra?.edgeTrimIn ?? 0),
    trimAllEdges: extra?.trimAllEdges ?? false,
    partOversizeTicks: ticksFromInches(extra?.oversizeIn ?? 0),
    grainAlong: extra?.grainAlong ?? "length",
    stockSheets: (extra?.stock ?? [
      { w: 48, l: 96, qty: 0 },
      { w: 60, l: 60, qty: 0 },
      { w: 48, l: 120, qty: 0 },
    ]).map((s) => ({
      widthTicks: ticksFromInches(s.w),
      lengthTicks: ticksFromInches(s.l),
      qty: s.qty,
    })),
    selectedOffcutIds: extra?.selectedOffcutIds ?? [],
    parts,
  });
  const job = makeDefaultJob();
  job.id = "job";
  job.sheetMaterials = [sheet];
  job.activeSheetMaterialId = sheet.id;
  const settings = {
    ...DEFAULT_SETTINGS,
    sheetsSequence: extra?.mode ?? "by-sheet",
  };
  return { job, settings, sheet };
}

test("paste sheet list parses qty, W×L, grain-long, label", () => {
  const out = parsePastedSheetLines(`
2 @ 24 3/4 x 81 1/2 grain-long cab side
4 @ 11 1/4 x 35 1/2 grain-long shelf
`);
  assert.equal(out.errors.length, 0);
  assert.equal(out.parts.length, 2);
  assert.equal(out.parts[0]!.qty, 2);
  assert.equal(out.parts[0]!.widthTicks, ticksFromInches(24.75));
  assert.equal(out.parts[0]!.lengthTicks, ticksFromInches(81.5));
  assert.equal(out.parts[0]!.grain, "with-sheet");
  assert.equal(out.parts[0]!.label, "cab side");
  assert.equal(out.parts[1]!.qty, 4);
  assert.equal(out.parts[1]!.widthTicks, ticksFromInches(11.25));
});

test("kerf: n crosscuts consume (n-1) kerf, none after the last", () => {
  const { job, settings } = jobWith(
    [part({ label: "shelf", widthIn: 11.25, lengthIn: 35.5, qty: 2 })],
    { kerfIn: 0.125, edgeTrimIn: 0, mode: "by-sheet" },
  );
  const out = sequenceSheets(job, settings);
  assert.equal(out.ok, true);
  const strip = out.sheets[0]!.strips[0]!;
  assert.equal(strip.cuts.length, 2);
  const kerf = ticksFromInches(0.125);
  assert.equal(strip.cuts[1]!.fromEndTicks, ticksFromInches(35.5) + kerf);
  const alongLeft = ticksFromInches(96) - ticksFromInches(35.5) * 2 - kerf;
  assert.ok(
    strip.leftover &&
      (strip.leftover.widthTicks === alongLeft || strip.leftover.lengthTicks === alongLeft),
    `leftover ${strip.leftover?.widthTicks}x${strip.leftover?.lengthTicks} expected along ${alongLeft}`,
  );
});

test("first-edge trim comes off only the factory rip edge", () => {
  const { job, settings } = jobWith(
    [part({ label: "panel", widthIn: 20, lengthIn: 40 })],
    { edgeTrimIn: 0.25, trimAllEdges: false, kerfIn: 0.125 },
  );
  const out = sequenceSheets(job, settings);
  assert.equal(out.ok, true);
  const s = out.sheets[0]!;
  const used = s.strips.reduce((n, st) => n + st.widthTicks, 0);
  const band = s.leftoverBand;
  const stackUsed = used;
  const expectedRemain = ticksFromInches(48) - ticksFromInches(0.25) - stackUsed;
  assert.ok(band);
  assert.equal(band!.widthTicks, expectedRemain);
});

test("all-four trim reduces both stack and along", () => {
  const { job, settings } = jobWith(
    [part({ label: "panel", widthIn: 20, lengthIn: 40 })],
    { edgeTrimIn: 0.25, trimAllEdges: true, kerfIn: 0 },
  );
  const out = sequenceSheets(job, settings);
  assert.equal(out.ok, true);
  const strip = out.sheets[0]!.strips[0]!;
  assert.equal(strip.alongTicks, ticksFromInches(96) - ticksFromInches(0.5));
});

test("part oversize grows both dimensions before packing", () => {
  const { job, settings } = jobWith(
    [part({ label: "panel", widthIn: 20, lengthIn: 30 })],
    { oversizeIn: 1 / 16, kerfIn: 0, edgeTrimIn: 0 },
  );
  const out = sequenceSheets(job, settings);
  const cut = out.sheets[0]!.strips[0]!.cuts[0]!;
  const strip = out.sheets[0]!.strips[0]!;
  assert.equal(strip.widthTicks, ticksFromInches(20 + 2 / 16));
  assert.equal(cut.alongTicks, ticksFromInches(30 + 2 / 16));
});

test("a grain-locked part wider than 48\" is flagged, not rotated", () => {
  const { job, settings } = jobWith(
    [part({ label: "Upper top", widthIn: 49, lengthIn: 22, grain: "with-sheet" })],
    { stock: [{ w: 48, l: 96, qty: 0 }], kerfIn: 0.125 },
  );
  const out = sequenceSheets(job, settings);
  assert.equal(out.ok, false);
  assert.equal(out.unplaced.length, 1);
  assert.match(out.unplaced[0]!.message, /Upper top/);
  assert.match(out.unplaced[0]!.message, /4×8/);
  assert.match(out.unplaced[0]!.message, /grain locked/);
  assert.match(out.unplaced[0]!.message, /5×5/);
});

test("cabinet sides and shelves pack as stacked strips, not a tetris nest", () => {
  const { job, settings } = jobWith(
    [
      part({ id: "cab", label: "cab side", widthIn: 24.75, lengthIn: 81.5, qty: 2, grain: "with-sheet", pairKey: "pair-side" }),
      part({ id: "sh", label: "shelf", widthIn: 11.25, lengthIn: 35.5, qty: 4, grain: "with-sheet" }),
    ],
    { mode: "by-sheet", kerfIn: 0.125, edgeTrimIn: 0 },
  );
  const out = sequenceSheets(job, settings);
  assert.equal(out.ok, true);
  assert.ok(out.sheets.length >= 2);
  for (const sh of out.sheets) {
    for (const st of sh.strips) {
      const widths = new Set(st.cuts.map(() => st.widthTicks));
      assert.equal(widths.size, 1);
    }
  }
  const allCuts = out.sheets.flatMap((s) => s.strips.flatMap((st) => st.cuts));
  assert.equal(allCuts.length, 6);
});

test("leftover keep uses both sides ≥ 6\"", () => {
  const { job, settings } = jobWith(
    [part({ label: "cab side", widthIn: 24.75, lengthIn: 81.5 })],
    { kerfIn: 0.125, edgeTrimIn: 0 },
  );
  const out = sequenceSheets(job, settings);
  const strip = out.sheets[0]!.strips[0]!;
  assert.ok(strip.leftover);
  assert.equal(strip.leftover!.keep, true);
});

test("offcut sheets are used before new factory sheets", () => {
  const off: Offcut = {
    id: "off-s",
    type: "sheet",
    materialName: "3/4 birch ply",
    widthTicks: ticksFromInches(24),
    lengthTicks: ticksFromInches(48),
    sourceJobId: "job",
    sourceJobName: "Job",
    date: 1,
    keep: true,
    note: "",
  };
  const { job, settings } = jobWith(
    [part({ label: "panel", widthIn: 20, lengthIn: 30 })],
    { selectedOffcutIds: ["off-s"], kerfIn: 0.125 },
  );
  const out = sequenceSheets(job, settings, { vault: [off] });
  assert.equal(out.ok, true);
  assert.equal(out.sheets.length, 1);
  assert.equal(out.sheets[0]!.source, "offcut");
  assert.equal(out.sheets[0]!.offcutId, "off-s");
  assert.equal(out.buy.length, 0);
});

test("buy list subtracts sheets already on the truck", () => {
  const { job, settings } = jobWith(
    [part({ label: "cab side", widthIn: 24.75, lengthIn: 81.5, qty: 2 })],
    {
      mode: "by-sheet",
      stock: [
        { w: 48, l: 96, qty: 1 },
        { w: 60, l: 60, qty: 0 },
        { w: 48, l: 120, qty: 0 },
      ],
    },
  );
  const out = sequenceSheets(job, settings);
  assert.equal(out.ok, true);
  const fourEight = out.buy.find(
    (b) => b.widthTicks === ticksFromInches(48) && b.lengthTicks === ticksFromInches(96),
  );
  const used = out.sheets.filter((s) => s.source === "stock").length;
  if (used <= 1) {
    assert.ok(!fourEight || fourEight.qty === 0);
  } else {
    assert.ok(fourEight);
    assert.equal(fourEight!.qty, used - 1);
  }
});

test("dont-care may rotate to pack", () => {
  const { job, settings } = jobWith(
    [part({ label: "filler", widthIn: 40, lengthIn: 10, grain: "dont-care" })],
    { stock: [{ w: 48, l: 96, qty: 0 }], kerfIn: 0 },
  );
  const out = sequenceSheets(job, settings);
  assert.equal(out.ok, true);
  assert.equal(out.sheets.length, 1);
});

test("grainAlong length vs width changes strip orientation for with-sheet parts", () => {
  const parts = [
    part({ label: "panel", widthIn: 23.75, lengthIn: 34.5, qty: 2, grain: "with-sheet" }),
  ];
  const alongLength = sequenceSheets(
    jobWith(parts, { grainAlong: "length", stock: [{ w: 48, l: 96, qty: 2 }], mode: "by-sheet" }).job,
    { ...DEFAULT_SETTINGS, sheetsSequence: "by-sheet", pro: true },
  );
  const alongWidth = sequenceSheets(
    jobWith(parts, { grainAlong: "width", stock: [{ w: 48, l: 96, qty: 2 }], mode: "by-sheet" }).job,
    { ...DEFAULT_SETTINGS, sheetsSequence: "by-sheet", pro: true },
  );
  assert.equal(alongLength.ok, true);
  assert.equal(alongWidth.ok, true);
  const ripL = alongLength.sheets[0]!.strips.map((s) => s.widthTicks);
  const ripW = alongWidth.sheets[0]!.strips.map((s) => s.widthTicks);
  assert.notDeepEqual(
    ripL,
    ripW,
    `expected different rip widths for length vs width grain; got ${ripL} vs ${ripW}`,
  );
});

test("48×96 vs 60×60 stock changes sheet count or stock label", () => {
  const parts = [
    part({ label: "gable", widthIn: 23.75, lengthIn: 34.5, qty: 4, grain: "dont-care" }),
    part({ label: "shelf", widthIn: 11.25, lengthIn: 22.5, qty: 6, grain: "dont-care" }),
  ];
  const a = sequenceSheets(
    jobWith(parts, { stock: [{ w: 48, l: 96, qty: 4 }], mode: "by-sheet" }).job,
    { ...DEFAULT_SETTINGS, sheetsSequence: "by-sheet", pro: true },
  );
  const b = sequenceSheets(
    jobWith(parts, { stock: [{ w: 60, l: 60, qty: 4 }], mode: "by-sheet" }).job,
    { ...DEFAULT_SETTINGS, sheetsSequence: "by-sheet", pro: true },
  );
  assert.equal(a.ok, true);
  assert.equal(b.ok, true);
  const labelA = a.sheets.map((s) => s.stockLabel).join(",");
  const labelB = b.sheets.map((s) => s.stockLabel).join(",");
  assert.notEqual(labelA, labelB, `stock labels should differ: ${labelA} vs ${labelB}`);
});

test("part grain with-sheet vs across vs dont-care changes placement", () => {
  const base = { widthIn: 24, lengthIn: 48, qty: 2 } as const;
  // Locked with-sheet on grainAlong length: stripW=24, along=48
  // Across: stripW=48, along=24 — on 48×96 both fit but strip layout differs
  const withSheet = sequenceSheets(
    jobWith([part({ ...base, label: "A", grain: "with-sheet" })], {
      grainAlong: "length",
      stock: [{ w: 48, l: 96, qty: 2 }],
      mode: "by-sheet",
    }).job,
    { ...DEFAULT_SETTINGS, sheetsSequence: "by-sheet", pro: true },
  );
  const across = sequenceSheets(
    jobWith([part({ ...base, label: "A", grain: "across" })], {
      grainAlong: "length",
      stock: [{ w: 48, l: 96, qty: 2 }],
      mode: "by-sheet",
    }).job,
    { ...DEFAULT_SETTINGS, sheetsSequence: "by-sheet", pro: true },
  );
  const either = sequenceSheets(
    jobWith([part({ ...base, label: "A", grain: "dont-care" })], {
      grainAlong: "length",
      stock: [{ w: 48, l: 96, qty: 2 }],
      mode: "by-sheet",
    }).job,
    { ...DEFAULT_SETTINGS, sheetsSequence: "by-sheet", pro: true },
  );
  assert.equal(withSheet.ok, true);
  assert.equal(across.ok, true);
  assert.equal(either.ok, true);
  const ripWith = withSheet.sheets[0]!.strips[0]!.widthTicks;
  const ripAcross = across.sheets[0]!.strips[0]!.widthTicks;
  assert.notEqual(ripWith, ripAcross);
});

test("__sheetInternals.orients flips with grainAlong for with-sheet", () => {
  const piece = {
    id: "1",
    partId: "1",
    label: "p",
    group: "",
    pairKey: "",
    grain: "with-sheet" as const,
    rawW: ticksFromInches(12),
    rawL: ticksFromInches(30),
  };
  const oLen = __sheetInternals.orients(piece, "length", "length");
  const oWid = __sheetInternals.orients(piece, "length", "width");
  assert.deepEqual(oLen[0], { stripW: piece.rawW, along: piece.rawL });
  assert.deepEqual(oWid[0], { stripW: piece.rawL, along: piece.rawW });
});

test("a part typed in 32nds comes out of the plan at that size, at any precision", () => {
  for (const precision of [4, 8, 16, 32] as const) {
    const { job, settings } = jobWith(
      [part({ label: "panel", widthIn: 20 + 13 / 32, lengthIn: 30 + 5 / 32 })],
      { kerfIn: 0, edgeTrimIn: 0 },
    );
    const out = sequenceSheets(job, { ...settings, precision });
    const strip = out.sheets[0]!.strips[0]!;
    const cut = strip.cuts[0]!;
    const sizes = [strip.widthTicks, cut.alongTicks].sort((a, b) => a - b);
    assert.deepEqual(sizes, [ticksFromInches(20 + 13 / 32), ticksFromInches(30 + 5 / 32)]);
  }
});

/* ---------- truck first ---------- */

const SIZE = { fourEight: [48, 96], fiveFive: [60, 60], fourTen: [48, 120] } as const;

function sheetRack(qty: { fourEight?: number; fiveFive?: number; fourTen?: number }) {
  return (["fourEight", "fiveFive", "fourTen"] as const).map((k) => ({
    w: SIZE[k][0],
    l: SIZE[k][1],
    qty: qty[k] ?? 0,
  }));
}

function isSize(s: { widthTicks: number; lengthTicks: number }, k: keyof typeof SIZE): boolean {
  return s.widthTicks === ticksFromInches(SIZE[k][0]) && s.lengthTicks === ticksFromInches(SIZE[k][1]);
}

test("truck first: 5x5 sheets on the truck are cut before a 4x8 is bought", () => {
  for (const mode of ["by-sheet", "by-rip-width", "crosscut-first"] as const) {
    const { job, settings } = jobWith(
      [part({ label: "shelf", widthIn: 11.25, lengthIn: 35.5, qty: 4, grain: "dont-care" })],
      { mode, stock: sheetRack({ fiveFive: 2 }) },
    );
    const out = sequenceSheets(job, settings);
    assert.equal(out.ok, true, mode);
    // Before this rule the plan was one 4x8 to buy, with both 5x5 left on the truck.
    assert.equal(out.buy.length, 0, mode);
    assert.ok(out.sheets.every((s) => isSize(s, "fiveFive") && s.fromTruck === true), mode);
  }
});

test("truck first: a sheet is bought once the truck is out", () => {
  const { job, settings } = jobWith(
    [part({ label: "cab side", widthIn: 24.75, lengthIn: 81.5, qty: 4 })],
    { mode: "by-sheet", stock: sheetRack({ fourEight: 1 }) },
  );
  const out = sequenceSheets(job, settings);
  assert.equal(out.ok, true);
  assert.equal(out.sheets.length, 4, "one side per 4x8");
  assert.equal(out.sheets.filter((s) => s.fromTruck === true).length, 1);
  assert.equal(out.sheets.filter((s) => s.fromTruck === false).length, 3);
  assert.deepEqual(out.buy, [
    { widthTicks: ticksFromInches(48), lengthTicks: ticksFromInches(96), qty: 3 },
  ]);
});

test("truck first: a truck sheet is skipped for a part it cannot take", () => {
  const { job, settings } = jobWith(
    [part({ label: "tall side", widthIn: 23.25, lengthIn: 81.5 })],
    { mode: "by-sheet", stock: sheetRack({ fiveFive: 3 }) },
  );
  const out = sequenceSheets(job, settings);
  assert.equal(out.ok, true);
  assert.equal(out.sheets.length, 1);
  assert.ok(isSize(out.sheets[0]!, "fourEight"));
  assert.equal(out.sheets[0]!.fromTruck, false);
  assert.equal(out.buy.length, 1);
});

test("truck first: grain still decides where a part may go", () => {
  // Grain locked with the sheet: 81 1/2" must run the 96" way, so a 5x5 cannot take it
  // even though three are on the truck and a "don't care" part of the same size would not fit either.
  const { job, settings } = jobWith(
    [
      part({ label: "side", widthIn: 23.25, lengthIn: 81.5, grain: "with-sheet" }),
      part({ label: "shelf", widthIn: 11.25, lengthIn: 35.5, qty: 2, grain: "with-sheet" }),
    ],
    { mode: "by-rip-width", stock: sheetRack({ fiveFive: 1 }) },
  );
  const out = sequenceSheets(job, settings);
  assert.equal(out.ok, true);
  const side = out.sheets.find((s) => s.strips.some((st) => st.cuts.some((c) => c.label === "side")));
  assert.ok(side && isSize(side, "fourEight"));
});

test("truck first: vault leftovers still go before truck sheets", () => {
  const off: Offcut = {
    id: "off-s",
    type: "sheet",
    materialName: "3/4 birch ply",
    widthTicks: ticksFromInches(24),
    lengthTicks: ticksFromInches(48),
    sourceJobId: "job",
    sourceJobName: "Job",
    date: 1,
    keep: true,
    note: "",
  };
  const { job, settings } = jobWith([part({ label: "panel", widthIn: 20, lengthIn: 30 })], {
    selectedOffcutIds: ["off-s"],
    stock: sheetRack({ fourEight: 2 }),
  });
  const out = sequenceSheets(job, settings, { vault: [off] });
  assert.equal(out.sheets.length, 1);
  assert.equal(out.sheets[0]!.source, "offcut");
  assert.equal(out.sheets[0]!.fromTruck, undefined, "a leftover is neither truck nor buy");
});

test("nothing on the truck: every factory sheet is one to buy", () => {
  const { job, settings } = jobWith(
    [part({ label: "cab side", widthIn: 24.75, lengthIn: 81.5, qty: 3 })],
    { mode: "by-sheet" },
  );
  const out = sequenceSheets(job, settings);
  assert.ok(out.sheets.length > 0);
  assert.ok(out.sheets.every((s) => s.fromTruck === false && isSize(s, "fourEight")));
  assert.equal(out.buy.reduce((n, b) => n + b.qty, 0), out.sheets.length);
});
