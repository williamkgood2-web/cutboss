import { keepStickLeftover } from "../cutboss/leftover.ts";
import { formatInchesFrac } from "../cutboss/parse-length.ts";
import { activeStickMaterial } from "../cutboss/select.ts";
import type {
  Offcut,
  SequencedCut,
  SequencedStick,
  Settings,
  StickBuyLine,
  StickMaterial,
  StickPart,
  StickSequenceResult,
  StickStock,
  StickUnplaced,
  SticksSequence,
} from "../cutboss/types.ts";
import { GRADE_LABEL } from "../cutboss/labels.ts";
import { formatStickStockLabel, formatTicksCompact } from "../cutboss/format.ts";
import { inchesFromTicks, TICKS_PER_INCH } from "../cutboss/units.ts";

/*
 * Stick sequencing — shop practice notes (2026-09-11):
 * - Default mode is by-room: keep room/group pieces together so you finish
 *   one room before jumping, unless it costs more than one extra stick.
 * - Within a stick, cut longest-first (layoutBins) to keep short leftovers usable.
 * - Paired pieces (pairKey) prefer the same stick (clusterPairs + firstFit bias)
 *   so matched jambs/legs stay together on the saw.
 *
 * Truck first (2026-12-07):
 * - A new stick comes off the truck whenever a stick there is long enough.
 *   One is bought only when the truck has nothing left that fits.
 * - By room still gives each room its own sticks, but before buying it uses
 *   the room left on a truck stick an earlier room already started.
 * - With nothing on the truck, plans are the same as before this rule.
 */
export interface StickPackOptions {
  vault: Offcut[];
}

interface Piece {
  id: string;
  partId: string;
  label: string;
  lengthTicks: number;
  group: string;
  pairKey: string;
}

interface Bin {
  id: string;
  source: "stock" | "offcut";
  offcutId?: string;
  stockLengthTicks: number;
  usableTicks: number;
  /** A factory stick that is already on the truck. False for one to buy, and for offcuts. */
  truck: boolean;
  pieces: Piece[];
}

/** Sticks on the truck: length → how many. */
type Truck = Map<number, number>;

function truckFrom(stocks: StickStock[]): Truck {
  const truck: Truck = new Map();
  for (const s of stocks) {
    const qty = Math.max(0, Math.round(s.qty) || 0);
    if (s.lengthTicks <= 0 || qty === 0) continue;
    truck.set(s.lengthTicks, (truck.get(s.lengthTicks) ?? 0) + qty);
  }
  return truck;
}

function usedTicks(bin: Bin, kerf: number): number {
  const n = bin.pieces.length;
  if (n === 0) return 0;
  const parts = bin.pieces.reduce((s, p) => s + p.lengthTicks, 0);
  return parts + Math.max(0, n - 1) * kerf;
}

function remaining(bin: Bin, kerf: number): number {
  return bin.usableTicks - usedTicks(bin, kerf);
}

function canFit(bin: Bin, piece: Piece, kerf: number): boolean {
  const extra = bin.pieces.length === 0 ? 0 : kerf;
  return piece.lengthTicks + extra <= remaining(bin, kerf);
}

function usableForStock(lengthTicks: number, endTrimTicks: number): number {
  return Math.max(0, lengthTicks - 2 * endTrimTicks);
}

function cloneBins(bins: Bin[]): Bin[] {
  return bins.map((b) => ({ ...b, pieces: b.pieces.slice() }));
}

function occupied(bins: Bin[]): Bin[] {
  return bins.filter((b) => b.pieces.length > 0);
}

function expandParts(parts: StickPart[]): Piece[] {
  const out: Piece[] = [];
  for (const part of parts) {
    const qty = Math.max(0, Math.round(part.qty) || 0);
    for (let i = 0; i < qty; i += 1) {
      if (part.lengthTicks <= 0) continue;
      out.push({
        id: `${part.id}#${i}`,
        partId: part.id,
        label: part.label,
        lengthTicks: part.lengthTicks,
        group: part.group,
        pairKey: part.pairKey,
      });
    }
  }
  return out;
}

function sortLongestFirst(pieces: Piece[]): Piece[] {
  return pieces.slice().sort((a, b) => {
    if (b.lengthTicks !== a.lengthTicks) return b.lengthTicks - a.lengthTicks;
    return a.id.localeCompare(b.id);
  });
}

function groupOrderFromParts(parts: StickPart[]): string[] {
  const order: string[] = [];
  for (const p of parts) {
    const g = p.group.trim();
    if (g && !order.includes(g)) order.push(g);
  }
  return order;
}

function pickStockLength(
  needTicks: number,
  stocks: StickStock[],
  policy: "shortest" | "longest",
  endTrimTicks: number,
): number | null {
  const sizes = stocks
    .map((s) => s.lengthTicks)
    .filter((n) => n > 0)
    .sort((a, b) => a - b);
  if (!sizes.length) return null;
  const unique = [...new Set(sizes)];
  const fit = unique.filter((len) => usableForStock(len, endTrimTicks) >= needTicks);
  if (fit.length) {
    return policy === "shortest" ? fit[0]! : fit[fit.length - 1]!;
  }
  const longest = unique[unique.length - 1]!;
  if (usableForStock(longest, endTrimTicks) >= needTicks) return longest;
  return null;
}

/** What is still on the truck once the sticks already in the plan are taken off it. */
function truckFree(bins: Bin[], truck: Truck): Truck {
  const free: Truck = new Map(truck);
  for (const b of bins) {
    if (!b.truck || b.pieces.length === 0) continue;
    free.set(b.stockLengthTicks, (free.get(b.stockLengthTicks) ?? 0) - 1);
  }
  return free;
}

function pickTruckLength(
  needTicks: number,
  free: Truck,
  policy: "shortest" | "longest",
  endTrimTicks: number,
): number | null {
  const fit = [...free.entries()]
    .filter(([len, n]) => n > 0 && usableForStock(len, endTrimTicks) >= needTicks)
    .map(([len]) => len)
    .sort((a, b) => a - b);
  if (!fit.length) return null;
  return policy === "shortest" ? fit[0]! : fit[fit.length - 1]!;
}

function makeStockBin(
  id: string,
  lengthTicks: number,
  endTrimTicks: number,
  truck: boolean,
): Bin {
  return {
    id,
    source: "stock",
    stockLengthTicks: lengthTicks,
    usableTicks: usableForStock(lengthTicks, endTrimTicks),
    truck,
    pieces: [],
  };
}

function makeOffcutBin(off: Offcut): Bin | null {
  const len = off.lengthTicks ?? 0;
  if (len <= 0) return null;
  return {
    id: `off-${off.id}`,
    source: "offcut",
    offcutId: off.id,
    stockLengthTicks: len,
    usableTicks: len,
    truck: false,
    pieces: [],
  };
}

function firstFit(
  pieces: Piece[],
  bins: Bin[],
  stocks: StickStock[],
  truck: Truck,
  spill: Bin[],
  kerf: number,
  endTrimTicks: number,
  policy: "shortest" | "longest",
  nextId: () => string,
): { bins: Bin[]; unplaced: Piece[] } {
  const unplaced: Piece[] = [];
  for (const piece of pieces) {
    let placed = false;
    // Prefer a bin that already holds this pairKey so matched pieces stay together.
    const candidates = piece.pairKey
      ? [
          ...bins.filter((b) => b.pieces.some((p) => p.pairKey === piece.pairKey)),
          ...bins.filter((b) => !b.pieces.some((p) => p.pairKey === piece.pairKey)),
        ]
      : bins;
    for (const bin of candidates) {
      if (canFit(bin, piece, kerf)) {
        bin.pieces.push(piece);
        placed = true;
        break;
      }
    }
    if (placed) continue;
    // A new stick: off the truck if one there is long enough.
    const onTruck = pickTruckLength(
      piece.lengthTicks,
      truckFree([...spill, ...bins], truck),
      policy,
      endTrimTicks,
    );
    if (onTruck == null) {
      // Nothing left on the truck for this piece. Before buying, use the room
      // left on a truck stick an earlier room already started.
      const started = spill.find((b) => b.truck && canFit(b, piece, kerf));
      if (started) {
        started.pieces.push(piece);
        continue;
      }
    }
    const size = onTruck ?? pickStockLength(piece.lengthTicks, stocks, policy, endTrimTicks);
    if (size == null || usableForStock(size, endTrimTicks) < piece.lengthTicks) {
      unplaced.push(piece);
      continue;
    }
    const bin = makeStockBin(nextId(), size, endTrimTicks, onTruck != null);
    bin.pieces.push(piece);
    bins.push(bin);
  }
  return { bins, unplaced };
}

function tryMoveLastFromPoor(bins: Bin[], kerf: number): boolean {
  const poor = occupied(bins)
    .map((b) => ({
      b,
      rem: remaining(b, kerf),
      fill: b.usableTicks <= 0 ? 1 : usedTicks(b, kerf) / b.usableTicks,
    }))
    .filter((x) => x.fill < 0.55 && x.b.pieces.length > 0)
    .sort((a, c) => c.rem - a.rem || a.b.id.localeCompare(c.b.id));

  for (const { b } of poor) {
    const last = b.pieces[b.pieces.length - 1];
    if (!last) continue;
    const others = occupied(bins)
      .filter((o) => o.id !== b.id)
      .sort((a, c) => remaining(a, kerf) - remaining(c, kerf) || a.id.localeCompare(c.id));
    for (const o of others) {
      if (!canFit(o, last, kerf)) continue;
      b.pieces.pop();
      o.pieces.push(last);
      return true;
    }
  }
  return false;
}

function tryEmptyOne(bins: Bin[], kerf: number): boolean {
  // A stick to buy is emptied before one that is already on the truck.
  const srcs = occupied(bins).sort(
    (a, b) =>
      Number(a.truck) - Number(b.truck) ||
      a.pieces.length - b.pieces.length ||
      remaining(b, kerf) - remaining(a, kerf) ||
      a.id.localeCompare(b.id),
  );
  for (const src of srcs) {
    if (src.source === "offcut") continue;
    const snapshot = src.pieces.slice();
    const moved: { to: Bin; p: Piece }[] = [];
    let ok = true;
    for (const p of snapshot) {
      const dest = occupied(bins).find((d) => d.id !== src.id && canFit(d, p, kerf));
      if (!dest) {
        ok = false;
        break;
      }
      src.pieces = src.pieces.filter((x) => x.id !== p.id);
      dest.pieces.push(p);
      moved.push({ to: dest, p });
    }
    if (ok && src.pieces.length === 0) return true;
    for (const m of moved) {
      m.to.pieces = m.to.pieces.filter((x) => x.id !== m.p.id);
    }
    src.pieces = snapshot;
  }
  return false;
}

function trySwaps(bins: Bin[], kerf: number, deadline: number): boolean {
  const occ = occupied(bins);
  for (let bi = 0; bi < occ.length; bi += 1) {
    if (Date.now() > deadline) return false;
    for (let bj = bi + 1; bj < occ.length; bj += 1) {
      const A = occ[bi]!;
      const B = occ[bj]!;
      for (let pi = 0; pi < A.pieces.length; pi += 1) {
        for (let pj = 0; pj < B.pieces.length; pj += 1) {
          const pa = A.pieces[pi]!;
          const pb = B.pieces[pj]!;
          A.pieces[pi] = pb;
          B.pieces[pj] = pa;
          const fit = usedTicks(A, kerf) <= A.usableTicks && usedTicks(B, kerf) <= B.usableTicks;
          if (fit && tryEmptyOne(bins, kerf)) return true;
          A.pieces[pi] = pa;
          B.pieces[pj] = pb;
        }
      }
    }
  }
  return false;
}

function tryMergeStock(
  bins: Bin[],
  spill: Bin[],
  stocks: StickStock[],
  truck: Truck,
  kerf: number,
  endTrimTicks: number,
  policy: "shortest" | "longest",
): boolean {
  const occ = occupied(bins)
    .filter((b) => b.source === "stock")
    .sort(
      (a, b) => usedTicks(a, kerf) - usedTicks(b, kerf) || a.id.localeCompare(b.id),
    );
  for (let i = 0; i < occ.length; i += 1) {
    for (let j = i + 1; j < occ.length; j += 1) {
      const a = occ[i]!;
      const b = occ[j]!;
      const pieces = [...a.pieces, ...b.pieces];
      const need =
        pieces.reduce((s, p) => s + p.lengthTicks, 0) + Math.max(0, pieces.length - 1) * kerf;
      // The two sticks go back on the truck, then the merged one comes off it
      // if a stick there is long enough. Two truck sticks are never traded
      // for one to buy.
      const free = truckFree([...spill, ...bins], truck);
      for (const src of [a, b]) {
        if (src.truck) free.set(src.stockLengthTicks, (free.get(src.stockLengthTicks) ?? 0) + 1);
      }
      const onTruck = pickTruckLength(need, free, policy, endTrimTicks);
      if (onTruck == null && (a.truck || b.truck)) continue;
      const size = onTruck ?? pickStockLength(need, stocks, policy, endTrimTicks);
      if (size == null) continue;
      a.pieces = pieces;
      a.offcutId = undefined;
      a.source = "stock";
      a.truck = onTruck != null;
      a.stockLengthTicks = size;
      a.usableTicks = usableForStock(size, endTrimTicks);
      b.pieces = [];
      return true;
    }
  }
  return false;
}

function improve(
  bins: Bin[],
  spill: Bin[],
  stocks: StickStock[],
  truck: Truck,
  kerf: number,
  endTrimTicks: number,
  deadline: number,
  policy: "shortest" | "longest",
): Bin[] {
  let guard = 0;
  while (guard < 60 && Date.now() < deadline) {
    guard += 1;
    if (tryMoveLastFromPoor(bins, kerf)) continue;
    if (tryMergeStock(bins, spill, stocks, truck, kerf, endTrimTicks, policy)) continue;
    if (tryEmptyOne(bins, kerf)) continue;
    if (trySwaps(bins, kerf, deadline)) continue;
    break;
  }
  return bins.filter((b) => b.pieces.length > 0);
}

function clusterPairs(bins: Bin[], kerf: number): void {
  const items = occupied(bins).flatMap((b) => b.pieces.map((p) => ({ p, bin: b })));
  const keys = new Map<string, typeof items>();
  for (const item of items) {
    if (!item.p.pairKey) continue;
    const arr = keys.get(item.p.pairKey) ?? [];
    arr.push(item);
    keys.set(item.p.pairKey, arr);
  }
  const keyList = [...keys.keys()].sort();
  for (const key of keyList) {
    const group = keys.get(key)!;
    if (group.length < 2) continue;
    const counts = new Map<string, number>();
    for (const g of group) counts.set(g.bin.id, (counts.get(g.bin.id) ?? 0) + 1);
    const targetId = [...counts.entries()].sort(
      (a, b) => b[1] - a[1] || a[0].localeCompare(b[0]),
    )[0]![0];
    const target = bins.find((b) => b.id === targetId);
    if (!target) continue;
    for (const item of group) {
      if (item.bin.id === target.id) continue;
      if (!canFit(target, item.p, kerf)) continue;
      item.bin.pieces = item.bin.pieces.filter((p) => p.id !== item.p.id);
      target.pieces.push(item.p);
      item.bin = target;
    }
  }
}

/**
 * If tidying up emptied a truck stick, a stick that was going to be bought
 * takes its place: the same length if there is one, else the shortest that holds it.
 */
function preferTruck(
  bins: Bin[],
  spill: Bin[],
  truck: Truck,
  kerf: number,
  endTrimTicks: number,
): void {
  for (const bin of occupied(bins)) {
    if (bin.source !== "stock" || bin.truck) continue;
    const free = truckFree([...spill, ...bins], truck);
    const len =
      (free.get(bin.stockLengthTicks) ?? 0) > 0
        ? bin.stockLengthTicks
        : pickTruckLength(usedTicks(bin, kerf), free, "shortest", endTrimTicks);
    if (len == null) continue;
    bin.truck = true;
    bin.stockLengthTicks = len;
    bin.usableTicks = usableForStock(len, endTrimTicks);
  }
}

/**
 * `spill` is the sticks earlier rooms already started (By room only). They
 * count against the truck, and their spare room is used before buying.
 */
function packRun(
  pieces: Piece[],
  offcuts: Offcut[],
  stocks: StickStock[],
  truck: Truck,
  spill: Bin[],
  kerf: number,
  endTrimTicks: number,
  policy: "shortest" | "longest",
  deadline: number,
  nextId: () => string,
): { bins: Bin[]; unplaced: Piece[] } {
  const bins: Bin[] = [];
  const offs = offcuts.slice().sort((a, b) => {
    const la = a.lengthTicks ?? 0;
    const lb = b.lengthTicks ?? 0;
    if (la !== lb) return la - lb;
    return a.id.localeCompare(b.id);
  });
  for (const off of offs) {
    const bin = makeOffcutBin(off);
    if (bin) bins.push(bin);
  }
  const { bins: packed, unplaced } = firstFit(
    pieces,
    bins,
    stocks,
    truck,
    spill,
    kerf,
    endTrimTicks,
    policy,
    nextId,
  );
  improve(packed, spill, stocks, truck, kerf, endTrimTicks, deadline, policy);
  clusterPairs(packed, kerf);
  preferTruck(packed, spill, truck, kerf, endTrimTicks);
  return { bins: packed.filter((b) => b.pieces.length > 0), unplaced };
}

function mixedRooms(bin: Bin): boolean {
  const groups = new Set(bin.pieces.map((p) => p.group.trim()).filter(Boolean));
  return groups.size > 1;
}

function leftoverKind(pieces: Piece[], leftoverTicks: number): string {
  if (!pieces.length || leftoverTicks <= 0) return "leftover";
  const group = pieces[pieces.length - 1]?.group.trim() ?? "";
  const pool = group ? pieces.filter((p) => p.group.trim() === group) : pieces;
  const shortest = pool
    .slice()
    .sort((a, b) => a.lengthTicks - b.lengthTicks || a.id.localeCompare(b.id))[0];
  if (!shortest || leftoverTicks < shortest.lengthTicks) return "leftover";
  const tokens = shortest.label.trim().split(/\s+/);
  const last = tokens[tokens.length - 1] ?? "";
  if (!last || last.toUpperCase() === group.toUpperCase()) return "leftover";
  return last;
}

function leftoverTag(
  bin: Bin,
  leftoverTicks: number,
  grade: StickMaterial["grade"],
): string {
  if (leftoverTicks <= 0) return "";
  const groups = bin.pieces.map((p) => p.group.trim()).filter(Boolean);
  const group = groups[groups.length - 1] ?? "";
  const kind = leftoverKind(bin.pieces, leftoverTicks);
  const size = formatInchesFrac(inchesFromTicks(leftoverTicks), 16).replace(/"$/, "");
  const gradeLabel = GRADE_LABEL[grade].toLowerCase();
  if (group) return `${group} ${kind}, ${size}, ${gradeLabel}`;
  return `${kind}, ${size}, ${gradeLabel}`;
}

function layoutBins(
  bins: Bin[],
  kerf: number,
  endTrimTicks: number,
  mode: SticksSequence,
  groupOrder: string[],
  keepTicks: number,
  material: StickMaterial,
): SequencedStick[] {
  return bins.map((bin, i) => {
    const pieces = bin.pieces.slice();
    if (mode === "by-room") {
      pieces.sort((a, b) => {
        const ia = a.group && groupOrder.includes(a.group) ? groupOrder.indexOf(a.group) : 9999;
        const ib = b.group && groupOrder.includes(b.group) ? groupOrder.indexOf(b.group) : 9999;
        if (ia !== ib) return ia - ib;
        if (b.lengthTicks !== a.lengthTicks) return b.lengthTicks - a.lengthTicks;
        return a.id.localeCompare(b.id);
      });
    } else {
      pieces.sort((a, b) => {
        if (b.lengthTicks !== a.lengthTicks) return b.lengthTicks - a.lengthTicks;
        return a.id.localeCompare(b.id);
      });
    }
    const leftTrim = bin.source === "stock" ? endTrimTicks : 0;
    let cursor = leftTrim;
    const cuts: SequencedCut[] = pieces.map((p, ci) => {
      const cut: SequencedCut = {
        id: `${bin.id}-c${ci}-${p.id}`,
        partId: p.partId,
        label: p.label,
        lengthTicks: p.lengthTicks,
        group: p.group,
        pairKey: p.pairKey,
        fromLeftTicks: cursor,
        done: false,
      };
      cursor += p.lengthTicks;
      if (ci < pieces.length - 1) cursor += kerf;
      return cut;
    });
    const leftover = remaining({ ...bin, pieces }, kerf);
    const keep = keepStickLeftover(leftover, keepTicks);
    const stockLabel =
      bin.source === "offcut"
        ? `offcut ${formatInchesFrac(inchesFromTicks(bin.stockLengthTicks), 16)}`
        : formatStickStockLabel(bin.stockLengthTicks);
    return {
      id: bin.id,
      index: i + 1,
      source: bin.source,
      offcutId: bin.offcutId,
      stockLengthTicks: bin.stockLengthTicks,
      stockLabel,
      ...(bin.source === "stock" ? { fromTruck: bin.truck } : {}),
      cuts,
      leftoverTicks: leftover,
      leftoverKeep: keep,
      leftoverTag: leftoverTag({ ...bin, pieces }, leftover, material.grade),
      mixedRooms: mixedRooms({ ...bin, pieces }),
    };
  });
}

/** The sticks in the plan that are not already on the truck. */
function buyList(sticks: SequencedStick[]): StickBuyLine[] {
  const needed = new Map<number, number>();
  for (const s of sticks) {
    if (s.source !== "stock" || s.fromTruck) continue;
    needed.set(s.stockLengthTicks, (needed.get(s.stockLengthTicks) ?? 0) + 1);
  }
  return [...needed.keys()]
    .sort((a, b) => b - a)
    .map((len) => ({ lengthTicks: len, qty: needed.get(len)! }));
}

function unplacedMessage(
  piece: Piece,
  stocks: StickStock[],
  endTrimTicks: number,
): string {
  const longest = stocks.reduce((m, s) => Math.max(m, s.lengthTicks), 0);
  const longestLabel = longest
    ? formatStickStockLabel(longest)
    : "your stock";
  const partLabel = formatTicksCompact(piece.lengthTicks, {
    precision: 16,
    unit: "ft-in-frac",
  });
  const needFt = Math.ceil(inchesFromTicks(piece.lengthTicks + 2 * endTrimTicks) / 12);
  const longestFt = longest ? Math.round(inchesFromTicks(longest) / 12) : 0;
  const suggestFt = Math.max(needFt, longestFt + 2);
  return `${piece.label} ${partLabel} is longer than your longest stick (${longestLabel}). Split the part or add ${suggestFt}' stock.`;
}

function sortPiecesForMode(pieces: Piece[], mode: SticksSequence, groupOrder: string[]): Piece[] {
  if (mode !== "by-room") return sortLongestFirst(pieces);
  return pieces.slice().sort((a, b) => {
    const ia = a.group && groupOrder.includes(a.group) ? groupOrder.indexOf(a.group) : 9999;
    const ib = b.group && groupOrder.includes(b.group) ? groupOrder.indexOf(b.group) : 9999;
    if (ia !== ib) return ia - ib;
    if (b.lengthTicks !== a.lengthTicks) return b.lengthTicks - a.lengthTicks;
    return a.id.localeCompare(b.id);
  });
}

export function sequenceSticks(
  job: { stickMaterials: StickMaterial[]; activeStickMaterialId: string },
  settings: Settings,
  options: StickPackOptions = { vault: [] },
): StickSequenceResult {
  const material = activeStickMaterial(job as Parameters<typeof activeStickMaterial>[0]);
  const mode = settings.sticksSequence;
  const empty: StickSequenceResult = {
    ok: false,
    reason: "Add parts before sequencing.",
    mode,
    sticks: [],
    unplaced: [],
    buy: [],
    yieldPct: 0,
    leftoverTicks: 0,
    usedOffcutIds: [],
  };
  if (!material.parts.length) return empty;
  const piecesAll = expandParts(material.parts);
  if (!piecesAll.length) {
    return { ...empty, reason: "Parts need a length before sequencing." };
  }

  const kerf = Math.max(0, material.kerfTicks);
  const endTrim = Math.max(0, material.endTrimTicks);
  const stocks =
    material.stockLengths.length > 0
      ? material.stockLengths
      : [
          { lengthTicks: 96 * TICKS_PER_INCH, qty: 0 },
          { lengthTicks: 120 * TICKS_PER_INCH, qty: 0 },
          { lengthTicks: 144 * TICKS_PER_INCH, qty: 0 },
          { lengthTicks: 192 * TICKS_PER_INCH, qty: 0 },
        ];
  const selected = new Set(material.selectedOffcutIds);
  const offcuts = options.vault.filter(
    (o) =>
      selected.has(o.id) &&
      o.type === "stick" &&
      o.keep &&
      (o.lengthTicks ?? 0) > 0,
  );
  const groupOrder = groupOrderFromParts(material.parts);
  const deadline = Date.now() + 180;

  const longestFirst = sortLongestFirst(piecesAll);
  const policy: "shortest" | "longest" = mode === "min-handling" ? "longest" : "shortest";

  const truck = truckFrom(material.stockLengths);
  const counter = (prefix = "") => {
    let seq = 0;
    return () => `${prefix}stk-${++seq}`;
  };

  const primary = packRun(
    longestFirst,
    offcuts,
    stocks,
    truck,
    [],
    kerf,
    endTrim,
    policy,
    deadline,
    counter(),
  );

  let bins = primary.bins;
  let unplaced = primary.unplaced;

  if (mode === "by-room") {
    const byGroup = new Map<string, Piece[]>();
    for (const p of piecesAll) {
      const g = p.group.trim() && groupOrder.includes(p.group) ? p.group : "";
      const arr = byGroup.get(g) ?? [];
      arr.push(p);
      byGroup.set(g, arr);
    }
    const gBins: Bin[] = [];
    const gUnplaced: Piece[] = [];
    let leftoverOffcuts = offcuts.slice();
    let room = 0;
    for (const g of [...groupOrder, ""]) {
      const gp = byGroup.get(g);
      if (!gp?.length) continue;
      room += 1;
      const run = packRun(
        sortLongestFirst(gp),
        leftoverOffcuts,
        stocks,
        truck,
        gBins,
        kerf,
        endTrim,
        "shortest",
        deadline,
        // Each room numbers its own sticks, so the room goes in the id to keep ids unique.
        counter(`r${room}-`),
      );
      gBins.push(...run.bins);
      gUnplaced.push(...run.unplaced);
      const used = new Set(
        run.bins.filter((b) => b.offcutId).map((b) => b.offcutId as string),
      );
      leftoverOffcuts = leftoverOffcuts.filter((o) => !used.has(o.id));
    }
    if (gUnplaced.length <= unplaced.length && gBins.length <= bins.length + 1) {
      bins = gBins;
      unplaced = gUnplaced;
    }
  }

  const sticks = layoutBins(
    bins,
    kerf,
    endTrim,
    mode,
    groupOrder,
    settings.leftoverKeepStickTicks,
    material,
  );

  const unplacedRows: StickUnplaced[] = unplaced.map((p) => ({
    partId: p.partId,
    label: p.label,
    lengthTicks: p.lengthTicks,
    message: unplacedMessage(p, stocks, endTrim),
  }));

  const partTicks = sticks.reduce(
    (s, st) => s + st.cuts.reduce((n, c) => n + c.lengthTicks, 0),
    0,
  );
  const stockTicks = sticks.reduce((s, st) => s + st.stockLengthTicks, 0);
  const leftoverTicks = sticks.reduce((s, st) => s + st.leftoverTicks, 0);
  const yieldPct = stockTicks > 0 ? Math.round((partTicks / stockTicks) * 1000) / 10 : 0;
  const usedOffcutIds = sticks
    .filter((s) => s.source === "offcut" && s.offcutId)
    .map((s) => s.offcutId!);

  const notes: string[] = [];
  if (unplacedRows.length) notes.push(unplacedRows.map((u) => u.message).join(" "));
  if (mode === "by-room") {
    notes.push(
      ...sticks.filter((s) => s.mixedRooms).map((s) => `rooms mixed on stick ${s.index}`),
    );
  }

  const reason = notes.filter(Boolean).join(" ") || undefined;
  return {
    ok: unplacedRows.length === 0,
    reason,
    mode,
    sticks,
    unplaced: unplacedRows,
    buy: buyList(sticks),
    yieldPct,
    leftoverTicks,
    usedOffcutIds,
  };
}

export const __packInternals = {
  usedTicks,
  remaining,
  canFit,
  usableForStock,
  expandParts,
  pickStockLength,
};
