import assert from "node:assert/strict";
import { test } from "node:test";
import { DEFAULT_SETTINGS } from "./defaults.ts";
import { keepSheetLeftover, keepStickLeftover } from "./leftover.ts";
import { ticksFromInches } from "./units.ts";

test("stick leftover default keep is 16\"", () => {
  const t = DEFAULT_SETTINGS.leftoverKeepStickTicks;
  assert.equal(t, ticksFromInches(16));
  assert.equal(keepStickLeftover(t, t), true);
  assert.equal(keepStickLeftover(t - 1, t), false);
});

test("sheet leftover default keep is both sides ≥ 6\"", () => {
  const t = DEFAULT_SETTINGS.leftoverKeepSheetTicks;
  assert.equal(t, ticksFromInches(6));
  assert.equal(keepSheetLeftover(t, t, t), true);
  assert.equal(keepSheetLeftover(t, t - 1, t), false);
  assert.equal(keepSheetLeftover(t - 1, ticksFromInches(24), t), false);
});
