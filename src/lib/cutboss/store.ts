import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { TapeLine } from "./calc-engine.ts";
import {
  DEFAULT_JOB_ID,
  DEFAULT_SETTINGS,
  defaultJobName,
  makeDefaultJob,
  makeSheetMaterial,
  makeStickMaterial,
  uniqueJobName,
} from "./defaults.ts";
import { newId } from "./ids.ts";
import { sheetKeepers, stickKeepers } from "./leftover.ts";
import { migratePersisted, normalizeSlice, TICKS_64_VERSION } from "./migrate.ts";
import { activeSheetMaterial, activeStickMaterial } from "./select.ts";
import { cutbossStorage } from "./storage.ts";
import type {
  Grade,
  GrainDir,
  Job,
  Offcut,
  Settings,
  SheetMaterial,
  SheetPart,
  SheetSequenceResult,
  StickMaterial,
  StickPart,
  StickSequenceResult,
} from "./types.ts";
import { endTrimTicksForGrade, ticksFromInches } from "./units.ts";

const noopStorage = {
  getItem: async () => null,
  setItem: async () => {},
  removeItem: async () => {},
};

/** Where this app keeps its data. */
export const STORE_KEY = "onesixteenth";
/** The calculator-only app's key. Read once to carry settings, memory and tape over; never written. */
const LEGACY_STORE_KEY = "cutboss";

const carryOverStorage = {
  ...cutbossStorage,
  getItem: async (name: string) => {
    const own = await cutbossStorage.getItem(name);
    if (own !== null || name !== STORE_KEY) return own;
    return cutbossStorage.getItem(LEGACY_STORE_KEY);
  },
};

function memorySafeStorage() {
  if (typeof window === "undefined") return noopStorage;
  return carryOverStorage;
}

export interface CutBossState {
  hydrated: boolean;
  settings: Settings;
  jobs: Job[];
  activeJobId: string;
  calcMemoryIn: number;
  calcTape: TapeLine[];
  setHydrated: (value: boolean) => void;
  patchSettings: (patch: Partial<Settings>) => void;
  setActiveJob: (id: string) => void;
  addJob: () => string;
  renameJob: (id: string, name: string) => void;
  setJobNotes: (id: string, notes: string) => void;
  deleteJob: (id: string) => void;
  setActiveStickMaterial: (id: string) => void;
  setActiveSheetMaterial: (id: string) => void;
  addStickMaterial: () => string;
  addSheetMaterial: () => string;
  renameStickMaterial: (name: string) => void;
  renameSheetMaterial: (name: string) => void;
  patchStickMaterial: (id: string, patch: Partial<StickMaterial>) => void;
  patchSheetMaterial: (id: string, patch: Partial<SheetMaterial>) => void;
  setStickGrade: (id: string, grade: Grade) => void;
  setSheetGrade: (id: string, grade: Grade) => void;
  setStickStockQty: (lengthTicks: number, qty: number) => void;
  setSheetStockQty: (widthTicks: number, lengthTicks: number, qty: number) => void;
  addStickPart: (input: {
    label: string;
    lengthIn: number;
    qty: number;
    group?: string;
    pairKey?: string;
    materialId?: string;
  }) => void;
  addStickParts: (
    rows: { label: string; lengthTicks: number; qty: number; group?: string; pairKey?: string }[],
  ) => void;
  addBlankStickPart: () => void;
  duplicateStickPart: (id: string) => void;
  clearStickParts: () => void;
  toggleStickOffcut: (id: string) => void;
  consumeOffcuts: (ids: string[]) => void;
  recordStickLeftovers: (materialName: string, leftoverTicks: number[]) => void;
  recordSheetLeftovers: (
    materialName: string,
    rects: { widthTicks: number; lengthTicks: number }[],
  ) => void;
  saveStickSequenceOffcuts: () => number;
  saveSheetSequenceOffcuts: () => number;
  addManualOffcut: (input: {
    type: "stick" | "sheet";
    materialName: string;
    lengthTicks?: number;
    widthTicks?: number;
    note?: string;
  }) => string;
  sendOffcutToRun: (id: string) => "stick" | "sheet" | null;
  importSlice: (slice: {
    settings: Settings;
    jobs: Job[];
    activeJobId: string;
    calcMemoryIn: number;
    calcTape: TapeLine[];
  }) => void;
  patchSequenceCut: (stickId: string, cutId: string, done: boolean) => void;
  patchSequenceSheetCut: (
    sheetId: string,
    stripId: string,
    cutId: string | null,
    done: boolean,
  ) => void;
  addSheetPart: (input: {
    label: string;
    widthIn: number;
    lengthIn: number;
    qty: number;
    grain?: GrainDir;
    group?: string;
    pairKey?: string;
    materialId?: string;
  }) => void;
  addSheetParts: (
    rows: {
      label: string;
      widthTicks: number;
      lengthTicks: number;
      qty: number;
      group?: string;
      pairKey?: string;
      grain?: GrainDir;
    }[],
  ) => void;
  addBlankSheetPart: () => void;
  duplicateSheetPart: (id: string) => void;
  clearSheetParts: () => void;
  toggleSheetOffcut: (id: string) => void;
  patchStickPart: (partId: string, patch: Partial<StickPart>) => void;
  patchSheetPart: (partId: string, patch: Partial<SheetPart>) => void;
  removeStickPart: (id: string) => void;
  removeSheetPart: (id: string) => void;
  patchOffcut: (id: string, patch: Partial<Pick<Offcut, "keep" | "note">>) => void;
  setStickSequence: (result: StickSequenceResult) => void;
  setSheetSequence: (result: SheetSequenceResult) => void;
  setCalcMemory: (inches: number) => void;
  setCalcTape: (tape: TapeLine[]) => void;
}

function touchJob(job: Job, patch: Partial<Job>): Job {
  return { ...job, ...patch, updatedAt: Date.now() };
}

function mapActiveJob(jobs: Job[], activeJobId: string, fn: (job: Job) => Job): Job[] {
  return jobs.map((j) => (j.id === activeJobId ? fn(j) : j));
}

function ensureJobs(state: { jobs: Job[]; activeJobId: string }) {
  if (!state.jobs.length) {
    state.jobs = [makeDefaultJob()];
    state.activeJobId = state.jobs[0]!.id;
  }
  if (!state.jobs.some((j) => j.id === state.activeJobId)) {
    state.activeJobId = state.jobs[0]!.id;
  }
  for (const job of state.jobs) {
    if (!job.stickMaterials.length) job.stickMaterials = [makeStickMaterial()];
    if (!job.sheetMaterials.length) job.sheetMaterials = [makeSheetMaterial()];
    if (!job.stickMaterials.some((m) => m.id === job.activeStickMaterialId)) {
      job.activeStickMaterialId = job.stickMaterials[0]!.id;
    }
    if (!job.sheetMaterials.some((m) => m.id === job.activeSheetMaterialId)) {
      job.activeSheetMaterialId = job.sheetMaterials[0]!.id;
    }
  }
}

export const useCutBoss = create<CutBossState>()(
  persist(
    (set, get) => ({
      hydrated: false,
      settings: DEFAULT_SETTINGS,
      jobs: [makeDefaultJob()],
      activeJobId: DEFAULT_JOB_ID,
      calcMemoryIn: 0,
      calcTape: [],
      setHydrated: (value) => set({ hydrated: value }),
      patchSettings: (patch) =>
        set((s) => ({ settings: { ...s.settings, ...patch } })),
      setActiveJob: (id) => {
        if (get().jobs.some((j) => j.id === id)) set({ activeJobId: id });
      },
      addJob: () => {
        const id = newId("job");
        const now = Date.now();
        const names = get().jobs.map((j) => j.name);
        const job: Job = {
          ...makeDefaultJob(now),
          id,
          name: uniqueJobName(defaultJobName(new Date(now)), names),
        };
        set((s) => ({ jobs: [...s.jobs, job], activeJobId: id }));
        return id;
      },
      renameJob: (id, name) => {
        const trimmed = name.trim() || defaultJobName();
        set((s) => ({
          jobs: s.jobs.map((j) => (j.id === id ? touchJob(j, { name: trimmed }) : j)),
        }));
      },
      setJobNotes: (id, notes) => {
        set((s) => ({
          jobs: s.jobs.map((j) => (j.id === id ? touchJob(j, { notes }) : j)),
        }));
      },
      deleteJob: (id) => {
        const { jobs, activeJobId } = get();
        // Last job: replace with a fresh default rather than no-op (Delete & start fresh).
        if (jobs.length <= 1) {
          const fresh = makeDefaultJob();
          set({ jobs: [fresh], activeJobId: fresh.id });
          return;
        }
        const next = jobs.filter((j) => j.id !== id);
        const nextActive = activeJobId === id ? next[0]!.id : activeJobId;
        set({ jobs: next, activeJobId: nextActive });
      },
      setActiveStickMaterial: (id) => {
        const { activeJobId } = get();
        set((s) => ({
          jobs: mapActiveJob(s.jobs, activeJobId, (j) =>
            j.stickMaterials.some((m) => m.id === id)
              ? touchJob(j, { activeStickMaterialId: id })
              : j,
          ),
        }));
      },
      setActiveSheetMaterial: (id) => {
        const { activeJobId } = get();
        set((s) => ({
          jobs: mapActiveJob(s.jobs, activeJobId, (j) =>
            j.sheetMaterials.some((m) => m.id === id)
              ? touchJob(j, { activeSheetMaterialId: id })
              : j,
          ),
        }));
      },
      addStickMaterial: () => {
        const { activeJobId, jobs } = get();
        const job = jobs.find((j) => j.id === activeJobId) ?? jobs[0]!;
        const n = job.stickMaterials.length + 1;
        const material = makeStickMaterial({ name: `Stick ${n}` });
        set((s) => ({
          jobs: mapActiveJob(s.jobs, activeJobId, (j) =>
            touchJob(j, {
              stickMaterials: [...j.stickMaterials, material],
              activeStickMaterialId: material.id,
            }),
          ),
        }));
        return material.id;
      },
      addSheetMaterial: () => {
        const { activeJobId, jobs } = get();
        const job = jobs.find((j) => j.id === activeJobId) ?? jobs[0]!;
        const n = job.sheetMaterials.length + 1;
        const material = makeSheetMaterial({ name: `Sheet ${n}` });
        set((s) => ({
          jobs: mapActiveJob(s.jobs, activeJobId, (j) =>
            touchJob(j, {
              sheetMaterials: [...j.sheetMaterials, material],
              activeSheetMaterialId: material.id,
            }),
          ),
        }));
        return material.id;
      },
      renameStickMaterial: (name) => {
        const trimmed = name.trim() || "Stock";
        const { activeJobId } = get();
        set((s) => ({
          jobs: mapActiveJob(s.jobs, activeJobId, (j) =>
            touchJob(j, {
              stickMaterials: j.stickMaterials.map((m) =>
                m.id === j.activeStickMaterialId ? { ...m, name: trimmed } : m,
              ),
            }),
          ),
        }));
      },
      renameSheetMaterial: (name) => {
        const trimmed = name.trim() || "Sheet";
        const { activeJobId } = get();
        set((s) => ({
          jobs: mapActiveJob(s.jobs, activeJobId, (j) =>
            touchJob(j, {
              sheetMaterials: j.sheetMaterials.map((m) =>
                m.id === j.activeSheetMaterialId ? { ...m, name: trimmed } : m,
              ),
            }),
          ),
        }));
      },
      patchStickMaterial: (id, patch) => {
        const { activeJobId } = get();
        set((s) => ({
          jobs: mapActiveJob(s.jobs, activeJobId, (j) =>
            touchJob(j, {
              stickMaterials: j.stickMaterials.map((m) =>
                m.id === id ? { ...m, ...patch, id: m.id } : m,
              ),
            }),
          ),
        }));
      },
      patchSheetMaterial: (id, patch) => {
        const { activeJobId } = get();
        const packingKeys = [
          "kerfTicks",
          "edgeTrimTicks",
          "partOversizeTicks",
          "grainAlong",
          "grainDefault",
          "trimAllEdges",
          "stockSheets",
        ] as const;
        const affectsPacking = packingKeys.some((k) => k in patch);
        set((s) => ({
          jobs: mapActiveJob(s.jobs, activeJobId, (j) =>
            touchJob(j, {
              sheetMaterials: j.sheetMaterials.map((m) => {
                if (m.id !== id) return m;
                const next = { ...m, ...patch, id: m.id };
                if (patch.lastSequence !== undefined) return next;
                if (affectsPacking) return { ...next, lastSequence: null };
                return next;
              }),
            }),
          ),
        }));
      },
      setStickGrade: (id, grade) => {
        const { activeJobId } = get();
        set((s) => ({
          jobs: mapActiveJob(s.jobs, activeJobId, (j) =>
            touchJob(j, {
              stickMaterials: j.stickMaterials.map((m) =>
                m.id === id
                  ? { ...m, grade, endTrimTicks: endTrimTicksForGrade(grade) }
                  : m,
              ),
            }),
          ),
        }));
      },
      setSheetGrade: (id, grade) => {
        const { activeJobId } = get();
        set((s) => ({
          jobs: mapActiveJob(s.jobs, activeJobId, (j) =>
            touchJob(j, {
              sheetMaterials: j.sheetMaterials.map((m) =>
                m.id === id ? { ...m, grade } : m,
              ),
            }),
          ),
        }));
      },
      setStickStockQty: (lengthTicks, qty) => {
        const { activeJobId } = get();
        const nextQty = Math.max(0, Math.round(qty) || 0);
        set((s) => ({
          jobs: mapActiveJob(s.jobs, activeJobId, (j) =>
            touchJob(j, {
              stickMaterials: j.stickMaterials.map((m) =>
                m.id === j.activeStickMaterialId
                  ? {
                      ...m,
                      lastSequence: null,
                      stockLengths: m.stockLengths.map((st) =>
                        st.lengthTicks === lengthTicks ? { ...st, qty: nextQty } : st,
                      ),
                    }
                  : m,
              ),
            }),
          ),
        }));
      },
      setSheetStockQty: (widthTicks, lengthTicks, qty) => {
        const { activeJobId } = get();
        const nextQty = Math.max(0, Math.round(qty) || 0);
        set((s) => ({
          jobs: mapActiveJob(s.jobs, activeJobId, (j) =>
            touchJob(j, {
              sheetMaterials: j.sheetMaterials.map((m) =>
                m.id === j.activeSheetMaterialId
                  ? {
                      ...m,
                      lastSequence: null,
                      stockSheets: m.stockSheets.map((st) =>
                        st.widthTicks === widthTicks && st.lengthTicks === lengthTicks
                          ? { ...st, qty: nextQty }
                          : st,
                      ),
                    }
                  : m,
              ),
            }),
          ),
        }));
      },
      addStickPart: (input) => {
        const { activeJobId } = get();
        const part: StickPart = {
          id: newId("stk"),
          label: input.label.trim() || "Part",
          lengthTicks: ticksFromInches(input.lengthIn),
          qty: Math.max(1, Math.round(input.qty) || 1),
          group: input.group?.trim() ?? "",
          pairKey: input.pairKey?.trim() ?? "",
          done: false,
        };
        set((s) => ({
          jobs: mapActiveJob(s.jobs, activeJobId, (j) => {
            const mid = input.materialId ?? j.activeStickMaterialId;
            return touchJob(j, {
              stickMaterials: j.stickMaterials.map((m) =>
                m.id === mid
                  ? { ...m, parts: [...m.parts, part], lastSequence: null }
                  : m,
              ),
            });
          }),
        }));
      },
      addStickParts: (rows) => {
        if (!rows.length) return;
        const { activeJobId } = get();
        const parts: StickPart[] = rows.map((row) => ({
          id: newId("stk"),
          label: row.label.trim() || "Part",
          lengthTicks: Math.max(0, Math.round(row.lengthTicks) || 0),
          qty: Math.max(1, Math.round(row.qty) || 1),
          group: row.group?.trim() ?? "",
          pairKey: row.pairKey?.trim() ?? "",
          done: false,
        }));
        set((s) => ({
          jobs: mapActiveJob(s.jobs, activeJobId, (j) =>
            touchJob(j, {
              stickMaterials: j.stickMaterials.map((m) =>
                m.id === j.activeStickMaterialId
                  ? { ...m, parts: [...m.parts, ...parts], lastSequence: null }
                  : m,
              ),
            }),
          ),
        }));
      },
      addBlankStickPart: () => {
        const { activeJobId, jobs } = get();
        const job = jobs.find((j) => j.id === activeJobId) ?? jobs[0]!;
        const mat = job.stickMaterials.find((m) => m.id === job.activeStickMaterialId);
        const n = (mat?.parts.length ?? 0) + 1;
        const part: StickPart = {
          id: newId("stk"),
          label: `Part ${n}`,
          lengthTicks: 0,
          qty: 1,
          group: "",
          pairKey: "",
          done: false,
        };
        set((s) => ({
          jobs: mapActiveJob(s.jobs, activeJobId, (j) =>
            touchJob(j, {
              stickMaterials: j.stickMaterials.map((m) =>
                m.id === j.activeStickMaterialId
                  ? { ...m, parts: [...m.parts, part], lastSequence: null }
                  : m,
              ),
            }),
          ),
        }));
      },
      duplicateStickPart: (id) => {
        const { activeJobId } = get();
        set((s) => ({
          jobs: mapActiveJob(s.jobs, activeJobId, (j) =>
            touchJob(j, {
              stickMaterials: j.stickMaterials.map((m) => {
                const src = m.parts.find((p) => p.id === id);
                if (!src) return m;
                const copy: StickPart = { ...src, id: newId("stk"), done: false };
                const idx = m.parts.findIndex((p) => p.id === id);
                const parts = m.parts.slice();
                parts.splice(idx + 1, 0, copy);
                return { ...m, parts, lastSequence: null };
              }),
            }),
          ),
        }));
      },
      clearStickParts: () => {
        const { activeJobId } = get();
        set((s) => ({
          jobs: mapActiveJob(s.jobs, activeJobId, (j) =>
            touchJob(j, {
              stickMaterials: j.stickMaterials.map((m) =>
                m.id === j.activeStickMaterialId ? { ...m, parts: [], lastSequence: null } : m,
              ),
            }),
          ),
        }));
      },
      toggleStickOffcut: (id) => {
        const { activeJobId } = get();
        set((s) => ({
          jobs: mapActiveJob(s.jobs, activeJobId, (j) =>
            touchJob(j, {
              stickMaterials: j.stickMaterials.map((m) => {
                if (m.id !== j.activeStickMaterialId) return m;
                const has = m.selectedOffcutIds.includes(id);
                return {
                  ...m,
                  lastSequence: null,
                  selectedOffcutIds: has
                    ? m.selectedOffcutIds.filter((x) => x !== id)
                    : [...m.selectedOffcutIds, id],
                };
              }),
            }),
          ),
        }));
      },
      consumeOffcuts: (ids) => {
        if (!ids.length) return;
        const drop = new Set(ids);
        set((s) => ({
          jobs: s.jobs.map((j) => {
            const nextOff = j.offcuts.filter((o) => !drop.has(o.id));
            const touchedMats =
              j.stickMaterials.some((m) => m.selectedOffcutIds.some((id) => drop.has(id))) ||
              j.sheetMaterials.some((m) => m.selectedOffcutIds.some((id) => drop.has(id)));
            if (nextOff.length === j.offcuts.length && !touchedMats) return j;
            return touchJob(j, {
              offcuts: nextOff,
              stickMaterials: j.stickMaterials.map((m) => ({
                ...m,
                selectedOffcutIds: m.selectedOffcutIds.filter((id) => !drop.has(id)),
              })),
              sheetMaterials: j.sheetMaterials.map((m) => ({
                ...m,
                selectedOffcutIds: m.selectedOffcutIds.filter((id) => !drop.has(id)),
              })),
            });
          }),
        }));
      },
      recordStickLeftovers: (materialName, leftoverTicks) => {
        const { activeJobId } = get();
        const keepers = leftoverTicks.filter((n) => n > 0);
        if (!keepers.length) return;
        set((s) => ({
          jobs: mapActiveJob(s.jobs, activeJobId, (j) => {
            const added: Offcut[] = keepers.map((lengthTicks) => ({
              id: newId("off"),
              type: "stick",
              materialName,
              lengthTicks,
              sourceJobId: j.id,
              sourceJobName: j.name,
              date: Date.now(),
              keep: true,
              note: "from sequence",
            }));
            return touchJob(j, { offcuts: [...j.offcuts, ...added] });
          }),
        }));
      },
      recordSheetLeftovers: (materialName, rects) => {
        const { activeJobId } = get();
        const keepers = rects.filter((r) => r.widthTicks > 0 && r.lengthTicks > 0);
        if (!keepers.length) return;
        set((s) => ({
          jobs: mapActiveJob(s.jobs, activeJobId, (j) => {
            const added: Offcut[] = keepers.map((r) => ({
              id: newId("off"),
              type: "sheet" as const,
              materialName,
              widthTicks: r.widthTicks,
              lengthTicks: r.lengthTicks,
              grain: "dont-care" as const,
              sourceJobId: j.id,
              sourceJobName: j.name,
              date: Date.now(),
              keep: true,
              note: "from sequence",
            }));
            return touchJob(j, { offcuts: [...j.offcuts, ...added] });
          }),
        }));
      },
      saveStickSequenceOffcuts: () => {
        const { activeJobId, jobs } = get();
        const job = jobs.find((j) => j.id === activeJobId) ?? jobs[0]!;
        const mat = activeStickMaterial(job);
        if (!mat.lastSequence || mat.lastSequence.leftoversSaved) return 0;
        const keepers = stickKeepers(mat.lastSequence);
        if (!keepers.length) {
          get().setStickSequence({ ...mat.lastSequence, leftoversSaved: true });
          return 0;
        }
        get().recordStickLeftovers(mat.name, keepers);
        const next = get();
        const j2 = next.jobs.find((j) => j.id === activeJobId) ?? next.jobs[0]!;
        const m2 = activeStickMaterial(j2);
        if (m2.lastSequence) {
          next.setStickSequence({ ...m2.lastSequence, leftoversSaved: true });
        }
        return keepers.length;
      },
      saveSheetSequenceOffcuts: () => {
        const { activeJobId, jobs } = get();
        const job = jobs.find((j) => j.id === activeJobId) ?? jobs[0]!;
        const mat = activeSheetMaterial(job);
        if (!mat.lastSequence || mat.lastSequence.leftoversSaved) return 0;
        const keepers = sheetKeepers(mat.lastSequence);
        if (!keepers.length) {
          get().setSheetSequence({ ...mat.lastSequence, leftoversSaved: true });
          return 0;
        }
        get().recordSheetLeftovers(mat.name, keepers);
        const next = get();
        const j2 = next.jobs.find((j) => j.id === activeJobId) ?? next.jobs[0]!;
        const m2 = activeSheetMaterial(j2);
        if (m2.lastSequence) {
          next.setSheetSequence({ ...m2.lastSequence, leftoversSaved: true });
        }
        return keepers.length;
      },
      addManualOffcut: (input) => {
        const { activeJobId } = get();
        const id = newId("off");
        const name = input.materialName.trim() || "Stock";
        set((s) => ({
          jobs: mapActiveJob(s.jobs, activeJobId, (j) => {
            const off: Offcut = {
              id,
              type: input.type,
              materialName: name,
              lengthTicks: input.lengthTicks,
              widthTicks: input.type === "sheet" ? input.widthTicks : undefined,
              grain: input.type === "sheet" ? "dont-care" : undefined,
              sourceJobId: j.id,
              sourceJobName: j.name,
              date: Date.now(),
              keep: true,
              note: input.note?.trim() ?? "",
            };
            return touchJob(j, { offcuts: [...j.offcuts, off] });
          }),
        }));
        return id;
      },
      sendOffcutToRun: (id) => {
        const { jobs } = get();
        const off = jobs.flatMap((j) => j.offcuts).find((o) => o.id === id);
        if (!off || !off.keep) return null;
        if (off.type === "stick") {
          const mat = activeStickMaterial(jobs.find((j) => j.id === get().activeJobId) ?? jobs[0]!);
          if (!mat.selectedOffcutIds.includes(id)) get().toggleStickOffcut(id);
          return "stick";
        }
        const mat = activeSheetMaterial(jobs.find((j) => j.id === get().activeJobId) ?? jobs[0]!);
        if (!mat.selectedOffcutIds.includes(id)) get().toggleSheetOffcut(id);
        return "sheet";
      },
      importSlice: (slice) => {
        const next = normalizeSlice({
          settings: slice.settings,
          jobs: slice.jobs,
          activeJobId: slice.activeJobId,
          calcMemoryIn: slice.calcMemoryIn,
          calcTape: slice.calcTape,
        });
        ensureJobs(next);
        set({
          settings: next.settings,
          jobs: next.jobs,
          activeJobId: next.activeJobId,
          calcMemoryIn: next.calcMemoryIn,
          calcTape: Array.isArray(next.calcTape) ? (next.calcTape as TapeLine[]) : [],
        });
      },
      patchSequenceCut: (stickId, cutId, done) => {
        const { activeJobId } = get();
        set((s) => ({
          jobs: mapActiveJob(s.jobs, activeJobId, (j) =>
            touchJob(j, {
              stickMaterials: j.stickMaterials.map((m) => {
                if (m.id !== j.activeStickMaterialId || !m.lastSequence) return m;
                const sticks = m.lastSequence.sticks.map((st) =>
                  st.id === stickId
                    ? {
                        ...st,
                        cuts: st.cuts.map((c) => (c.id === cutId ? { ...c, done } : c)),
                      }
                    : st,
                );
                const allCuts = sticks.flatMap((st) => st.cuts);
                const parts = m.parts.map((p) => {
                  const related = allCuts.filter((c) => c.partId === p.id);
                  if (!related.length) return p;
                  return { ...p, done: related.every((c) => c.done) };
                });
                return {
                  ...m,
                  parts,
                  lastSequence: { ...m.lastSequence, sticks },
                };
              }),
            }),
          ),
        }));
      },
      addSheetPart: (input) => {
        const { activeJobId } = get();
        set((s) => ({
          jobs: mapActiveJob(s.jobs, activeJobId, (j) => {
            const mid = input.materialId ?? j.activeSheetMaterialId;
            const material = j.sheetMaterials.find((m) => m.id === mid);
            const part: SheetPart = {
              id: newId("sht"),
              label: input.label.trim() || "Part",
              widthTicks: ticksFromInches(input.widthIn),
              lengthTicks: ticksFromInches(input.lengthIn),
              qty: Math.max(1, Math.round(input.qty) || 1),
              grain: input.grain ?? material?.grainDefault ?? "with-sheet",
              group: input.group?.trim() ?? "",
              pairKey: input.pairKey?.trim() ?? "",
              done: false,
            };
            return touchJob(j, {
              sheetMaterials: j.sheetMaterials.map((m) =>
                m.id === mid
                  ? { ...m, parts: [...m.parts, part], lastSequence: null }
                  : m,
              ),
            });
          }),
        }));
      },
      addSheetParts: (rows) => {
        if (!rows.length) return;
        const { activeJobId } = get();
        set((s) => ({
          jobs: mapActiveJob(s.jobs, activeJobId, (j) => {
            const mid = j.activeSheetMaterialId;
            const material = j.sheetMaterials.find((m) => m.id === mid);
            const parts: SheetPart[] = rows.map((row) => ({
              id: newId("sht"),
              label: row.label.trim() || "Part",
              widthTicks: Math.max(0, Math.round(row.widthTicks) || 0),
              lengthTicks: Math.max(0, Math.round(row.lengthTicks) || 0),
              qty: Math.max(1, Math.round(row.qty) || 1),
              grain: row.grain ?? material?.grainDefault ?? "with-sheet",
              group: row.group?.trim() ?? "",
              pairKey: row.pairKey?.trim() ?? "",
              done: false,
            }));
            return touchJob(j, {
              sheetMaterials: j.sheetMaterials.map((m) =>
                m.id === mid ? { ...m, parts: [...m.parts, ...parts], lastSequence: null } : m,
              ),
            });
          }),
        }));
      },
      addBlankSheetPart: () => {
        const { activeJobId, jobs } = get();
        const job = jobs.find((j) => j.id === activeJobId) ?? jobs[0]!;
        const mat = job.sheetMaterials.find((m) => m.id === job.activeSheetMaterialId);
        const n = (mat?.parts.length ?? 0) + 1;
        const part: SheetPart = {
          id: newId("sht"),
          label: `Part ${n}`,
          widthTicks: 0,
          lengthTicks: 0,
          qty: 1,
          grain: mat?.grainDefault ?? "with-sheet",
          group: "",
          pairKey: "",
          done: false,
        };
        set((s) => ({
          jobs: mapActiveJob(s.jobs, activeJobId, (j) =>
            touchJob(j, {
              sheetMaterials: j.sheetMaterials.map((m) =>
                m.id === j.activeSheetMaterialId
                  ? { ...m, parts: [...m.parts, part], lastSequence: null }
                  : m,
              ),
            }),
          ),
        }));
      },
      duplicateSheetPart: (id) => {
        const { activeJobId } = get();
        set((s) => ({
          jobs: mapActiveJob(s.jobs, activeJobId, (j) =>
            touchJob(j, {
              sheetMaterials: j.sheetMaterials.map((m) => {
                const src = m.parts.find((p) => p.id === id);
                if (!src) return m;
                const copy: SheetPart = { ...src, id: newId("sht"), done: false };
                const idx = m.parts.findIndex((p) => p.id === id);
                const parts = m.parts.slice();
                parts.splice(idx + 1, 0, copy);
                return { ...m, parts, lastSequence: null };
              }),
            }),
          ),
        }));
      },
      clearSheetParts: () => {
        const { activeJobId } = get();
        set((s) => ({
          jobs: mapActiveJob(s.jobs, activeJobId, (j) =>
            touchJob(j, {
              sheetMaterials: j.sheetMaterials.map((m) =>
                m.id === j.activeSheetMaterialId ? { ...m, parts: [], lastSequence: null } : m,
              ),
            }),
          ),
        }));
      },
      toggleSheetOffcut: (id) => {
        const { activeJobId } = get();
        set((s) => ({
          jobs: mapActiveJob(s.jobs, activeJobId, (j) =>
            touchJob(j, {
              sheetMaterials: j.sheetMaterials.map((m) => {
                if (m.id !== j.activeSheetMaterialId) return m;
                const has = m.selectedOffcutIds.includes(id);
                return {
                  ...m,
                  lastSequence: null,
                  selectedOffcutIds: has
                    ? m.selectedOffcutIds.filter((x) => x !== id)
                    : [...m.selectedOffcutIds, id],
                };
              }),
            }),
          ),
        }));
      },
      patchSequenceSheetCut: (sheetId, stripId, cutId, done) => {
        const { activeJobId } = get();
        set((s) => ({
          jobs: mapActiveJob(s.jobs, activeJobId, (j) =>
            touchJob(j, {
              sheetMaterials: j.sheetMaterials.map((m) => {
                if (m.id !== j.activeSheetMaterialId || !m.lastSequence) return m;
                const sheets = m.lastSequence.sheets.map((sh) => {
                  if (sh.id !== sheetId) return sh;
                  return {
                    ...sh,
                    strips: sh.strips.map((st) => {
                      if (st.id !== stripId) return st;
                      if (cutId == null) return { ...st, ripDone: done };
                      return {
                        ...st,
                        cuts: st.cuts.map((c) => (c.id === cutId ? { ...c, done } : c)),
                      };
                    }),
                  };
                });
                const allCuts = sheets.flatMap((sh) => sh.strips.flatMap((st) => st.cuts));
                const parts = m.parts.map((p) => {
                  const related = allCuts.filter((c) => c.partId === p.id);
                  if (!related.length) return p;
                  return { ...p, done: related.every((c) => c.done) };
                });
                return {
                  ...m,
                  parts,
                  lastSequence: { ...m.lastSequence, sheets },
                };
              }),
            }),
          ),
        }));
      },
      patchStickPart: (partId, patch) => {
        const { activeJobId } = get();
        set((s) => ({
          jobs: mapActiveJob(s.jobs, activeJobId, (j) =>
            touchJob(j, {
              stickMaterials: j.stickMaterials.map((m) => ({
                ...m,
                lastSequence: m.parts.some((p) => p.id === partId) ? null : m.lastSequence,
                parts: m.parts.map((p) => (p.id === partId ? { ...p, ...patch, id: p.id } : p)),
              })),
            }),
          ),
        }));
      },
      patchSheetPart: (partId, patch) => {
        const { activeJobId } = get();
        set((s) => ({
          jobs: mapActiveJob(s.jobs, activeJobId, (j) =>
            touchJob(j, {
              sheetMaterials: j.sheetMaterials.map((m) => ({
                ...m,
                lastSequence: m.parts.some((p) => p.id === partId) ? null : m.lastSequence,
                parts: m.parts.map((p) => (p.id === partId ? { ...p, ...patch, id: p.id } : p)),
              })),
            }),
          ),
        }));
      },
      removeStickPart: (id) => {
        const { activeJobId } = get();
        set((s) => ({
          jobs: mapActiveJob(s.jobs, activeJobId, (j) =>
            touchJob(j, {
              stickMaterials: j.stickMaterials.map((m) => ({
                ...m,
                lastSequence: m.parts.some((p) => p.id === id) ? null : m.lastSequence,
                parts: m.parts.filter((p) => p.id !== id),
              })),
            }),
          ),
        }));
      },
      removeSheetPart: (id) => {
        const { activeJobId } = get();
        set((s) => ({
          jobs: mapActiveJob(s.jobs, activeJobId, (j) =>
            touchJob(j, {
              sheetMaterials: j.sheetMaterials.map((m) => ({
                ...m,
                lastSequence: m.parts.some((p) => p.id === id) ? null : m.lastSequence,
                parts: m.parts.filter((p) => p.id !== id),
              })),
            }),
          ),
        }));
      },
      patchOffcut: (id, patch) => {
        set((s) => ({
          jobs: s.jobs.map((j) =>
            j.offcuts.some((o) => o.id === id)
              ? touchJob(j, {
                  offcuts: j.offcuts.map((o) => (o.id === id ? { ...o, ...patch } : o)),
                })
              : j,
          ),
        }));
      },
      setStickSequence: (result) => {
        const { activeJobId } = get();
        set((s) => ({
          jobs: mapActiveJob(s.jobs, activeJobId, (j) =>
            touchJob(j, {
              stickMaterials: j.stickMaterials.map((m) =>
                m.id === j.activeStickMaterialId ? { ...m, lastSequence: result } : m,
              ),
            }),
          ),
        }));
      },
      setSheetSequence: (result) => {
        const { activeJobId } = get();
        set((s) => ({
          jobs: mapActiveJob(s.jobs, activeJobId, (j) =>
            touchJob(j, {
              sheetMaterials: j.sheetMaterials.map((m) =>
                m.id === j.activeSheetMaterialId ? { ...m, lastSequence: result } : m,
              ),
            }),
          ),
        }));
      },
      setCalcMemory: (inches) => set({ calcMemoryIn: inches }),
      setCalcTape: (tape) => set({ calcTape: tape.slice(0, 30) }),
    }),
    {
      name: STORE_KEY,
      version: TICKS_64_VERSION,
      skipHydration: true,
      storage: createJSONStorage(memorySafeStorage),
      partialize: (s) => ({
        settings: s.settings,
        jobs: s.jobs,
        activeJobId: s.activeJobId,
        calcMemoryIn: s.calcMemoryIn,
        calcTape: s.calcTape,
      }),
      migrate: (persisted, fromVersion) => migratePersisted(persisted, fromVersion),
      onRehydrateStorage: () => (state) => {
        if (state) {
          const next = normalizeSlice({
            settings: state.settings,
            jobs: state.jobs,
            activeJobId: state.activeJobId,
            calcMemoryIn: state.calcMemoryIn,
            calcTape: state.calcTape,
          });
          state.settings = next.settings;
          state.jobs = next.jobs;
          state.activeJobId = next.activeJobId;
          state.calcMemoryIn = next.calcMemoryIn;
          state.calcTape = Array.isArray(next.calcTape) ? (next.calcTape as TapeLine[]) : [];
          ensureJobs(state);
        }
        useCutBoss.setState({ hydrated: true });
      },
    },
  ),
);

export function useActiveJob(): Job {
  return useCutBoss((s) => s.jobs.find((j) => j.id === s.activeJobId) ?? s.jobs[0]!);
}

export function useActiveStick(): StickMaterial {
  const job = useActiveJob();
  return activeStickMaterial(job);
}

export function useActiveSheet(): SheetMaterial {
  const job = useActiveJob();
  return activeSheetMaterial(job);
}
