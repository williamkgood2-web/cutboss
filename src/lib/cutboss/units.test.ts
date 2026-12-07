import assert from "node:assert/strict";
import { test } from "node:test";
import {
  TICK,
  inchesFromTicks,
  ticksFromInches,
} from "./units.ts";

test("sixteenths round-trip whole inches", () => {
  assert.equal(ticksFromInches(16), TICK.foot / 12 * 16);
  assert.equal(inchesFromTicks(ticksFromInches(192)), 192);
});

test("6' 3-1/4\" is 75.25 inches → 1204 ticks", () => {
  assert.equal(ticksFromInches(75.25), 1204);
  assert.equal(inchesFromTicks(1204), 75.25);
});

test("16\" keep threshold", () => {
  assert.equal(ticksFromInches(16), 256);
  assert.equal(ticksFromInches(6), 96);
});

test("kerf 1/8\" is 2 ticks", () => {
  assert.equal(TICK.eighth, 2);
  assert.equal(ticksFromInches(0.125), 2);
});
