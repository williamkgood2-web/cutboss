import type { UnitDisplay } from "./types.ts";

/*
 * "From a photo": the app does not read photos. It hands the user a prompt to
 * give to their own AI app along with a photo of their list. The prompt asks
 * for the answer in the form the Paste box reads, so the answer pastes
 * straight in and goes through the review step.
 *
 * The example lines below are read by the real paste reader in
 * photo-prompt.test.ts. If the reader changes, that test says so.
 */

export type PhotoPromptKind = "sticks" | "sheets";

interface Example {
  line: string;
  /** What the app must read from the line: qty, sizes in inches, label. */
  qty: number;
  sizesIn: number[];
  label: string;
}

const MM = 25.4;

function examples(kind: PhotoPromptKind, metric: boolean): Example[] {
  if (kind === "sticks") {
    return metric
      ? [
          { line: "2 @ 2070mm DR1 leg", qty: 2, sizesIn: [2070 / MM], label: "DR1 leg" },
          { line: "1 @ 820mm DR1 head", qty: 1, sizesIn: [820 / MM], label: "DR1 head" },
          { line: "3 @ 2440mm base ?", qty: 3, sizesIn: [2440 / MM], label: "base" },
        ]
      : [
          { line: '2 @ 81 1/2" DR1 leg', qty: 2, sizesIn: [81.5], label: "DR1 leg" },
          { line: '1 @ 32 1/4" DR1 head', qty: 1, sizesIn: [32.25], label: "DR1 head" },
          { line: "3 @ 6'-9 1/2\" base ?", qty: 3, sizesIn: [81.5], label: "base" },
        ];
  }
  return metric
    ? [
        { line: "2 @ 630mm x 2070mm cab side", qty: 2, sizesIn: [630 / MM, 2070 / MM], label: "cab side" },
        { line: "4 @ 285mm x 900mm shelf", qty: 4, sizesIn: [285 / MM, 900 / MM], label: "shelf" },
        { line: "1 @ 350mm x 760mm grain-across panel ?", qty: 1, sizesIn: [350 / MM, 760 / MM], label: "panel" },
      ]
    : [
        { line: '2 @ 24 3/4" x 81 1/2" cab side', qty: 2, sizesIn: [24.75, 81.5], label: "cab side" },
        { line: '4 @ 11 1/4" x 35 1/2" shelf', qty: 4, sizesIn: [11.25, 35.5], label: "shelf" },
        { line: '1 @ 14" x 30" grain-across panel ?', qty: 1, sizesIn: [14, 30], label: "panel" },
      ];
}

/** The example lines in a prompt, with what the app must read from each. For the test. */
export function photoPromptExamples(kind: PhotoPromptKind, unit: UnitDisplay): Example[] {
  return examples(kind, unit === "mm");
}

/** The prompt a user gives their AI app with a photo of a cut list. */
export function photoPrompt(kind: PhotoPromptKind, unit: UnitDisplay): string {
  const metric = unit === "mm";
  const sticks = kind === "sticks";
  const bare = metric
    ? "If the list shows no unit, treat the number as millimetres and add mm."
    : 'If the list shows no unit, treat the number as inches and add the " mark.';
  const sizeWord = sticks ? "LENGTH" : "WIDTH and LENGTH";

  const rules: string[] = [
    `One part per line, in exactly this form:\n   ${sticks ? "QTY @ LENGTH LABEL" : "QTY @ WIDTH x LENGTH LABEL"}`,
    "QTY is how many of that part. If the list gives none, use 1.",
    `${sizeWord}: copy each size the way the list writes it and keep its unit mark: 81 1/2" for inches, 6'-9 1/2" for feet and inches, 2070mm for millimetres. ${bare} Do not convert, round or add up anything.`,
  ];
  if (!sticks) {
    rules.push(
      "Which size goes first: if the list names its columns (Width and Length, W and L, or Height), put the width first and the length or height second. If it does not, put the shorter size first and the longer size second.",
      "Leave thickness and material out of the sizes. If the list gives them, put them at the end of the label.",
      "Grain: only if the list says so. If it says the grain runs across a part (the short way), add the word grain-across right after the sizes. If it says the grain does not matter, add the word either. Otherwise add nothing.",
    );
  }
  rules.push(
    "LABEL is the part's name as the list writes it. If the list groups parts by room or opening, put that first. If a part has no name, leave the label off.",
    "If you are not sure of a number, write your best reading and put a ? at the end of that line.",
    "Keep every part on the list, in the same order. Do not merge lines and do not leave any out.",
    "Answer with one code block that holds only those lines. No heading, no numbering, no bullets, and no notes before or after.",
  );

  const what = sticks
    ? "a cut list of trim or lumber parts"
    : "a cut list of sheet parts (plywood, MDF or melamine)";

  return [
    `This photo shows ${what}. Type it out so I can paste it into my cut-list app.`,
    "",
    "Rules:",
    ...rules.map((r, i) => `${i + 1}. ${r}`),
    "",
    "Example of the form (these are not my parts):",
    ...examples(kind, metric).map((e) => e.line),
  ].join("\n");
}
