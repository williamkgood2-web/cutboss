import { newId } from "./ids.ts";
import type {
  Grade,
  Job,
  Settings,
  SheetMaterial,
  StickMaterial,
} from "./types.ts";
import {
  TICK,
  defaultSheetStocks,
  defaultStickStocks,
  endTrimTicksForGrade,
  ticksFromInches,
} from "./units.ts";

export const DEFAULT_JOB_ID = "job-default";

export const DEFAULT_SETTINGS: Settings = {
  precision: 16,
  unitDisplay: "in-frac",
  theme: "dark",
  haptics: true,
  sticksSequence: "by-room",
  sheetsSequence: "by-rip-width",
  leftoverKeepStickTicks: ticksFromInches(16),
  leftoverKeepSheetTicks: ticksFromInches(6),
  pro: false,
  sticksFreeUsed: false,
  sheetsFreeUsed: false,
};

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

export function defaultJobName(now = new Date()): string {
  return `Job ${MONTHS[now.getMonth()]} ${now.getDate()}`;
}

export function uniqueJobName(base: string, existing: string[]): string {
  if (!existing.includes(base)) return base;
  let n = 2;
  while (existing.includes(`${base} · ${n}`)) n += 1;
  return `${base} · ${n}`;
}

export function makeStickMaterial(
  partial?: Partial<StickMaterial> & { grade?: Grade },
): StickMaterial {
  const grade = partial?.grade ?? "paint";
  return {
    id: partial?.id ?? newId("stkmat"),
    name: partial?.name ?? "3-1/4 colonial casing, paint",
    grade,
    kerfTicks: partial?.kerfTicks ?? TICK.eighth,
    endTrimTicks: partial?.endTrimTicks ?? endTrimTicksForGrade(grade),
    stockLengths: partial?.stockLengths ?? defaultStickStocks(),
    parts: partial?.parts ?? [],
    selectedOffcutIds: partial?.selectedOffcutIds ?? [],
    lastSequence: partial?.lastSequence ?? null,
  };
}

export function makeSheetMaterial(partial?: Partial<SheetMaterial>): SheetMaterial {
  return {
    id: partial?.id ?? newId("shtmat"),
    name: partial?.name ?? "3/4 birch ply",
    thicknessLabel: partial?.thicknessLabel ?? "3/4",
    grade: partial?.grade ?? "stain",
    kerfTicks: partial?.kerfTicks ?? TICK.eighth,
    edgeTrimTicks: partial?.edgeTrimTicks ?? 0,
    partOversizeTicks: partial?.partOversizeTicks ?? 0,
    grainDefault: partial?.grainDefault ?? "with-sheet",
    grainAlong: partial?.grainAlong ?? "length",
    trimAllEdges: partial?.trimAllEdges ?? false,
    stockSheets: partial?.stockSheets ?? defaultSheetStocks(),
    parts: partial?.parts ?? [],
    selectedOffcutIds: partial?.selectedOffcutIds ?? [],
    lastSequence: partial?.lastSequence ?? null,
  };
}

export function makeDefaultJob(now = Date.now()): Job {
  const stick = makeStickMaterial();
  const sheet = makeSheetMaterial();
  return {
    id: DEFAULT_JOB_ID,
    name: defaultJobName(new Date(now)),
    notes: "",
    createdAt: now,
    updatedAt: now,
    stickMaterials: [stick],
    sheetMaterials: [sheet],
    activeStickMaterialId: stick.id,
    activeSheetMaterialId: sheet.id,
    offcuts: [],
  };
}
