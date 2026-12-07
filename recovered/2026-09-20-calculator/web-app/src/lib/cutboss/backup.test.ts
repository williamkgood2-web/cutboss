import assert from "node:assert/strict";
import { test } from "node:test";
import { parseBackup, serializeBackup } from "./backup.ts";
import { DEFAULT_SETTINGS } from "./defaults.ts";

test("backup round-trips settings and calc memory", () => {
  const json = serializeBackup({
    settings: { ...DEFAULT_SETTINGS, precision: 8, theme: "light" },
    calcMemoryIn: 12,
    calcTape: [],
  });
  const out = parseBackup(json);
  assert.equal(out.ok, true);
  if (!out.ok) return;
  assert.equal(out.slice.settings.precision, 8);
  assert.equal(out.slice.settings.theme, "light");
  assert.equal(out.slice.calcMemoryIn, 12);
});

test("backup accepts a zustand persist envelope", () => {
  const envelope = JSON.stringify({
    state: {
      settings: DEFAULT_SETTINGS,
      calcMemoryIn: 0,
      calcTape: [],
    },
    version: 6,
  });
  const out = parseBackup(envelope);
  assert.equal(out.ok, true);
});

test("legacy backup with jobs still imports calc fields", () => {
  const legacy = JSON.stringify({
    v: 5,
    settings: { ...DEFAULT_SETTINGS, precision: 4 },
    jobs: [{ id: "x" }],
    activeJobId: "x",
    calcMemoryIn: 7,
    calcTape: [],
  });
  const out = parseBackup(legacy);
  assert.equal(out.ok, true);
  if (!out.ok) return;
  assert.equal(out.slice.settings.precision, 4);
  assert.equal(out.slice.calcMemoryIn, 7);
});

test("junk JSON is rejected", () => {
  const out = parseBackup("not json");
  assert.equal(out.ok, false);
});
