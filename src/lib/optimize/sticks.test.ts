import assert from "node:assert/strict";
import { test } from "node:test";
import { DEFAULT_SETTINGS, makeDefaultJob, makeStickMaterial } from "../cutboss/defaults.ts";
import type { Offcut, StickPart } from "../cutboss/types.ts";
import { parsePastedStickLines } from "../cutboss/paste-parts.ts";
import { inchesFromTicks, ticksFromInches } from "../cutboss/units.ts";
import { sequenceSticks } from "./sticks.ts";

function part(partial: Partial<StickPart> & { label: string; lengthIn: number }): StickPart {
  return {
    id: partial.id ?? partial.label,
    label: partial.label,
    qty: partial.qty ?? 1,
    lengthTicks: ticksFromInches(partial.lengthIn),
    group: partial.group ?? "",
    pairKey: partial.pairKey ?? "",
    done: false,
  };
}

function jobWith(
  parts: StickPart[],
  extra?: {
    grade?: "paint" | "stain";
    kerfIn?: number;
    endTrimIn?: number;
    stock?: { inches: number; qty: number }[];
    selectedOffcutIds?: string[];
    mode?: typeof DEFAULT_SETTINGS.sticksSequence;
  },
) {
  const stick = makeStickMaterial({
    id: "mat",
    grade: extra?.grade ?? "paint",
    kerfTicks: ticksFromInches(extra?.kerfIn ?? 0.125),
    endTrimTicks:
      extra?.endTrimIn != null
        ? ticksFromInches(extra.endTrimIn)
        : extra?.grade === "stain"
          ? ticksFromInches(0.25)
          : 0,
    stockLengths: (extra?.stock ?? [8, 10, 12, 16].map((ft) => ({ inches: ft * 12, qty: 0 }))).map(
      (s) => ({ lengthTicks: ticksFromInches(s.inches), qty: s.qty }),
    ),
    selectedOffcutIds: extra?.selectedOffcutIds ?? [],
    parts,
  });
  const job = makeDefaultJob();
  job.id = "job";
  job.stickMaterials = [stick];
  job.activeStickMaterialId = stick.id;
  const settings = {
    ...DEFAULT_SETTINGS,
    sticksSequence: extra?.mode ?? "min-stock",
  };
  return { job, settings, stick };
}

test("kerf: n parts consume (n-1) kerf, none after the last", () => {
  const { job, settings } = jobWith(
    [part({ label: "A", lengthIn: 60, qty: 3 })],
    { kerfIn: 0.125, endTrimIn: 0, mode: "min-stock" },
  );
  const out = sequenceSticks(job, settings);
  assert.equal(out.ok, true);
  assert.equal(out.sticks.length, 1);
  const s = out.sticks[0]!;
  assert.equal(s.cuts.length, 3);
  const kerf = ticksFromInches(0.125);
  assert.equal(s.cuts[1]!.fromLeftTicks, ticksFromInches(60) + kerf);
  assert.equal(s.leftoverTicks, ticksFromInches(192) - ticksFromInches(180) - 2 * kerf);
});

test("end trim comes off both ends of a factory stick", () => {
  const { job, settings } = jobWith(
    [part({ label: "A", lengthIn: 191.5 })],
    { grade: "stain", kerfIn: 0.125, endTrimIn: 0.25, mode: "min-stock" },
  );
  const out = sequenceSticks(job, settings);
  assert.equal(out.ok, true);
  assert.equal(out.sticks[0]!.cuts[0]!.fromLeftTicks, ticksFromInches(0.25));
  assert.equal(out.sticks[0]!.leftoverTicks, 0);
});

test("a part longer than the longest stick is flagged, not skipped", () => {
  const { job, settings } = jobWith([part({ label: "DR3 head", lengthIn: 17 * 12 + 2 })]);
  const out = sequenceSticks(job, settings);
  assert.equal(out.ok, false);
  assert.equal(out.unplaced.length, 1);
  assert.match(out.unplaced[0]!.message, /DR3 head/);
  assert.match(out.unplaced[0]!.message, /16'/);
  assert.match(out.unplaced[0]!.message, /18'/);
});

test("min-stock merges two 8' sticks onto one 10'", () => {
  const { job, settings } = jobWith(
    [part({ label: "A", lengthIn: 50 }), part({ label: "B", lengthIn: 50 })],
    { mode: "min-stock", endTrimIn: 0 },
  );
  const out = sequenceSticks(job, settings);
  assert.equal(out.ok, true);
  assert.equal(out.sticks.length, 1);
  assert.equal(out.sticks[0]!.stockLengthTicks, ticksFromInches(120));
});

test("offcuts are used before new full sticks", () => {
  const off: Offcut = {
    id: "off-1",
    type: "stick",
    materialName: "3-1/4 colonial casing, paint",
    lengthTicks: ticksFromInches(40),
    sourceJobId: "job",
    sourceJobName: "Job",
    date: 1,
    keep: true,
    note: "",
  };
  const { job, settings } = jobWith([part({ label: "A", lengthIn: 36 })], {
    selectedOffcutIds: ["off-1"],
    mode: "min-stock",
  });
  const out = sequenceSticks(job, settings, { vault: [off] });
  assert.equal(out.ok, true);
  assert.equal(out.sticks.length, 1);
  assert.equal(out.sticks[0]!.source, "offcut");
  assert.equal(out.sticks[0]!.offcutId, "off-1");
  assert.equal(out.buy.length, 0);
});

test("buy list subtracts sticks already on the truck", () => {
  const { job, settings } = jobWith(
    [part({ label: "A", lengthIn: 80, qty: 4 })],
    {
      mode: "min-stock",
      endTrimIn: 0,
      stock: [
        { inches: 96, qty: 0 },
        { inches: 120, qty: 0 },
        { inches: 144, qty: 0 },
        { inches: 192, qty: 1 },
      ],
    },
  );
  const out = sequenceSticks(job, settings);
  assert.equal(out.ok, true);
  const sixteen = out.buy.find((b) => b.lengthTicks === ticksFromInches(192));
  assert.ok(sixteen);
  assert.equal(sixteen!.qty, out.sticks.filter((s) => s.source === "stock").length - 1);
});

test("door list packs, leftover keep uses 16\" default", () => {
  const { job, settings } = jobWith(
    [
      part({ id: "a", label: "DR1 leg", lengthIn: 81.5, qty: 2, group: "DR1", pairKey: "DR1-legs" }),
      part({ id: "b", label: "DR1 head", lengthIn: 32.25, qty: 1, group: "DR1" }),
      part({ id: "c", label: "DR2 leg", lengthIn: 81.5, qty: 2, group: "DR2", pairKey: "DR2-legs" }),
    ],
    { mode: "by-room", endTrimIn: 0 },
  );
  const out = sequenceSticks(job, settings);
  assert.equal(out.ok, true);
  assert.ok(out.sticks.length >= 2);
  const allCuts = out.sticks.flatMap((s) => s.cuts);
  assert.equal(allCuts.length, 5);
  for (const s of out.sticks) {
    if (s.leftoverTicks >= ticksFromInches(16)) assert.equal(s.leftoverKeep, true);
    else assert.equal(s.leftoverKeep, false);
  }
});

test("pairKey parts prefer the same stick", () => {
  const { job, settings } = jobWith(
    [
      part({ id: "p1", label: "L", lengthIn: 40, pairKey: "pair-a" }),
      part({ id: "q", label: "mid", lengthIn: 90 }),
      part({ id: "p2", label: "R", lengthIn: 40, pairKey: "pair-a" }),
    ],
    { mode: "min-stock", endTrimIn: 0 },
  );
  const out = sequenceSticks(job, settings);
  const host = out.sticks.find((s) => s.cuts.some((c) => c.pairKey === "pair-a"));
  assert.ok(host);
  const n = host!.cuts.filter((c) => c.pairKey === "pair-a").length;
  assert.equal(n, 2);
});

test("by-room cut order keeps a group together on a stick", () => {
  const { job, settings } = jobWith(
    [
      part({ id: "d1a", label: "DR1 a", lengthIn: 30, qty: 1, group: "DR1" }),
      part({ id: "d2a", label: "DR2 a", lengthIn: 30, qty: 1, group: "DR2" }),
      part({ id: "d1b", label: "DR1 b", lengthIn: 24, qty: 1, group: "DR1" }),
      part({ id: "d2b", label: "DR2 b", lengthIn: 24, qty: 1, group: "DR2" }),
    ],
    { mode: "by-room", endTrimIn: 0 },
  );
  const out = sequenceSticks(job, settings);
  assert.equal(out.ok, true);
  for (const s of out.sticks) {
    const groups = s.cuts.map((c) => c.group);
    const firstChange = groups.findIndex((g, i) => i > 0 && g !== groups[0]);
    if (firstChange === -1) continue;
    const rest = groups.slice(firstChange);
    assert.ok(rest.every((g) => g !== groups[0]));
  }
});

test("by-room keeps DR1 and DR2 off the same stick when it does not add stock", () => {
  const { job, settings } = jobWith(
    [
      part({ id: "a", label: "DR1 leg", lengthIn: 81.5, qty: 2, group: "DR1" }),
      part({ id: "b", label: "DR1 head", lengthIn: 32.25, qty: 1, group: "DR1" }),
      part({ id: "c", label: "DR2 leg", lengthIn: 81.5, qty: 2, group: "DR2" }),
    ],
    { mode: "by-room", endTrimIn: 0 },
  );
  const out = sequenceSticks(job, settings);
  assert.equal(out.ok, true);
  for (const s of out.sticks) {
    const groups = new Set(s.cuts.map((c) => c.group));
    assert.equal(groups.size, 1, `stick ${s.index} mixed ${[...groups].join(",")}`);
  }
});

test("leftover long enough for a part kind tags as that kind without an inch mark", () => {
  const { job, settings } = jobWith(
    [part({ id: "h", label: "DR2 head", lengthIn: 32.25, group: "DR2" })],
    { mode: "min-stock", endTrimIn: 0 },
  );
  const out = sequenceSticks(job, settings);
  assert.equal(out.ok, true);
  assert.equal(out.sticks.length, 1);
  assert.equal(out.sticks[0]!.leftoverTag, "DR2 head, 63-3/4, paint");
});

test("short leftover tags as leftover, not a part kind", () => {
  const { job, settings } = jobWith(
    [part({ id: "l", label: "DR1 leg", lengthIn: 81.5, group: "DR1" })],
    { mode: "min-stock", endTrimIn: 0 },
  );
  const out = sequenceSticks(job, settings);
  assert.equal(out.ok, true);
  assert.equal(out.sticks[0]!.leftoverTag, "DR1 leftover, 14-1/2, paint");
});

test("min-handling prefers long stock over mixed shorts", () => {
  const { job, settings } = jobWith(
    [part({ label: "A", lengthIn: 50 }), part({ label: "B", lengthIn: 50 })],
    { mode: "min-handling", endTrimIn: 0 },
  );
  const out = sequenceSticks(job, settings);
  assert.equal(out.ok, true);
  const lengths = new Set(out.sticks.map((s) => s.stockLengthTicks));
  assert.equal(lengths.size, 1);
  assert.equal([...lengths][0], ticksFromInches(192));
});

test("regression: pasted 81.5 / 32.25 survive sequenceSticks cut lengthTicks", () => {
  const pasted = parsePastedStickLines(
    "2 @ 81 1/2 DR1 leg\n1 @ 32 1/4 DR1 head\n2 @ 81 1/2 DR2 leg",
    "in-frac",
  );
  assert.equal(pasted.errors.length, 0);
  const allowed = new Set(
    pasted.parts.map((p) => inchesFromTicks(p.lengthTicks)),
  );
  assert.ok(allowed.has(81.5));
  assert.ok(allowed.has(32.25));
  assert.ok(!allowed.has(24.5));
  assert.ok(!allowed.has(12));

  const parts = pasted.parts.map((p, i) =>
    part({
      id: `p${i}`,
      label: p.label,
      lengthIn: inchesFromTicks(p.lengthTicks),
      qty: p.qty,
      group: p.group,
      pairKey: p.pairKey,
    }),
  );
  const { job, settings } = jobWith(parts, { mode: "by-room", endTrimIn: 0 });
  const out = sequenceSticks(job, settings);
  assert.equal(out.ok, true);
  const cutInches = out.sticks.flatMap((s) =>
    s.cuts.map((c) => inchesFromTicks(c.lengthTicks)),
  );
  assert.ok(cutInches.length >= 3);
  for (const n of cutInches) {
    assert.ok(
      allowed.has(n),
      `unexpected cut length ${n}; expected one of ${[...allowed].join(",")}`,
    );
  }
  assert.ok(!cutInches.includes(24.5));
  assert.ok(!cutInches.includes(12));
  assert.ok(cutInches.includes(81.5));
  assert.ok(cutInches.includes(32.25));
});

/* ---------- truck first ---------- */

const FT = (ft: number) => ticksFromInches(ft * 12);

/** Two doors: a pair of 81 1/2" legs and a 32 1/4" head each. */
function twoDoors() {
  return [
    part({ id: "dr1-leg", label: "DR1 leg", lengthIn: 81.5, qty: 2, group: "DR1" }),
    part({ id: "dr1-head", label: "DR1 head", lengthIn: 32.25, group: "DR1" }),
    part({ id: "dr2-leg", label: "DR2 leg", lengthIn: 81.5, qty: 2, group: "DR2" }),
    part({ id: "dr2-head", label: "DR2 head", lengthIn: 32.25, group: "DR2" }),
  ];
}

function rack(qty: Partial<Record<8 | 10 | 12 | 16, number>>) {
  return ([8, 10, 12, 16] as const).map((ft) => ({ inches: ft * 12, qty: qty[ft] ?? 0 }));
}

function boughtCount(out: ReturnType<typeof sequenceSticks>): number {
  return out.buy.reduce((n, line) => n + line.qty, 0);
}

test("truck first: two 16-footers on the truck are cut before anything is bought (By room)", () => {
  const { job, settings } = jobWith(twoDoors(), { mode: "by-room", stock: rack({ 16: 2 }) });
  const out = sequenceSticks(job, settings);
  assert.equal(out.ok, true);
  const truck = out.sticks.filter((s) => s.fromTruck === true);
  assert.equal(truck.length, 2, "both 16-footers are in the plan");
  assert.ok(truck.every((s) => s.stockLengthTicks === FT(16)));
  // Before this rule the same job planned two 8' and two 10' and bought all four.
  assert.deepEqual(out.buy, [{ lengthTicks: FT(8), qty: 1 }]);
  assert.equal(out.sticks.flatMap((s) => s.cuts).length, 6, "every part is still cut");
});

test("truck first: By room uses the room left on a started truck stick before buying", () => {
  const { job, settings } = jobWith(twoDoors(), { mode: "by-room", stock: rack({ 16: 2 }) });
  const out = sequenceSticks(job, settings);
  const shared = out.sticks.find((s) => s.mixedRooms);
  assert.ok(shared, "one stick carries both rooms");
  assert.equal(shared!.fromTruck, true, "and it is a truck stick, not a bought one");
  assert.match(out.reason ?? "", /rooms mixed on stick/);
});

test("truck first: rooms keep their own sticks while the truck has enough", () => {
  const { job, settings } = jobWith(twoDoors(), { mode: "by-room", stock: rack({ 16: 4 }) });
  const out = sequenceSticks(job, settings);
  assert.equal(out.ok, true);
  assert.equal(out.buy.length, 0);
  assert.ok(out.sticks.every((s) => s.fromTruck === true));
  assert.ok(out.sticks.every((s) => !s.mixedRooms), "no need to mix rooms");
});

test("truck first: holds in every mode", () => {
  for (const mode of ["by-room", "min-stock", "min-handling"] as const) {
    const { job, settings } = jobWith(twoDoors(), { mode, stock: rack({ 16: 2 }) });
    const out = sequenceSticks(job, settings);
    assert.equal(out.ok, true, mode);
    assert.equal(out.sticks.filter((s) => s.fromTruck === true).length, 2, mode);
    assert.equal(boughtCount(out), 1, mode);
  }
});

test("truck first: never plans more truck sticks than are on the truck", () => {
  const { job, settings } = jobWith([part({ label: "rail", lengthIn: 90, qty: 3 })], {
    mode: "min-stock",
    stock: rack({ 8: 1 }),
  });
  const out = sequenceSticks(job, settings);
  assert.equal(out.ok, true);
  assert.equal(out.sticks.filter((s) => s.fromTruck === true).length, 1);
  // The other two rails go on one bought 16' (Min stock merges two 8' onto it).
  assert.deepEqual(out.buy, [{ lengthTicks: FT(16), qty: 1 }]);
  assert.equal(out.sticks.flatMap((s) => s.cuts).length, 3);
});

test("truck first: a stick is bought only for a part no truck stick is long enough for", () => {
  const { job, settings } = jobWith(
    [
      part({ label: "long rail", lengthIn: 100 }),
      part({ label: "stile", lengthIn: 40, qty: 2 }),
    ],
    { mode: "min-stock", stock: rack({ 8: 3 }) },
  );
  const out = sequenceSticks(job, settings);
  assert.equal(out.ok, true);
  assert.deepEqual(out.buy, [{ lengthTicks: FT(10), qty: 1 }]);
  const bought = out.sticks.filter((s) => s.fromTruck === false);
  assert.deepEqual(bought.flatMap((s) => s.cuts.map((c) => c.label)), ["long rail"]);
});

test("truck first: the buy list is exactly the sticks marked to buy", () => {
  const { job, settings } = jobWith(
    [part({ label: "A", lengthIn: 80, qty: 5 }), part({ label: "B", lengthIn: 110, qty: 2 })],
    { mode: "min-stock", stock: rack({ 8: 2, 12: 1 }) },
  );
  const out = sequenceSticks(job, settings);
  const marked = new Map<number, number>();
  for (const s of out.sticks) {
    if (s.source === "stock" && !s.fromTruck) {
      marked.set(s.stockLengthTicks, (marked.get(s.stockLengthTicks) ?? 0) + 1);
    }
  }
  assert.deepEqual(
    out.buy,
    [...marked.keys()].sort((a, b) => b - a).map((len) => ({ lengthTicks: len, qty: marked.get(len)! })),
  );
});

test("truck first: vault leftovers still go before truck sticks", () => {
  const off: Offcut = {
    id: "off-1",
    type: "stick",
    materialName: "casing",
    lengthTicks: ticksFromInches(47),
    sourceJobId: "job",
    sourceJobName: "Job",
    date: 1,
    keep: true,
    note: "",
  };
  const { job, settings } = jobWith([part({ label: "head", lengthIn: 32.25 })], {
    mode: "min-stock",
    stock: rack({ 8: 2 }),
    selectedOffcutIds: ["off-1"],
  });
  const out = sequenceSticks(job, settings, { vault: [off] });
  assert.equal(out.sticks.length, 1);
  assert.equal(out.sticks[0]!.source, "offcut");
  assert.equal(out.sticks[0]!.fromTruck, undefined, "a leftover is neither truck nor buy");
});

test("nothing on the truck: every factory stick is one to buy", () => {
  const { job, settings } = jobWith(twoDoors(), { mode: "by-room" });
  const out = sequenceSticks(job, settings);
  assert.ok(out.sticks.length > 0);
  assert.ok(out.sticks.every((s) => s.fromTruck === false));
  assert.equal(boughtCount(out), out.sticks.length);
  // The plan itself is the one from before the truck-first rule.
  assert.deepEqual(
    out.sticks.map((s) => s.stockLengthTicks),
    [FT(8), FT(10), FT(8), FT(10)],
  );
});

test("By room: every stick in the plan has its own id", () => {
  const { job, settings } = jobWith(twoDoors(), { mode: "by-room" });
  const out = sequenceSticks(job, settings);
  const ids = out.sticks.map((s) => s.id);
  assert.equal(new Set(ids).size, ids.length);
});
