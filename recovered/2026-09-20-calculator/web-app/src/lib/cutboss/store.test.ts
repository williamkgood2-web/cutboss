import assert from "node:assert/strict";
import { test } from "node:test";
import type { TapeLine } from "./calc-engine.ts";
import { DEFAULT_SETTINGS } from "./defaults.ts";
import { useCutBoss } from "./store.ts";

test("patchSettings updates precision and units", () => {
  useCutBoss.setState({ settings: { ...DEFAULT_SETTINGS } });
  useCutBoss.getState().patchSettings({ precision: 8, unitDisplay: "mm" });
  const s = useCutBoss.getState().settings;
  assert.equal(s.precision, 8);
  assert.equal(s.unitDisplay, "mm");
});

test("setCalcMemory and setCalcTape persist in store", () => {
  useCutBoss.getState().setCalcMemory(12.5);
  const line: TapeLine = { id: "t1", expr: "1+1", resultIn: 2 };
  useCutBoss.getState().setCalcTape([line]);
  assert.equal(useCutBoss.getState().calcMemoryIn, 12.5);
  assert.equal(useCutBoss.getState().calcTape.length, 1);
});

test("importSlice replaces settings and calc state", () => {
  useCutBoss.getState().importSlice({
    settings: { ...DEFAULT_SETTINGS, theme: "light", haptics: false },
    calcMemoryIn: 3,
    calcTape: [],
  });
  const s = useCutBoss.getState();
  assert.equal(s.settings.theme, "light");
  assert.equal(s.settings.haptics, false);
  assert.equal(s.calcMemoryIn, 3);
});
