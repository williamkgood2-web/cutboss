import type { Settings } from "./types.ts";

/** First sequence per job type is free up to this many parts. */
export const FREE_SEQUENCE_CAP = 10;

export type SequenceKind = "sticks" | "sheets";

const GATE_NOTICE_KEY = "cutboss.gate";

export type GateNotice = {
  message: string;
  kind: SequenceKind;
  at: number;
};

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
      message: `You already used the free ${label} Sequence on this device. Unlock for unlimited Sequence + vault + PDF.`,
    };
  }
  return { allow: true };
}

export function markFreeUsedPatch(kind: SequenceKind): Partial<Settings> {
  return kind === "sticks" ? { sticksFreeUsed: true } : { sheetsFreeUsed: true };
}

/** Stash why Sequence sent the user to Jobs → Unlock (session only). */
export function writeGateNotice(kind: SequenceKind, message: string): void {
  try {
    const payload: GateNotice = { kind, message, at: Date.now() };
    sessionStorage.setItem(GATE_NOTICE_KEY, JSON.stringify(payload));
  } catch {
    /* private mode / unavailable */
  }
}

export function readGateNotice(): GateNotice | null {
  try {
    const raw = sessionStorage.getItem(GATE_NOTICE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as GateNotice;
    if (!parsed || typeof parsed.message !== "string") return null;
    return parsed;
  } catch {
    return null;
  }
}

export function clearGateNotice(): void {
  try {
    sessionStorage.removeItem(GATE_NOTICE_KEY);
  } catch {
    /* ignore */
  }
}
