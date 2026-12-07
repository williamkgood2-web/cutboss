import assert from "node:assert/strict";
import { test } from "node:test";
import { DEFAULT_SETTINGS } from "./defaults.ts";
import { FREE_SEQUENCE_CAP, sequenceGate } from "./license.ts";

test("calc is free; first sequence ≤10 parts is free", () => {
  const s = { ...DEFAULT_SETTINGS, pro: false };
  assert.equal(sequenceGate("sticks", FREE_SEQUENCE_CAP, s).allow, true);
  assert.equal(sequenceGate("sheets", 1, s).allow, true);
});

test("more than 10 parts needs unlock", () => {
  const s = { ...DEFAULT_SETTINGS, pro: false };
  const g = sequenceGate("sticks", FREE_SEQUENCE_CAP + 1, s);
  assert.equal(g.allow, false);
});

test("second sequence of the same type needs unlock", () => {
  const s = { ...DEFAULT_SETTINGS, pro: false, sticksFreeUsed: true };
  const g = sequenceGate("sticks", 4, s);
  assert.equal(g.allow, false);
  assert.equal(sequenceGate("sheets", 4, s).allow, true);
});

test("pro skips the cap", () => {
  const s = { ...DEFAULT_SETTINGS, pro: true, sticksFreeUsed: true };
  assert.equal(sequenceGate("sticks", 40, s).allow, true);
});
