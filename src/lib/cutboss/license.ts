import type { Settings } from "./types.ts";

/** First sequence per job type is free up to this many parts. */
export const FREE_SEQUENCE_CAP = 10;

export type SequenceKind = "sticks" | "sheets";

export function sequenceGate(
  kind: SequenceKind,
  partQty: number,
  settings: Settings,
): { allow: true } | { allow: false; message: string } {
  if (settings.pro) return { allow: true };
  if (partQty > FREE_SEQUENCE_CAP) {
    return {
      allow: false,
      message: `This list has ${partQty} parts. Free Sequence covers up to ${FREE_SEQUENCE_CAP} — unlock to run this one.`,
    };
  }
  const used = kind === "sticks" ? settings.sticksFreeUsed : settings.sheetsFreeUsed;
  if (used) {
    const label = kind === "sticks" ? "Sticks" : "Sheets";
    return {
      allow: false,
      message: `You already used the free ${label} Sequence on this device. Unlock for unlimited Sequence, vault leftovers and PDF.`,
    };
  }
  return { allow: true };
}

export function markFreeUsedPatch(kind: SequenceKind): Partial<Settings> {
  return kind === "sticks" ? { sticksFreeUsed: true } : { sheetsFreeUsed: true };
}
