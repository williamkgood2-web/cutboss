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

test("6' 3-1/4\" is 75.25 inches → 4816 ticks (64ths)", () => {
  assert.equal(ticksFromInches(75.25), 4816);
  assert.equal(inchesFromTicks(4816), 75.25);
});

test("a 32nd, and half of one, is stored exactly", () => {
  const thirteen32nds = 5 + 13 / 32;
  assert.equal(ticksFromInches(thirteen32nds), 346);
  assert.equal(inchesFromTicks(346), thirteen32nds);
  assert.equal(inchesFromTicks(ticksFromInches(3 / 64)), 3 / 64);
  assert.equal(TICK.thirtySecond, 2);
});

test("16\" keep threshold", () => {
  assert.equal(ticksFromInches(16), 1024);
  assert.equal(ticksFromInches(6), 384);
});

test("kerf 1/8\" is 8 ticks", () => {
  assert.equal(TICK.eighth, 8);
  assert.equal(ticksFromInches(0.125), 8);
});
