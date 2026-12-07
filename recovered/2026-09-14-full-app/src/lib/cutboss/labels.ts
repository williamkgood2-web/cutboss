import type { Grade, GrainDir, SheetGrainAlong } from "./types.ts";

/**
 * Will’s sheet grain language (WINS):
 * - Vertical = grain follows the long edge (96″ on 4×8) → grainAlong "length"
 * - Horizontal = grain along the short edge (48″) → grainAlong "width"
 *
 * Part chips: with-sheet = part long side follows sheet grain (= Vertical);
 * across = part long side across sheet grain (= Horizontal).
 */
export const GRAIN_LABEL: Record<GrainDir, string> = {
  "with-sheet": "vertical (with grain)",
  across: "horizontal (across grain)",
  "dont-care": "either way",
};

/** Part grain chips — aligned with Will’s Vertical = long/with-grain. */
export const GRAIN_SHORT: Record<GrainDir, string> = {
  "with-sheet": "Vertical",
  across: "Horizontal",
  "dont-care": "Either",
};

/** Sheet stock / material-setup grainAlong chips. */
export const SHEET_GRAIN_ALONG_SHORT: Record<SheetGrainAlong, string> = {
  length: "Vertical",
  width: "Horizontal",
};

export const SHEET_GRAIN_ALONG_TITLE: Record<SheetGrainAlong, string> = {
  length: 'Vertical grain (along 96" long edge)',
  width: 'Horizontal grain (along 48" short edge)',
};

export const GRADE_LABEL: Record<Grade, string> = {
  paint: "Paint",
  stain: "Stain",
};

export const GRAIN_CYCLE: GrainDir[] = ["with-sheet", "across", "dont-care"];

export function nextGrain(current: GrainDir): GrainDir {
  const i = GRAIN_CYCLE.indexOf(current);
  return GRAIN_CYCLE[(i + 1) % GRAIN_CYCLE.length]!;
}
