import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { TapeLine } from "./calc-engine.ts";
import { DEFAULT_SETTINGS } from "./defaults.ts";
import { migratePersisted, normalizeSlice } from "./migrate.ts";
import { cutbossStorage } from "./storage.ts";
import type { Settings } from "./types.ts";

const noopStorage = {
  getItem: async () => null,
  setItem: async () => {},
  removeItem: async () => {},
};

function memorySafeStorage() {
  if (typeof window === "undefined") return noopStorage;
  return cutbossStorage;
}

export interface CutBossState {
  hydrated: boolean;
  settings: Settings;
  calcMemoryIn: number;
  calcTape: TapeLine[];
  setHydrated: (value: boolean) => void;
  patchSettings: (patch: Partial<Settings>) => void;
  importSlice: (slice: {
    settings: Settings;
    calcMemoryIn: number;
    calcTape: TapeLine[];
  }) => void;
  setCalcMemory: (inches: number) => void;
  setCalcTape: (tape: TapeLine[]) => void;
}

export const useCutBoss = create<CutBossState>()(
  persist(
    (set) => ({
      hydrated: false,
      settings: DEFAULT_SETTINGS,
      calcMemoryIn: 0,
      calcTape: [],
      setHydrated: (value) => set({ hydrated: value }),
      patchSettings: (patch) =>
        set((s) => ({ settings: { ...s.settings, ...patch } })),
      importSlice: (slice) => {
        const next = normalizeSlice({
          settings: slice.settings,
          calcMemoryIn: slice.calcMemoryIn,
          calcTape: slice.calcTape,
        });
        set({
          settings: next.settings,
          calcMemoryIn: next.calcMemoryIn,
          calcTape: Array.isArray(next.calcTape) ? (next.calcTape as TapeLine[]) : [],
        });
      },
      setCalcMemory: (inches) => set({ calcMemoryIn: inches }),
      setCalcTape: (tape) => set({ calcTape: tape.slice(0, 30) }),
    }),
    {
      name: "cutboss",
      version: 6,
      skipHydration: true,
      storage: createJSONStorage(memorySafeStorage),
      partialize: (s) => ({
        settings: s.settings,
        calcMemoryIn: s.calcMemoryIn,
        calcTape: s.calcTape,
      }),
      migrate: (persisted, fromVersion) => migratePersisted(persisted, fromVersion),
      onRehydrateStorage: () => (state) => {
        if (state) {
          const next = normalizeSlice({
            settings: state.settings,
            calcMemoryIn: state.calcMemoryIn,
            calcTape: state.calcTape,
          });
          state.settings = next.settings;
          state.calcMemoryIn = next.calcMemoryIn;
          state.calcTape = Array.isArray(next.calcTape)
            ? (next.calcTape as TapeLine[])
            : [];
        }
        useCutBoss.setState({ hydrated: true });
      },
    },
  ),
);
