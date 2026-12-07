import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { newId } from "../cutboss/ids.ts";
import { TICK } from "../cutboss/units.ts";
import type { RunBox } from "./run.ts";

/**
 * The cabinet run you are working on. Kept on the device so it is still there after a trip
 * to the calculator. One working run for now; it is not tied to a job.
 */
interface RunState {
  wallTicks: number;
  boxes: RunBox[];
  fillers: number;
  scribe: { topTicks: number; middleTicks: number; bottomTicks: number; allowanceTicks: number };
  setWall: (ticks: number) => void;
  addBox: (widthTicks?: number) => void;
  patchBox: (id: string, patch: Partial<Omit<RunBox, "id">>) => void;
  removeBox: (id: string) => void;
  setFillers: (count: number) => void;
  patchScribe: (patch: Partial<RunState["scribe"]>) => void;
  clearRun: () => void;
  clearScribe: () => void;
}

const EMPTY_SCRIBE = { topTicks: 0, middleTicks: 0, bottomTicks: 0, allowanceTicks: TICK.quarter };

const memory: Record<string, string> = {};
function safeStorage() {
  if (typeof window !== "undefined" && typeof window.localStorage !== "undefined") {
    return window.localStorage;
  }
  return {
    getItem: (k: string) => memory[k] ?? null,
    setItem: (k: string, v: string) => {
      memory[k] = v;
    },
    removeItem: (k: string) => {
      delete memory[k];
    },
  };
}

export const useRun = create<RunState>()(
  persist(
    (set) => ({
      wallTicks: 0,
      boxes: [],
      fillers: 2,
      scribe: EMPTY_SCRIBE,
      setWall: (wallTicks) => set({ wallTicks: Math.max(0, wallTicks) }),
      addBox: (widthTicks = 0) =>
        set((s) => {
          // Tapping the same quick width again counts up the last row instead of adding a twin.
          const last = s.boxes[s.boxes.length - 1];
          if (widthTicks > 0 && last && last.widthTicks === widthTicks && !last.label) {
            return {
              boxes: s.boxes.map((b) => (b.id === last.id ? { ...b, qty: b.qty + 1 } : b)),
            };
          }
          return { boxes: [...s.boxes, { id: newId(), label: "", widthTicks, qty: 1 }] };
        }),
      patchBox: (id, patch) =>
        set((s) => ({ boxes: s.boxes.map((b) => (b.id === id ? { ...b, ...patch } : b)) })),
      removeBox: (id) => set((s) => ({ boxes: s.boxes.filter((b) => b.id !== id) })),
      setFillers: (count) => set({ fillers: Math.max(0, Math.min(6, Math.round(count))) }),
      patchScribe: (patch) => set((s) => ({ scribe: { ...s.scribe, ...patch } })),
      clearRun: () => set({ wallTicks: 0, boxes: [], fillers: 2 }),
      clearScribe: () => set((s) => ({ scribe: { ...EMPTY_SCRIBE, allowanceTicks: s.scribe.allowanceTicks } })),
    }),
    {
      name: "onesixteenth-run",
      version: 1,
      storage: createJSONStorage(safeStorage),
      partialize: (s) => ({
        wallTicks: s.wallTicks,
        boxes: s.boxes,
        fillers: s.fillers,
        scribe: s.scribe,
      }),
    },
  ),
);
