import assert from "node:assert/strict";
import { test } from "node:test";
import {
  GRAIN_SHORT,
  SHEET_GRAIN_ALONG_SHORT,
  SHEET_GRAIN_ALONG_TITLE,
} from "./labels.ts";

test("Will sheet grain: Vertical ↔ length (long), Horizontal ↔ width (short)", () => {
  assert.equal(SHEET_GRAIN_ALONG_SHORT.length, "Vertical");
  assert.equal(SHEET_GRAIN_ALONG_SHORT.width, "Horizontal");
  assert.match(SHEET_GRAIN_ALONG_TITLE.length, /96/);
  assert.match(SHEET_GRAIN_ALONG_TITLE.width, /48/);
});

test("Will part grain: with-sheet = Vertical, across = Horizontal", () => {
  assert.equal(GRAIN_SHORT["with-sheet"], "Vertical");
  assert.equal(GRAIN_SHORT.across, "Horizontal");
  assert.equal(GRAIN_SHORT["dont-care"], "Either");
});
