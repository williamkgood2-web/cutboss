import { DEFAULT_SETTINGS, makeDefaultJob, makeSheetMaterial, makeStickMaterial } from "./defaults.ts";
import { newId } from "./ids.ts";
import type {
  Grade,
  GrainDir,
  Job,
  Offcut,
  SequencedCut,
  SequencedSheet,
  SequencedSheetCut,
  SequencedSheetLeftover,
  SequencedStick,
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
  StickBuyLine,
  StickMaterial,
  StickPart,
  StickSequenceResult,
  StickStock,
  StickUnplaced,
  SticksSequence,
} from "./types.ts";
import {
  defaultSheetStocks,
  defaultStickStocks,
  endTrimTicksForGrade,
  TICK,
  ticksFromInches,
} from "./units.ts";

export interface PersistSlice {
  settings: Settings;
  jobs: Job[];
  activeJobId: string;
  calcMemoryIn: number;
  calcTape: unknown[];
}

function num(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function str(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

function ticksField(
  raw: Record<string, unknown>,
  tickKey: string,
  inchKey: string,
  fallback: number,
): number {
  if (typeof raw[tickKey] === "number" && Number.isFinite(raw[tickKey])) {
    return Math.round(raw[tickKey] as number);
  }
  if (typeof raw[inchKey] === "number" && Number.isFinite(raw[inchKey])) {
    return ticksFromInches(raw[inchKey] as number);
  }
  return fallback;
}

function isV2Job(job: unknown): boolean {
  if (!job || typeof job !== "object") return false;
  const j = job as Job;
  return Array.isArray(j.stickMaterials) && Array.isArray(j.sheetMaterials);
}

function asGrade(value: unknown, fallback: Grade): Grade {
  return value === "paint" || value === "stain" ? value : fallback;
}

function asGrain(value: unknown, fallback: GrainDir): GrainDir {
  return value === "with-sheet" || value === "across" || value === "dont-care"
    ? value
    : fallback;
}

function mergeStickStocks(raw: unknown): StickStock[] {
  const defaults = defaultStickStocks();
  if (!Array.isArray(raw) || raw.length === 0) return defaults;
  const incoming = (raw as Record<string, unknown>[]).map((s) => ({
    lengthTicks: ticksField(s, "lengthTicks", "lengthIn", 0),
    qty: Math.max(0, Math.round(num(s.qty, 0))),
  }));
  const used = new Set<number>();
  const merged = defaults.map((d) => {
    const found = incoming.find((s) => s.lengthTicks === d.lengthTicks);
    if (found) used.add(found.lengthTicks);
    return found ?? d;
  });
  for (const extra of incoming) {
    if (extra.lengthTicks > 0 && !used.has(extra.lengthTicks)) merged.push(extra);
  }
  return merged;
}

function mergeSheetStocks(raw: unknown): SheetStock[] {
  const defaults = defaultSheetStocks();
  if (!Array.isArray(raw) || raw.length === 0) return defaults;
  const incoming = (raw as Record<string, unknown>[]).map((s) => ({
    widthTicks: ticksField(s, "widthTicks", "widthIn", 0),
    lengthTicks: ticksField(s, "lengthTicks", "lengthIn", ticksField(s, "heightTicks", "heightIn", 0)),
    qty: Math.max(0, Math.round(num(s.qty, 0))),
  }));
  const key = (w: number, l: number) => `${w}x${l}`;
  const used = new Set<string>();
  const merged = defaults.map((d) => {
    const found = incoming.find(
      (s) => s.widthTicks === d.widthTicks && s.lengthTicks === d.lengthTicks,
    );
    if (found) used.add(key(found.widthTicks, found.lengthTicks));
    return found ?? d;
  });
  for (const extra of incoming) {
    const k = key(extra.widthTicks, extra.lengthTicks);
    if (extra.widthTicks > 0 && extra.lengthTicks > 0 && !used.has(k)) merged.push(extra);
  }
  return merged;
}

export function normalizeStickPart(raw: Record<string, unknown>): StickPart {
  const inches = num(raw.lengthIn, 0);
  return {
    id: str(raw.id, newId("stk")),
    label: str(raw.label, "Part"),
    qty: Math.max(1, Math.round(num(raw.qty, 1))),
    lengthTicks: ticksField(raw, "lengthTicks", "lengthIn", ticksFromInches(inches)),
    group: str(raw.group) || str(raw.room),
    pairKey: str(raw.pairKey),
    done: Boolean(raw.done ?? raw.checked),
  };
}

export function normalizeSheetPart(raw: Record<string, unknown>): SheetPart {
  const widthTicks = ticksField(raw, "widthTicks", "widthIn", 0);
  const lengthTicks = ticksField(
    raw,
    "lengthTicks",
    "lengthIn",
    ticksField(raw, "heightTicks", "heightIn", widthTicks),
  );
  const locked = raw.grainLocked !== false && raw.grain !== "dont-care" && raw.grain !== "across";
  const grain =
    raw.grain === "across" || raw.grain === "dont-care" || raw.grain === "with-sheet"
      ? raw.grain
      : locked
        ? "with-sheet"
        : "dont-care";
  return {
    id: str(raw.id, newId("sht")),
    label: str(raw.label, "Part"),
    qty: Math.max(1, Math.round(num(raw.qty, 1))),
    widthTicks,
    lengthTicks,
    grain,
    group: str(raw.group) || str(raw.room),
    pairKey: str(raw.pairKey),
    done: Boolean(raw.done ?? raw.checked),
  };
}

function asMode(value: unknown): SticksSequence {
  return value === "min-stock" || value === "min-handling" || value === "by-room"
    ? value
    : "by-room";
}

function normalizeSequencedCut(raw: Record<string, unknown>): SequencedCut {
  return {
    id: str(raw.id, newId("cut")),
    partId: str(raw.partId),
    label: str(raw.label, "Part"),
    lengthTicks: Math.max(0, Math.round(num(raw.lengthTicks, 0))),
    group: str(raw.group),
    pairKey: str(raw.pairKey),
    fromLeftTicks: Math.max(0, Math.round(num(raw.fromLeftTicks, 0))),
    done: Boolean(raw.done),
  };
}

/**
 * "On the truck" or "to buy", for a factory stick or sheet. Plans saved before
 * 2026-12-07 do not have it, and it stays missing: nothing is guessed.
 */
function fromTruckField(source: "stock" | "offcut", value: unknown): { fromTruck?: boolean } {
  return source === "stock" && typeof value === "boolean" ? { fromTruck: value } : {};
}

function normalizeSequencedStick(raw: Record<string, unknown>, index: number): SequencedStick {
  const source = raw.source === "offcut" ? "offcut" : "stock";
  const cuts = Array.isArray(raw.cuts)
    ? (raw.cuts as Record<string, unknown>[]).map(normalizeSequencedCut)
    : [];
  return {
    id: str(raw.id, newId("seqstk")),
    index: Math.max(1, Math.round(num(raw.index, index + 1))),
    source,
    offcutId: typeof raw.offcutId === "string" ? raw.offcutId : undefined,
    stockLengthTicks: Math.max(0, Math.round(num(raw.stockLengthTicks, 0))),
    stockLabel: str(raw.stockLabel, "stock"),
    ...fromTruckField(source, raw.fromTruck),
    cuts,
    leftoverTicks: Math.max(0, Math.round(num(raw.leftoverTicks, 0))),
    leftoverKeep: Boolean(raw.leftoverKeep),
    leftoverTag: str(raw.leftoverTag),
    mixedRooms: Boolean(raw.mixedRooms),
  };
}

function normalizeStickSequence(raw: unknown): StickSequenceResult | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.ok !== "boolean") return null;
  if (r.reason === "Sequencer is not wired yet.") return null;
  const sticks = Array.isArray(r.sticks)
    ? (r.sticks as Record<string, unknown>[]).map((s, i) => normalizeSequencedStick(s, i))
    : [];
  const unplaced: StickUnplaced[] = Array.isArray(r.unplaced)
    ? (r.unplaced as Record<string, unknown>[]).map((u) => ({
        partId: str(u.partId),
        label: str(u.label, "Part"),
        lengthTicks: Math.max(0, Math.round(num(u.lengthTicks, 0))),
        message: str(u.message),
      }))
    : [];
  const buy: StickBuyLine[] = Array.isArray(r.buy)
    ? (r.buy as Record<string, unknown>[])
        .map((b) => ({
          lengthTicks: Math.max(0, Math.round(num(b.lengthTicks, 0))),
          qty: Math.max(0, Math.round(num(b.qty, 0))),
        }))
        .filter((b) => b.lengthTicks > 0 && b.qty > 0)
    : [];
  const usedOffcutIds = Array.isArray(r.usedOffcutIds)
    ? (r.usedOffcutIds as unknown[]).filter((id): id is string => typeof id === "string")
    : [];
  return {
    ok: r.ok,
    reason: typeof r.reason === "string" ? r.reason : undefined,
    mode: asMode(r.mode),
    sticks,
    unplaced,
    buy,
    yieldPct: num(r.yieldPct, 0),
    leftoverTicks: Math.max(0, Math.round(num(r.leftoverTicks, 0))),
    usedOffcutIds,
    leftoversSaved: typeof r.leftoversSaved === "boolean" ? r.leftoversSaved : true,
  };
}

function asSheetMode(value: unknown): SheetsSequence {
  return value === "by-rip-width" || value === "by-sheet" || value === "crosscut-first"
    ? value
    : "by-rip-width";
}

function asGrainAlong(value: unknown): SheetGrainAlong {
  return value === "width" ? "width" : "length";
}

function normalizeSheetLeftover(raw: unknown): SequencedSheetLeftover | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const widthTicks = Math.max(0, Math.round(num(r.widthTicks, 0)));
  const lengthTicks = Math.max(0, Math.round(num(r.lengthTicks, 0)));
  if (widthTicks <= 0 || lengthTicks <= 0) return null;
  return {
    widthTicks,
    lengthTicks,
    keep: Boolean(r.keep),
    tag: str(r.tag),
  };
}

function normalizeSequencedSheetCut(raw: Record<string, unknown>): SequencedSheetCut {
  return {
    id: str(raw.id, newId("sx")),
    partId: str(raw.partId),
    label: str(raw.label, "Part"),
    alongTicks: Math.max(0, Math.round(num(raw.alongTicks, 0))),
    fromEndTicks: Math.max(0, Math.round(num(raw.fromEndTicks, 0))),
    group: str(raw.group),
    pairKey: str(raw.pairKey),
    done: Boolean(raw.done),
  };
}

function normalizeSequencedStrip(raw: Record<string, unknown>, index: number): SequencedStrip {
  const cuts = Array.isArray(raw.cuts)
    ? (raw.cuts as Record<string, unknown>[]).map(normalizeSequencedSheetCut)
    : [];
  return {
    id: str(raw.id, newId("rip")),
    index: Math.max(1, Math.round(num(raw.index, index + 1))),
    widthTicks: Math.max(0, Math.round(num(raw.widthTicks, 0))),
    alongTicks: Math.max(0, Math.round(num(raw.alongTicks, 0))),
    offFactoryEdge: Boolean(raw.offFactoryEdge),
    ripDone: Boolean(raw.ripDone),
    cuts,
    leftover: normalizeSheetLeftover(raw.leftover),
  };
}

function normalizeSequencedSheet(raw: Record<string, unknown>, index: number): SequencedSheet {
  const source = raw.source === "offcut" ? "offcut" : "stock";
  const strips = Array.isArray(raw.strips)
    ? (raw.strips as Record<string, unknown>[]).map((s, i) => normalizeSequencedStrip(s, i))
    : [];
  return {
    id: str(raw.id, newId("seqsheet")),
    index: Math.max(1, Math.round(num(raw.index, index + 1))),
    source,
    offcutId: typeof raw.offcutId === "string" ? raw.offcutId : undefined,
    widthTicks: Math.max(0, Math.round(num(raw.widthTicks, 0))),
    lengthTicks: Math.max(0, Math.round(num(raw.lengthTicks, 0))),
    stockLabel: str(raw.stockLabel, "sheet"),
    ...fromTruckField(source, raw.fromTruck),
    ripAlong: raw.ripAlong === "width" ? "width" : "length",
    ripNote: typeof raw.ripNote === "string" ? raw.ripNote : undefined,
    strips,
    leftoverBand: normalizeSheetLeftover(raw.leftoverBand),
  };
}

function normalizeSheetSequence(raw: unknown): SheetSequenceResult | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.ok !== "boolean") return null;
  if (r.reason === "Sequencer is not wired yet.") return null;
  const sheets = Array.isArray(r.sheets)
    ? (r.sheets as Record<string, unknown>[]).map((s, i) => normalizeSequencedSheet(s, i))
    : [];
  const unplaced: SheetUnplaced[] = Array.isArray(r.unplaced)
    ? (r.unplaced as Record<string, unknown>[]).map((u) => ({
        partId: str(u.partId),
        label: str(u.label, "Part"),
        widthTicks: Math.max(0, Math.round(num(u.widthTicks, 0))),
        lengthTicks: Math.max(0, Math.round(num(u.lengthTicks, 0))),
        message: str(u.message),
      }))
    : [];
  const buy: SheetBuyLine[] = Array.isArray(r.buy)
    ? (r.buy as Record<string, unknown>[])
        .map((b) => ({
          widthTicks: Math.max(0, Math.round(num(b.widthTicks, 0))),
          lengthTicks: Math.max(0, Math.round(num(b.lengthTicks, 0))),
          qty: Math.max(0, Math.round(num(b.qty, 0))),
        }))
        .filter((b) => b.widthTicks > 0 && b.lengthTicks > 0 && b.qty > 0)
    : [];
  const usedOffcutIds = Array.isArray(r.usedOffcutIds)
    ? (r.usedOffcutIds as unknown[]).filter((id): id is string => typeof id === "string")
    : [];
  return {
    ok: r.ok,
    reason: typeof r.reason === "string" ? r.reason : undefined,
    mode: asSheetMode(r.mode),
    sheets,
    unplaced,
    buy,
    yieldPct: num(r.yieldPct, 0),
    usedOffcutIds,
    altSheetCount: typeof r.altSheetCount === "number" ? r.altSheetCount : undefined,
    altMode: r.altMode === "by-sheet" || r.altMode === "by-rip-width" || r.altMode === "crosscut-first" ? r.altMode : undefined,
    leftoversSaved: typeof r.leftoversSaved === "boolean" ? r.leftoversSaved : true,
  };
}

export function normalizeStickMaterial(raw: unknown): StickMaterial {
  const r = (raw ?? {}) as Record<string, unknown>;
  const grade = asGrade(r.grade, "paint");
  const parts = Array.isArray(r.parts)
    ? (r.parts as Record<string, unknown>[]).map(normalizeStickPart)
    : [];
  return makeStickMaterial({
    id: str(r.id) || newId("stkmat"),
    name: str(r.name, "3-1/4 colonial casing, paint"),
    grade,
    kerfTicks: ticksField(r, "kerfTicks", "kerfIn", TICK.eighth),
    endTrimTicks: ticksField(r, "endTrimTicks", "endTrimIn", endTrimTicksForGrade(grade)),
    stockLengths: mergeStickStocks(r.stockLengths),
    parts,
    selectedOffcutIds: Array.isArray(r.selectedOffcutIds)
      ? (r.selectedOffcutIds as unknown[]).filter((id): id is string => typeof id === "string")
      : [],
    lastSequence: normalizeStickSequence(r.lastSequence),
  });
}

export function normalizeSheetMaterial(raw: unknown): SheetMaterial {
  const r = (raw ?? {}) as Record<string, unknown>;
  const parts = Array.isArray(r.parts)
    ? (r.parts as Record<string, unknown>[]).map(normalizeSheetPart)
    : [];
  return makeSheetMaterial({
    id: str(r.id) || newId("shtmat"),
    name: str(r.name, "3/4 birch ply"),
    thicknessLabel: str(r.thicknessLabel, "3/4"),
    grade: asGrade(r.grade, "stain"),
    kerfTicks: ticksField(r, "kerfTicks", "kerfIn", TICK.eighth),
    edgeTrimTicks: ticksField(r, "edgeTrimTicks", "edgeTrimIn", 0),
    partOversizeTicks: ticksField(r, "partOversizeTicks", "partOversizeIn", 0),
    grainDefault: asGrain(r.grainDefault, "with-sheet"),
    grainAlong: asGrainAlong(r.grainAlong),
    trimAllEdges: Boolean(r.trimAllEdges),
    stockSheets: mergeSheetStocks(r.stockSheets),
    parts,
    selectedOffcutIds: Array.isArray(r.selectedOffcutIds)
      ? (r.selectedOffcutIds as unknown[]).filter((id): id is string => typeof id === "string")
      : [],
    lastSequence: normalizeSheetSequence(r.lastSequence),
  });
}

export function normalizeOffcut(raw: Record<string, unknown>): Offcut {
  const type = raw.type === "sheet" || raw.kind === "sheet" ? "sheet" : "stick";
  const grain = asGrain(raw.grain, "dont-care");
  return {
    id: str(raw.id, newId("off")),
    type,
    materialName: str(raw.materialName, "Stock"),
    lengthTicks:
      raw.lengthTicks != null || raw.lengthIn != null || raw.heightIn != null
        ? ticksField(raw, "lengthTicks", "lengthIn", ticksField(raw, "heightTicks", "heightIn", 0))
        : undefined,
    widthTicks:
      raw.widthTicks != null || raw.widthIn != null
        ? ticksField(raw, "widthTicks", "widthIn", 0)
        : undefined,
    grain: type === "sheet" ? grain : undefined,
    sourceJobId: str(raw.sourceJobId) || str(raw.jobId),
    sourceJobName: str(raw.sourceJobName),
    date: num(raw.date, Date.now()),
    keep: raw.keep !== false && raw.kept !== false,
    note: str(raw.note),
  };
}

function migrateV1Job(raw: Record<string, unknown>): Job {
  const stickSrc = (raw.stickMaterial ?? {}) as Record<string, unknown>;
  const sheetSrc = (raw.sheetMaterial ?? {}) as Record<string, unknown>;
  const stockIn = num(stickSrc.stockLengthIn, 192);
  const stocks = defaultStickStocks().map((s) =>
    s.lengthTicks === ticksFromInches(stockIn) ? { ...s, qty: Math.max(s.qty, 1) } : s,
  );

  const sheetW = num(sheetSrc.widthIn, 48);
  const sheetL = num(sheetSrc.heightIn, 96);
  const sheets = defaultSheetStocks().map((s) =>
    s.widthTicks === ticksFromInches(sheetW) && s.lengthTicks === ticksFromInches(sheetL)
      ? { ...s, qty: Math.max(s.qty, 1) }
      : s,
  );

  const stickParts = Array.isArray(raw.stickParts)
    ? (raw.stickParts as Record<string, unknown>[]).map(normalizeStickPart)
    : [];
  const sheetParts = Array.isArray(raw.sheetParts)
    ? (raw.sheetParts as Record<string, unknown>[]).map(normalizeSheetPart)
    : [];

  const stick = makeStickMaterial({
    name: str(stickSrc.name, "3-1/4 colonial casing, paint"),
    grade: asGrade(stickSrc.grade, "paint"),
    kerfTicks: ticksField(stickSrc, "kerfTicks", "kerfIn", TICK.eighth),
    endTrimTicks: ticksField(
      stickSrc,
      "endTrimTicks",
      "endTrimIn",
      endTrimTicksForGrade(asGrade(stickSrc.grade, "paint")),
    ),
    stockLengths: stocks,
    parts: stickParts,
    lastSequence: normalizeStickSequence(raw.stickSequence),
  });
  const sheet = makeSheetMaterial({
    name: str(sheetSrc.name, "3/4 birch ply"),
    stockSheets: sheets,
    parts: sheetParts,
    grainDefault: sheetSrc.grainAlong === "width" ? "across" : "with-sheet",
    lastSequence: normalizeSheetSequence(raw.sheetSequence),
  });

  return {
    id: str(raw.id, newId("job")),
    name: str(raw.name, "Job"),
    notes: str(raw.notes),
    createdAt: num(raw.createdAt, Date.now()),
    updatedAt: num(raw.updatedAt, Date.now()),
    stickMaterials: [stick],
    sheetMaterials: [sheet],
    activeStickMaterialId: stick.id,
    activeSheetMaterialId: sheet.id,
    offcuts: Array.isArray(raw.offcuts)
      ? (raw.offcuts as Record<string, unknown>[]).map(normalizeOffcut)
      : [],
  };
}

export function normalizeJob(raw: unknown): Job {
  if (!isV2Job(raw)) {
    return migrateV1Job((raw ?? {}) as Record<string, unknown>);
  }
  const j = raw as Record<string, unknown>;
  const stickMaterials = (j.stickMaterials as unknown[]).map(normalizeStickMaterial);
  const sheetMaterials = (j.sheetMaterials as unknown[]).map(normalizeSheetMaterial);
  const sticks = stickMaterials.length ? stickMaterials : [makeStickMaterial()];
  const sheets = sheetMaterials.length ? sheetMaterials : [makeSheetMaterial()];
  const activeStick =
    str(j.activeStickMaterialId) && sticks.some((m) => m.id === j.activeStickMaterialId)
      ? str(j.activeStickMaterialId)
      : sticks[0]!.id;
  const activeSheet =
    str(j.activeSheetMaterialId) && sheets.some((m) => m.id === j.activeSheetMaterialId)
      ? str(j.activeSheetMaterialId)
      : sheets[0]!.id;
  return {
    id: str(j.id, newId("job")),
    name: str(j.name, "Job"),
    notes: str(j.notes),
    createdAt: num(j.createdAt, Date.now()),
    updatedAt: num(j.updatedAt, Date.now()),
    stickMaterials: sticks,
    sheetMaterials: sheets,
    activeStickMaterialId: activeStick,
    activeSheetMaterialId: activeSheet,
    offcuts: Array.isArray(j.offcuts)
      ? (j.offcuts as Record<string, unknown>[]).map(normalizeOffcut)
      : [],
  };
}

export function migrateSettings(raw: unknown): Settings {
  const s = (raw ?? {}) as Record<string, unknown>;
  const precision =
    s.precision === 4 || s.precision === 8 || s.precision === 16 || s.precision === 32
      ? s.precision
      : DEFAULT_SETTINGS.precision;
  return {
    ...DEFAULT_SETTINGS,
    precision,
    unitDisplay:
      s.unitDisplay === "in-frac" ||
      s.unitDisplay === "ft-in-frac" ||
      s.unitDisplay === "decimal-in" ||
      s.unitDisplay === "decimal-ft" ||
      s.unitDisplay === "mm"
        ? s.unitDisplay
        : DEFAULT_SETTINGS.unitDisplay,
    theme: s.theme === "light" || s.theme === "dark" ? s.theme : DEFAULT_SETTINGS.theme,
    haptics: s.haptics === false ? false : true,
    sticksSequence:
      s.sticksSequence === "by-room" ||
      s.sticksSequence === "min-stock" ||
      s.sticksSequence === "min-handling"
        ? s.sticksSequence
        : DEFAULT_SETTINGS.sticksSequence,
    sheetsSequence:
      s.sheetsSequence === "by-sheet" ||
      s.sheetsSequence === "by-rip-width" ||
      s.sheetsSequence === "crosscut-first"
        ? s.sheetsSequence
        : DEFAULT_SETTINGS.sheetsSequence,
    leftoverKeepStickTicks:
      typeof s.leftoverKeepStickTicks === "number"
        ? s.leftoverKeepStickTicks
        : typeof s.leftoverKeepIn === "number"
          ? ticksFromInches(s.leftoverKeepIn)
          : DEFAULT_SETTINGS.leftoverKeepStickTicks,
    leftoverKeepSheetTicks:
      typeof s.leftoverKeepSheetTicks === "number"
        ? s.leftoverKeepSheetTicks
        : DEFAULT_SETTINGS.leftoverKeepSheetTicks,
    pro: Boolean(s.pro),
    sticksFreeUsed: Boolean(s.sticksFreeUsed),
    sheetsFreeUsed: Boolean(s.sheetsFreeUsed),
  };
}

export function normalizeSlice(slice: PersistSlice): PersistSlice {
  const jobs = slice.jobs.map(normalizeJob);
  const jobsOut = jobs.length ? jobs : [makeDefaultJob()];
  const activeJobId = jobsOut.some((j) => j.id === slice.activeJobId)
    ? slice.activeJobId
    : jobsOut[0]!.id;
  return {
    settings: migrateSettings(slice.settings),
    jobs: jobsOut,
    activeJobId,
    calcMemoryIn: num(slice.calcMemoryIn, 0),
    calcTape: Array.isArray(slice.calcTape) ? slice.calcTape : [],
  };
}

/** First store / backup version whose lengths are 64ths. Earlier ones are sixteenths. */
export const TICKS_64_VERSION = 7;

/**
 * Lengths saved before version 7 are sixteenths. Multiply every "...Ticks" number by 4
 * on the raw data, before anything else reads it. Older inch fields ("kerfIn") are left
 * alone: they are converted with ticksFromInches, which already yields 64ths.
 */
export function scaleLegacyTicks(raw: unknown, factor = 4): unknown {
  if (Array.isArray(raw)) return raw.map((item) => scaleLegacyTicks(item, factor));
  if (!raw || typeof raw !== "object") return raw;
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    out[key] =
      typeof value === "number" && key.endsWith("Ticks")
        ? value * factor
        : scaleLegacyTicks(value, factor);
  }
  return out;
}

export function migratePersisted(persisted: unknown, fromVersion: number): PersistSlice {
  const p = (
    fromVersion < TICKS_64_VERSION ? scaleLegacyTicks(persisted ?? {}) : (persisted ?? {})
  ) as Record<string, unknown>;
  let settings = migrateSettings(p.settings);
  // v4 defaulted to ft-in-frac; finish work reads inches. Keep mm / decimal-in.
  if (fromVersion < 5 && settings.unitDisplay === "ft-in-frac") {
    settings = { ...settings, unitDisplay: "in-frac" };
  }
  const calcMemoryIn = num(p.calcMemoryIn, 0);
  const calcTape = Array.isArray(p.calcTape) ? p.calcTape : [];

  if (fromVersion >= 2 && Array.isArray(p.jobs) && p.jobs.some(isV2Job)) {
    return normalizeSlice({
      settings,
      jobs: (p.jobs as unknown[]).map(normalizeJob),
      activeJobId: str(p.activeJobId),
      calcMemoryIn,
      calcTape,
    });
  }

  const v1Jobs = Array.isArray(p.jobs)
    ? (p.jobs as Record<string, unknown>[]).map(migrateV1Job)
    : [makeDefaultJob()];
  const jobs = v1Jobs.length ? v1Jobs : [makeDefaultJob()];

  const rootOffcuts = Array.isArray(p.offcuts)
    ? (p.offcuts as Record<string, unknown>[]).map(normalizeOffcut)
    : [];
  for (const off of rootOffcuts) {
    const job = jobs.find((j) => j.id === off.sourceJobId) ?? jobs[0];
    if (!job) break;
    if (!off.sourceJobName) off.sourceJobName = job.name;
    if (!off.sourceJobId) off.sourceJobId = job.id;
    job.offcuts = [...job.offcuts, off];
  }

  return normalizeSlice({
    settings,
    jobs,
    activeJobId: str(p.activeJobId),
    calcMemoryIn,
    calcTape,
  });
}
