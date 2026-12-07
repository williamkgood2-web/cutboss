import { keepSheetLeftover } from "../cutboss/leftover.ts";
import { formatSheetChip, formatSheetFeetName, formatShopFrac } from "../cutboss/format.ts";
import { GRADE_LABEL } from "../cutboss/labels.ts";
import { activeSheetMaterial } from "../cutboss/select.ts";
import type {
  Grade,
  GrainDir,
  Offcut,
  SequencedSheet,
  SequencedSheetCut,
  SequencedSheetLeftover,
  SequencedStrip,
  Settings,
  SheetBuyLine,
  SheetGrainAlong,
  SheetMaterial,
  SheetPart,
  SheetSequenceResult,
  SheetStock,
  SheetUnplaced,
  SheetsSequence,
} from "../cutboss/types.ts";
import { TICKS_PER_INCH } from "../cutboss/units.ts";

/*
 * Sheet sequencing — shop practice notes (2026-09-11):
 * - Prefer rip-then-crosscut (by-rip-width): rip all matching strip widths,
 *   stack strips, then crosscut — fewer sheet flips and less handling.
 *   Default for panel-saw / production style (keep as DEFAULT_SETTINGS).
 * - by-sheet finishes one sheet before opening the next (good for tight space).
 * - crosscut-first: safer solo on a contractor table saw / no outfeed / large 4×8.
 *   HONESTY: nesting still uses the guillotine rip-strip packer (same fill as
 *   by-sheet — one sheet at a time). We do NOT yet re-solve stage-1 crosscut
 *   shelves; procedure / next-cut / share-text order blanking (crosscut lengths)
 *   before finishing rips so the shop can break the sheet into manageable
 *   blanks first, then rip. See cutboss-qa/crosscut-first-research.md.
 * - Grain: grainAlong is the factory grain axis (length = 96" long edge /
 *   Will Vertical; width = 48" short edge / Will Horizontal).
 *   part grain with-sheet / across / dont-care orients relative to that.
 * - Paired parts (pairKey) cluster onto the same sheet when they fit.
 *
 * Truck first (2026-12-07):
 * - A new sheet comes off the truck whenever a sheet there takes the part.
 *   One is bought only when the truck has nothing left that fits.
 * - With nothing on the truck, plans are the same as before this rule.
 */
export interface SheetPackOptions {
  vault: Offcut[];
}

type RipAlong = "length" | "width";

interface Piece {
  id: string;
  partId: string;
  label: string;
  group: string;
  pairKey: string;
  grain: GrainDir;
  rawW: number;
  rawL: number;
}

interface Orient {
  stripW: number;
  along: number;
}

interface Placed {
  piece: Piece;
  along: number;
}

interface Strip {
  id: string;
  widthTicks: number;
  alongTicks: number;
  pieces: Placed[];
}

interface SheetBin {
  id: string;
  source: "stock" | "offcut";
  offcutId?: string;
  stockW: number;
  stockL: number;
  ripAlong: RipAlong;
  usableStack: number;
  usableAlong: number;
  firstEdgeTrim: number;
  /** A factory sheet that is already on the truck. False for one to buy, and for offcuts. */
  truck: boolean;
  strips: Strip[];
}

/** Sheets on the truck: "width x length" → how many. */
type Truck = Map<string, number>;

function sizeKey(widthTicks: number, lengthTicks: number): string {
  return `${widthTicks}x${lengthTicks}`;
}

function truckFrom(stocks: SheetStock[]): Truck {
  const truck: Truck = new Map();
  for (const s of stocks) {
    const qty = Math.max(0, Math.round(s.qty) || 0);
    if (s.widthTicks <= 0 || s.lengthTicks <= 0 || qty === 0) continue;
    const k = sizeKey(s.widthTicks, s.lengthTicks);
    truck.set(k, (truck.get(k) ?? 0) + qty);
  }
  return truck;
}

/**
 * Tidy a computed size onto the working fraction, but never coarser than 1/32:
 * a part someone typed in 32nds must come out of the plan at that size.
 * (Before lengths were stored in 64ths this could round only to 1/8 or 1/4.)
 */
function snapTicks(ticks: number, precision: Settings["precision"]): number {
  const step = Math.max(1, Math.round(TICKS_PER_INCH / Math.max(precision, 32)));
  return Math.round(ticks / step) * step;
}

function usedAlong(strip: Strip, kerf: number): number {
  const n = strip.pieces.length;
  if (n === 0) return 0;
  const parts = strip.pieces.reduce((s, p) => s + p.along, 0);
  return parts + Math.max(0, n - 1) * kerf;
}

function remainingAlong(strip: Strip, kerf: number): number {
  return strip.alongTicks - usedAlong(strip, kerf);
}

function usedStack(bin: SheetBin, kerf: number): number {
  const n = bin.strips.length;
  if (n === 0) return 0;
  const w = bin.strips.reduce((s, st) => s + st.widthTicks, 0);
  return w + Math.max(0, n - 1) * kerf;
}

function remainingStack(bin: SheetBin, kerf: number): number {
  return bin.usableStack - usedStack(bin, kerf);
}

function canFitAlong(strip: Strip, along: number, kerf: number): boolean {
  const extra = strip.pieces.length === 0 ? 0 : kerf;
  return along + extra <= remainingAlong(strip, kerf);
}

function canOpenStrip(bin: SheetBin, stripW: number, along: number, kerf: number): boolean {
  if (along > bin.usableAlong) return false;
  const extra = bin.strips.length === 0 ? 0 : kerf;
  return stripW + extra <= remainingStack(bin, kerf);
}

function orients(piece: Piece, ripAlong: RipAlong, grainAlong: SheetGrainAlong): Orient[] {
  const same = ripAlong === grainAlong;
  const withO: Orient = same
    ? { stripW: piece.rawW, along: piece.rawL }
    : { stripW: piece.rawL, along: piece.rawW };
  const acrossO: Orient = same
    ? { stripW: piece.rawL, along: piece.rawW }
    : { stripW: piece.rawW, along: piece.rawL };
  if (piece.grain === "with-sheet") return [withO];
  if (piece.grain === "across") return [acrossO];
  const seen = new Set<string>();
  const out: Orient[] = [];
  for (const o of [withO, acrossO]) {
    const k = `${o.stripW}x${o.along}`;
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(o);
  }
  return out;
}

function preferredOrient(
  piece: Piece,
  ripAlong: RipAlong,
  grainAlong: SheetGrainAlong,
): Orient {
  return orients(piece, ripAlong, grainAlong)[0]!;
}

function usableDims(
  stockW: number,
  stockL: number,
  ripAlong: RipAlong,
  trim: number,
  trimAll: boolean,
  isOffcut: boolean,
): { stack: number; along: number; firstTrim: number } {
  const stackDim = ripAlong === "length" ? stockW : stockL;
  const alongDim = ripAlong === "length" ? stockL : stockW;
  if (isOffcut) return { stack: stackDim, along: alongDim, firstTrim: 0 };
  const firstTrim = Math.max(0, trim);
  const stackTrim = firstTrim + (trimAll ? firstTrim : 0);
  const alongTrim = trimAll ? 2 * firstTrim : 0;
  return {
    stack: Math.max(0, stackDim - stackTrim),
    along: Math.max(0, alongDim - alongTrim),
    firstTrim,
  };
}

function expandParts(parts: SheetPart[], oversize: number, precision: Settings["precision"]): Piece[] {
  const out: Piece[] = [];
  for (const part of parts) {
    const qty = Math.max(0, Math.round(part.qty) || 0);
    const rawW = snapTicks(part.widthTicks + 2 * oversize, precision);
    const rawL = snapTicks(part.lengthTicks + 2 * oversize, precision);
    if (rawW <= 0 || rawL <= 0) continue;
    for (let i = 0; i < qty; i += 1) {
      out.push({
        id: `${part.id}#${i}`,
        partId: part.id,
        label: part.label,
        group: part.group,
        pairKey: part.pairKey,
        grain: part.grain,
        rawW,
        rawL,
      });
    }
  }
  return out;
}

function sortPieces(
  pieces: Piece[],
  ripAlong: RipAlong,
  grainAlong: SheetGrainAlong,
): Piece[] {
  return pieces.slice().sort((a, b) => {
    const oa = preferredOrient(a, ripAlong, grainAlong);
    const ob = preferredOrient(b, ripAlong, grainAlong);
    if (ob.stripW !== oa.stripW) return ob.stripW - oa.stripW;
    if (ob.along !== oa.along) return ob.along - oa.along;
    return a.id.localeCompare(b.id);
  });
}

function makeStockBin(
  id: string,
  stockW: number,
  stockL: number,
  ripAlong: RipAlong,
  trim: number,
  trimAll: boolean,
  truck: boolean,
): SheetBin {
  const u = usableDims(stockW, stockL, ripAlong, trim, trimAll, false);
  return {
    id,
    source: "stock",
    stockW,
    stockL,
    ripAlong,
    usableStack: u.stack,
    usableAlong: u.along,
    firstEdgeTrim: u.firstTrim,
    truck,
    strips: [],
  };
}

function makeOffcutBin(off: Offcut, ripAlong: RipAlong): SheetBin | null {
  const w = off.widthTicks ?? 0;
  const l = off.lengthTicks ?? 0;
  if (w <= 0 || l <= 0) return null;
  const long = Math.max(w, l);
  const short = Math.min(w, l);
  const stockW = short;
  const stockL = long;
  const u = usableDims(stockW, stockL, "length", 0, false, true);
  return {
    id: `off-${off.id}`,
    source: "offcut",
    offcutId: off.id,
    stockW,
    stockL,
    ripAlong,
    usableStack: u.stack,
    usableAlong: u.along,
    firstEdgeTrim: 0,
    truck: false,
    strips: [],
  };
}

function pieceFitsUsable(
  piece: Piece,
  stack: number,
  along: number,
  ripAlong: RipAlong,
  grainAlong: SheetGrainAlong,
): boolean {
  return orients(piece, ripAlong, grainAlong).some((o) => o.stripW <= stack && o.along <= along);
}

/**
 * The size for a new sheet: the first size in the rack that takes the part and
 * is still on the truck, else the first that takes the part (one to buy).
 * `free` is what is left on the truck; a truck sheet picked here comes off it.
 */
function pickStock(
  piece: Piece,
  stocks: SheetStock[],
  free: Truck,
  ripAlong: RipAlong,
  grainAlong: SheetGrainAlong,
  trim: number,
  trimAll: boolean,
): { widthTicks: number; lengthTicks: number; truck: boolean } | null {
  const fits = stocks.filter((s) => {
    if (s.widthTicks <= 0 || s.lengthTicks <= 0) return false;
    const u = usableDims(s.widthTicks, s.lengthTicks, ripAlong, trim, trimAll, false);
    return pieceFitsUsable(piece, u.stack, u.along, ripAlong, grainAlong);
  });
  const onTruck = fits.find((s) => (free.get(sizeKey(s.widthTicks, s.lengthTicks)) ?? 0) > 0);
  if (onTruck) {
    const k = sizeKey(onTruck.widthTicks, onTruck.lengthTicks);
    free.set(k, (free.get(k) ?? 0) - 1);
    return { widthTicks: onTruck.widthTicks, lengthTicks: onTruck.lengthTicks, truck: true };
  }
  const first = fits[0];
  return first ? { widthTicks: first.widthTicks, lengthTicks: first.lengthTicks, truck: false } : null;
}

function matchingStrips(bin: SheetBin, stripW: number): Strip[] {
  return bin.strips.filter((st) => st.widthTicks === stripW);
}

function placeOnBin(
  bin: SheetBin,
  piece: Piece,
  ripAlong: RipAlong,
  grainAlong: SheetGrainAlong,
  kerf: number,
  nextStripId: () => string,
): boolean {
  const opts = orients(piece, ripAlong, grainAlong);
  const ranked = opts.slice().sort((a, b) => {
    const am = matchingStrips(bin, a.stripW).some((st) => canFitAlong(st, a.along, kerf));
    const bm = matchingStrips(bin, b.stripW).some((st) => canFitAlong(st, b.along, kerf));
    if (am !== bm) return am ? -1 : 1;
    return a.stripW - b.stripW;
  });
  for (const o of ranked) {
    for (const strip of matchingStrips(bin, o.stripW)) {
      if (!canFitAlong(strip, o.along, kerf)) continue;
      strip.pieces.push({ piece, along: o.along });
      return true;
    }
  }
  for (const o of ranked) {
    if (!canOpenStrip(bin, o.stripW, o.along, kerf)) continue;
    const strip: Strip = {
      id: nextStripId(),
      widthTicks: o.stripW,
      alongTicks: bin.usableAlong,
      pieces: [{ piece, along: o.along }],
    };
    bin.strips.push(strip);
    return true;
  }
  return false;
}

function fillSheet(
  pieces: Piece[],
  bin: SheetBin,
  ripAlong: RipAlong,
  grainAlong: SheetGrainAlong,
  kerf: number,
  nextStripId: () => string,
): Piece[] {
  const leftover: Piece[] = [];
  for (const piece of pieces) {
    if (!placeOnBin(bin, piece, ripAlong, grainAlong, kerf, nextStripId)) leftover.push(piece);
  }
  return leftover;
}

function occupied(bins: SheetBin[]): SheetBin[] {
  return bins.filter((b) => b.strips.some((st) => st.pieces.length > 0));
}

function tryEmptySheet(
  bins: SheetBin[],
  kerf: number,
  ripAlong: RipAlong,
  grainAlong: SheetGrainAlong,
  nextStripId: () => string,
): boolean {
  // A sheet to buy is emptied before one that is already on the truck.
  const srcs = occupied(bins)
    .filter((b) => b.source === "stock")
    .sort(
      (a, b) =>
        Number(a.truck) - Number(b.truck) ||
        a.strips.reduce((n, s) => n + s.pieces.length, 0) -
          b.strips.reduce((n, s) => n + s.pieces.length, 0) || a.id.localeCompare(b.id),
    );
  for (const src of srcs) {
    const snap = bins.map((b) => ({
      id: b.id,
      strips: b.strips.map((st) => ({ ...st, pieces: st.pieces.slice() })),
    }));
    const pieces = src.strips.flatMap((st) => st.pieces.map((p) => p.piece));
    src.strips = [];
    let ok = true;
    for (const p of pieces) {
      const dest = occupied(bins).find(
        (d) => d.id !== src.id && placeOnBin(d, p, ripAlong, grainAlong, kerf, nextStripId),
      );
      if (!dest) {
        ok = false;
        break;
      }
    }
    if (ok && src.strips.length === 0) return true;
    for (const row of snap) {
      const b = bins.find((x) => x.id === row.id);
      if (b) b.strips = row.strips;
    }
  }
  return false;
}

function tryMoveEqualWidth(
  bins: SheetBin[],
  kerf: number,
): boolean {
  const strips = occupied(bins).flatMap((b) => b.strips.map((st) => ({ st, bin: b })));
  for (let i = 0; i < strips.length; i += 1) {
    for (let j = i + 1; j < strips.length; j += 1) {
      const A = strips[i]!;
      const B = strips[j]!;
      if (A.st.widthTicks !== B.st.widthTicks) continue;
      if (A.st.pieces.length === 0 || B.st.pieces.length === 0) continue;
      const last = A.st.pieces[A.st.pieces.length - 1]!;
      if (!canFitAlong(B.st, last.along, kerf)) continue;
      A.st.pieces.pop();
      B.st.pieces.push(last);
      if (A.st.pieces.length === 0) {
        A.bin.strips = A.bin.strips.filter((s) => s.id !== A.st.id);
      }
      return true;
    }
  }
  return false;
}

function improve(
  bins: SheetBin[],
  kerf: number,
  ripAlong: RipAlong,
  grainAlong: SheetGrainAlong,
  nextStripId: () => string,
  deadline: number,
): SheetBin[] {
  let guard = 0;
  while (guard < 40 && Date.now() < deadline) {
    guard += 1;
    if (tryEmptySheet(bins, kerf, ripAlong, grainAlong, nextStripId)) continue;
    if (tryMoveEqualWidth(bins, kerf)) continue;
    break;
  }
  return occupied(bins);
}

function clusterPairs(
  bins: SheetBin[],
  kerf: number,
  ripAlong: RipAlong,
  grainAlong: SheetGrainAlong,
  nextStripId: () => string,
): void {
  const items = occupied(bins).flatMap((b) =>
    b.strips.flatMap((st) => st.pieces.map((p) => ({ p: p.piece, along: p.along, strip: st, bin: b }))),
  );
  const keys = new Map<string, typeof items>();
  for (const item of items) {
    if (!item.p.pairKey) continue;
    const arr = keys.get(item.p.pairKey) ?? [];
    arr.push(item);
    keys.set(item.p.pairKey, arr);
  }
  for (const key of [...keys.keys()].sort()) {
    const group = keys.get(key)!;
    if (group.length < 2) continue;
    const counts = new Map<string, number>();
    for (const g of group) counts.set(g.bin.id, (counts.get(g.bin.id) ?? 0) + 1);
    const targetId = [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]![0];
    const target = bins.find((b) => b.id === targetId);
    if (!target) continue;
    for (const item of group) {
      if (item.bin.id === target.id) continue;
      item.strip.pieces = item.strip.pieces.filter((x) => x.piece.id !== item.p.id);
      if (item.strip.pieces.length === 0) {
        item.bin.strips = item.bin.strips.filter((s) => s.id !== item.strip.id);
      }
      if (!placeOnBin(target, item.p, ripAlong, grainAlong, kerf, nextStripId)) {
        placeOnBin(item.bin, item.p, ripAlong, grainAlong, kerf, nextStripId);
      }
    }
  }
}

/**
 * If tidying up emptied a truck sheet, a sheet of the same size that was going
 * to be bought takes its place.
 */
function preferTruck(bins: SheetBin[], truck: Truck): void {
  const free: Truck = new Map(truck);
  const stock = occupied(bins).filter((b) => b.source === "stock");
  for (const b of stock) {
    if (!b.truck) continue;
    const k = sizeKey(b.stockW, b.stockL);
    free.set(k, (free.get(k) ?? 0) - 1);
  }
  for (const b of stock) {
    if (b.truck) continue;
    const k = sizeKey(b.stockW, b.stockL);
    if ((free.get(k) ?? 0) <= 0) continue;
    free.set(k, (free.get(k) ?? 0) - 1);
    b.truck = true;
  }
}

function packRun(
  pieces: Piece[],
  offcuts: Offcut[],
  stocks: SheetStock[],
  truck: Truck,
  mode: SheetsSequence,
  ripAlong: RipAlong,
  grainAlong: SheetGrainAlong,
  kerf: number,
  trim: number,
  trimAll: boolean,
  deadline: number,
): { bins: SheetBin[]; unplaced: Piece[] } {
  const sorted = sortPieces(pieces, ripAlong, grainAlong);
  const bins: SheetBin[] = [];
  const free: Truck = new Map(truck);
  let stripSeq = 0;
  let sheetSeq = 0;
  const nextStripId = () => `rip-${++stripSeq}`;
  const nextSheetId = () => `sht-${++sheetSeq}`;

  const offs = offcuts.slice().sort((a, b) => {
    const aa = (a.widthTicks ?? 0) * (a.lengthTicks ?? 0);
    const bb = (b.widthTicks ?? 0) * (b.lengthTicks ?? 0);
    if (aa !== bb) return aa - bb;
    return a.id.localeCompare(b.id);
  });
  for (const off of offs) {
    const bin = makeOffcutBin(off, ripAlong);
    if (bin) bins.push(bin);
  }

  let remaining = sorted;
  // by-sheet + crosscut-first: fill one sheet before opening the next.
  // crosscut-first keeps guillotine rip-strip nests; procedure order (UI) prefers
  // blanking/crosscuts before rips — not a separate stage-1 crosscut packer.
  if (mode === "by-sheet" || mode === "crosscut-first") {
    let pool = remaining;
    for (const bin of bins) {
      pool = fillSheet(pool, bin, ripAlong, grainAlong, kerf, nextStripId);
    }
    remaining = pool;
    const flagged: Piece[] = [];
    while (remaining.length) {
      const first = remaining[0]!;
      const size = pickStock(first, stocks, free, ripAlong, grainAlong, trim, trimAll);
      if (!size) {
        flagged.push(first);
        remaining = remaining.slice(1);
        continue;
      }
      const bin = makeStockBin(
        nextSheetId(),
        size.widthTicks,
        size.lengthTicks,
        ripAlong,
        trim,
        trimAll,
        size.truck,
      );
      const after = fillSheet(remaining, bin, ripAlong, grainAlong, kerf, nextStripId);
      if (bin.strips.length === 0) {
        flagged.push(first);
        remaining = remaining.slice(1);
        continue;
      }
      bins.push(bin);
      remaining = after;
    }
    remaining = flagged;
  } else {
    const flagged: Piece[] = [];
    for (const piece of remaining) {
      let placed = false;
      for (const bin of bins) {
        if (placeOnBin(bin, piece, ripAlong, grainAlong, kerf, nextStripId)) {
          placed = true;
          break;
        }
      }
      if (placed) continue;
      const size = pickStock(piece, stocks, free, ripAlong, grainAlong, trim, trimAll);
      if (!size) {
        flagged.push(piece);
        continue;
      }
      const bin = makeStockBin(
        nextSheetId(),
        size.widthTicks,
        size.lengthTicks,
        ripAlong,
        trim,
        trimAll,
        size.truck,
      );
      if (!placeOnBin(bin, piece, ripAlong, grainAlong, kerf, nextStripId)) {
        flagged.push(piece);
        continue;
      }
      bins.push(bin);
    }
    remaining = flagged;
  }

  improve(bins, kerf, ripAlong, grainAlong, nextStripId, deadline);
  clusterPairs(bins, kerf, ripAlong, grainAlong, nextStripId);
  preferTruck(bins, truck);
  return { bins: occupied(bins), unplaced: remaining };
}

function leftoverTag(w: number, l: number, grade: Grade): string {
  return `${formatShopFrac(w)} × ${formatShopFrac(l)}, ${GRADE_LABEL[grade].toLowerCase()}`;
}

function makeLeftover(
  w: number,
  l: number,
  keepTicks: number,
  grade: Grade,
): SequencedSheetLeftover | null {
  if (w <= 0 || l <= 0) return null;
  const keep = keepSheetLeftover(w, l, keepTicks);
  return { widthTicks: w, lengthTicks: l, keep, tag: leftoverTag(w, l, grade) };
}

function layoutBins(
  bins: SheetBin[],
  kerf: number,
  keepTicks: number,
  grade: Grade,
): SequencedSheet[] {
  return bins.map((bin, i) => {
    const strips: SequencedStrip[] = bin.strips.map((st, si) => {
      let cursor = 0;
      const cuts: SequencedSheetCut[] = st.pieces.map((p, ci) => {
        const cut: SequencedSheetCut = {
          id: `${st.id}-x${ci}-${p.piece.id}`,
          partId: p.piece.partId,
          label: p.piece.label,
          alongTicks: p.along,
          fromEndTicks: cursor,
          group: p.piece.group,
          pairKey: p.piece.pairKey,
          done: false,
        };
        cursor += p.along;
        if (ci < st.pieces.length - 1) cursor += kerf;
        return cut;
      });
      const leftoverAlong = remainingAlong(st, kerf);
      return {
        id: st.id,
        index: si + 1,
        widthTicks: st.widthTicks,
        alongTicks: st.alongTicks,
        offFactoryEdge: bin.source === "stock" && si === 0,
        ripDone: false,
        cuts,
        leftover: makeLeftover(leftoverAlong, st.widthTicks, keepTicks, grade),
      };
    });
    const band = remainingStack(bin, kerf);
    const ripNote =
      bin.ripAlong === "width"
        ? `Ripping the ${formatShopFrac(bin.stockW)}" direction because grain is locked across.`
        : undefined;
    return {
      id: bin.id,
      index: i + 1,
      source: bin.source,
      offcutId: bin.offcutId,
      widthTicks: bin.stockW,
      lengthTicks: bin.stockL,
      stockLabel: formatSheetChip(bin.stockW, bin.stockL).replace("×", " x "),
      ...(bin.source === "stock" ? { fromTruck: bin.truck } : {}),
      ripAlong: bin.ripAlong,
      ripNote,
      strips,
      leftoverBand: makeLeftover(band, bin.usableAlong, keepTicks, grade),
    };
  });
}

/** The sheets in the plan that are not already on the truck. */
function buyList(sheets: SequencedSheet[]): SheetBuyLine[] {
  const needed = new Map<string, SheetBuyLine>();
  for (const s of sheets) {
    if (s.source !== "stock" || s.fromTruck) continue;
    const k = sizeKey(s.widthTicks, s.lengthTicks);
    const cur = needed.get(k) ?? { widthTicks: s.widthTicks, lengthTicks: s.lengthTicks, qty: 0 };
    cur.qty += 1;
    needed.set(k, cur);
  }
  return [...needed.keys()].sort().map((k) => needed.get(k)!);
}

function unplacedMessage(
  piece: Piece,
  stocks: SheetStock[],
  locked: boolean,
): string {
  const largest = stocks
    .slice()
    .sort((a, b) => b.widthTicks * b.lengthTicks - a.widthTicks * a.lengthTicks)[0];
  const largestName = largest
    ? formatSheetFeetName(largest.widthTicks, largest.lengthTicks)
    : "your sheet";
  const size = `${formatShopFrac(piece.rawW)} × ${formatShopFrac(piece.rawL)}`;
  const fiveByFive = stocks.find(
    (s) => formatSheetFeetName(s.widthTicks, s.lengthTicks) === "5×5",
  );
  const bigger = stocks.find(
    (s) =>
      largest &&
      s.widthTicks * s.lengthTicks > largest.widthTicks * largest.lengthTicks,
  );
  const suggest = fiveByFive
    ? "5×5"
    : bigger
      ? formatSheetFeetName(bigger.widthTicks, bigger.lengthTicks)
      : "5×5";
  if (locked && piece.grain !== "dont-care") {
    return `${piece.label} ${size} will not come off a ${largestName} with grain locked. Add a ${suggest} or unlock grain.`;
  }
  return `${piece.label} ${size} will not come off a ${largestName}. Add a ${suggest}.`;
}

/**
 * Lower is better: every part placed, then fewest sheets. With sheets on the
 * truck, fewest sheets to buy comes before fewest sheets.
 */
function scorePack(bins: SheetBin[], unplaced: Piece[], truck: Truck): number {
  const used = occupied(bins);
  const toBuy =
    truck.size > 0 ? used.filter((b) => b.source === "stock" && !b.truck).length : 0;
  return unplaced.length * 1_000_000 + toBuy * 1_000 + used.length;
}

export function sequenceSheets(
  job: { sheetMaterials: SheetMaterial[]; activeSheetMaterialId: string },
  settings: Settings,
  options: SheetPackOptions = { vault: [] },
): SheetSequenceResult {
  const material = activeSheetMaterial(job as Parameters<typeof activeSheetMaterial>[0]);
  const mode = settings.sheetsSequence;
  const empty: SheetSequenceResult = {
    ok: false,
    reason: "Add parts before sequencing.",
    mode,
    sheets: [],
    unplaced: [],
    buy: [],
    yieldPct: 0,
    usedOffcutIds: [],
  };
  if (!material.parts.length) return empty;
  const oversize = Math.max(0, material.partOversizeTicks);
  const piecesAll = expandParts(material.parts, oversize, settings.precision);
  if (!piecesAll.length) {
    return { ...empty, reason: "Parts need a size before sequencing." };
  }

  const kerf = Math.max(0, material.kerfTicks);
  const trim = Math.max(0, material.edgeTrimTicks);
  const trimAll = Boolean(material.trimAllEdges);
  const grainAlong = material.grainAlong ?? "length";
  const stocks =
    material.stockSheets.length > 0
      ? material.stockSheets
      : [
          { widthTicks: 48 * TICKS_PER_INCH, lengthTicks: 96 * TICKS_PER_INCH, qty: 0 },
          { widthTicks: 60 * TICKS_PER_INCH, lengthTicks: 60 * TICKS_PER_INCH, qty: 0 },
          { widthTicks: 48 * TICKS_PER_INCH, lengthTicks: 120 * TICKS_PER_INCH, qty: 0 },
        ];
  const selected = new Set(material.selectedOffcutIds);
  const offcuts = options.vault.filter(
    (o) =>
      selected.has(o.id) &&
      o.type === "sheet" &&
      o.keep &&
      (o.widthTicks ?? 0) > 0 &&
      (o.lengthTicks ?? 0) > 0,
  );
  const deadline = Date.now() + 180;
  const truck = truckFrom(material.stockSheets);

  const run = (ripAlong: RipAlong, packMode: SheetsSequence) =>
    packRun(
      piecesAll,
      offcuts,
      stocks,
      truck,
      packMode,
      ripAlong,
      grainAlong,
      kerf,
      trim,
      trimAll,
      deadline,
    );

  const lengthPack = run("length", mode);
  const widthPack = run("width", mode);
  const primary =
    scorePack(widthPack.bins, widthPack.unplaced, truck) <
    scorePack(lengthPack.bins, lengthPack.unplaced, truck)
      ? { ...widthPack, ripAlong: "width" as const }
      : { ...lengthPack, ripAlong: "length" as const };

  // Compare against the other common shop order (rip-first vs sheet/crosscut fill).
  const altMode: SheetsSequence =
    mode === "by-rip-width" ? "by-sheet" : "by-rip-width";
  const alt = run(primary.ripAlong, altMode);

  const sheets = layoutBins(
    primary.bins,
    kerf,
    settings.leftoverKeepSheetTicks,
    material.grade,
  );
  // rewrite ripAlong onto bins already in layout via primary
  for (let i = 0; i < sheets.length; i += 1) {
    sheets[i]!.ripAlong = primary.ripAlong;
    if (primary.ripAlong === "width") {
      sheets[i]!.ripNote = `Ripping the ${formatShopFrac(sheets[i]!.widthTicks)}" direction because grain is locked across.`;
    }
    if (mode === "crosscut-first") {
      const grainNote = sheets[i]!.ripNote ? `${sheets[i]!.ripNote} ` : "";
      sheets[i]!.ripNote =
        `${grainNote}Crosscut-first: break into manageable blanks, then rip (nest is still guillotine rip-strips).`.trim();
    }
  }

  const unplacedRows: SheetUnplaced[] = primary.unplaced.map((p) => ({
    partId: p.partId,
    label: p.label,
    widthTicks: p.rawW,
    lengthTicks: p.rawL,
    message: unplacedMessage(p, stocks, p.grain !== "dont-care"),
  }));

  const partArea = sheets.reduce(
    (s, sh) =>
      s + sh.strips.reduce((n, st) => n + st.cuts.reduce((m, c) => m + c.alongTicks * st.widthTicks, 0), 0),
    0,
  );
  const stockArea = sheets.reduce((s, sh) => s + sh.widthTicks * sh.lengthTicks, 0);
  const yieldPct = stockArea > 0 ? Math.round((partArea / stockArea) * 1000) / 10 : 0;
  const usedOffcutIds = sheets
    .filter((s) => s.source === "offcut" && s.offcutId)
    .map((s) => s.offcutId!);

  const notes: string[] = [];
  if (unplacedRows.length) notes.push(unplacedRows.map((u) => u.message).join(" "));
  const altCount = occupied(alt.bins).length;
  const altSheetCount = altCount !== sheets.length ? altCount : undefined;
  if (altSheetCount != null) {
    const primaryCount = sheets.length;
    const label = (m: SheetsSequence) =>
      m === "by-rip-width" ? "By rip width" : m === "crosscut-first" ? "Crosscut-first" : "By sheet";
    notes.push(
      `${label(mode)} uses ${primaryCount}. ${label(altMode)} uses ${altSheetCount}.`,
    );
  }

  return {
    ok: unplacedRows.length === 0,
    reason: notes.filter(Boolean).join(" ") || undefined,
    mode,
    sheets,
    unplaced: unplacedRows,
    buy: buyList(sheets),
    yieldPct,
    usedOffcutIds,
    altSheetCount,
    altMode: altSheetCount != null ? altMode : undefined,
  };
}

export const __sheetInternals = {
  orients,
  usedAlong,
  remainingStack,
  usableDims,
  expandParts,
};
