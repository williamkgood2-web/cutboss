import { consumeLength, inferGroup } from "./parse-length.ts";
import type { GrainDir, UnitDisplay } from "./types.ts";
import { ticksFromInches } from "./units.ts";

export interface PastedStickPart {
  qty: number;
  lengthTicks: number;
  label: string;
  group: string;
  pairKey: string;
}

export interface PastedSheetPart {
  qty: number;
  widthTicks: number;
  lengthTicks: number;
  label: string;
  group: string;
  pairKey: string;
  grain: GrainDir;
}

export interface PasteResult<T> {
  parts: T[];
  errors: string[];
}

const QTY_AT = /^\s*(\d+)\s*[@x×]\s*(.+)$/i;


/** Leading "2 81 1/2 leg" (no @) — qty + length when the whole-line parse only ate the qty. */
function splitQtyPrefix(
  raw: string,
  unit: UnitDisplay,
): { qty: number; rest: string } | null {
  const spaced = /^(\d+)\s+(.+)$/.exec(raw);
  if (!spaced) return null;
  const qty = Math.max(1, Math.round(Number(spaced[1])));
  const rest = spaced[2]!.trim();
  const after = consumeLength(rest, unit);
  if (!after || after.inches <= 0) return null;
  const whole = consumeLength(raw, unit);
  const onlyAteLeading = whole != null && whole.rest.trimStart() === rest;
  if (onlyAteLeading || (whole != null && after.inches > whole.inches)) {
    return { qty, rest };
  }
  return null;
}


const GRAIN_TOKEN =
  /^(grain-long|grain-across|with-sheet|with-grain|with|across|either|any|dont-care|don't-care|dontcare)\b/i;

function pairKeyFrom(label: string, group: string, qty: number): string {
  if (qty < 2) return "";
  const tokens = label.trim().split(/\s+/);
  const last = tokens[tokens.length - 1] ?? "";
  const kind = last && last.toUpperCase() !== group.toUpperCase() ? last.toLowerCase() : "pair";
  return `${group || "pair"}-${kind}`;
}

function parseGrain(rest: string): { grain: GrainDir; rest: string } {
  const m = GRAIN_TOKEN.exec(rest.trimStart());
  if (!m) return { grain: "with-sheet", rest: rest.trimStart() };
  const token = m[1]!.toLowerCase().replace("'", "");
  let grain: GrainDir = "with-sheet";
  if (token === "grain-across" || token === "across") grain = "across";
  else if (
    token === "either" ||
    token === "any" ||
    token === "dont-care" ||
    token === "dontcare"
  ) {
    grain = "dont-care";
  }
  return { grain, rest: rest.trimStart().slice(m[0].length).trimStart() };
}

export function parsePastedStickLines(
  text: string,
  unit: UnitDisplay = "in-frac",
): PasteResult<PastedStickPart> {
  const parts: PastedStickPart[] = [];
  const errors: string[] = [];
  const lines = text.split(/\r?\n/);
  for (let i = 0; i < lines.length; i += 1) {
    const raw = lines[i]!.trim();
    if (!raw || raw.startsWith("#")) continue;
    const numbered = QTY_AT.exec(raw);
    let qty = 1;
    let rest = raw;
    if (numbered) {
      qty = Math.max(1, Math.round(Number(numbered[1])));
      rest = numbered[2]!.trim();
    } else {
      const split = splitQtyPrefix(raw, unit);
      if (split) {
        qty = split.qty;
        rest = split.rest;
      }
    }
    const got = consumeLength(rest, unit);
    if (!got || got.inches <= 0) {
      errors.push(`Line ${i + 1}: could not read a length.`);
      continue;
    }
    const label = got.rest.trim() || "Part";
    const group = inferGroup(label);
    parts.push({
      qty,
      lengthTicks: ticksFromInches(got.inches),
      label,
      group,
      pairKey: pairKeyFrom(label, group, qty),
    });
  }
  return { parts, errors };
}

export function parsePastedSheetLines(
  text: string,
  unit: UnitDisplay = "in-frac",
): PasteResult<PastedSheetPart> {
  const parts: PastedSheetPart[] = [];
  const errors: string[] = [];
  const lines = text.split(/\r?\n/);
  for (let i = 0; i < lines.length; i += 1) {
    const raw = lines[i]!.trim();
    if (!raw || raw.startsWith("#")) continue;
    const numbered = QTY_AT.exec(raw);
    let qty = 1;
    let rest = raw;
    if (numbered) {
      qty = Math.max(1, Math.round(Number(numbered[1])));
      rest = numbered[2]!.trim();
    } else {
      const split = splitQtyPrefix(raw, unit);
      if (split) {
        qty = split.qty;
        rest = split.rest;
      }
    }
    const width = consumeLength(rest, unit);
    if (!width || width.inches <= 0) {
      errors.push(`Line ${i + 1}: could not read a width.`);
      continue;
    }
    const afterX = width.rest.replace(/^[x×]\s*/i, "");
    if (afterX === width.rest.trimStart()) {
      errors.push(`Line ${i + 1}: need width × length.`);
      continue;
    }
    const length = consumeLength(afterX, unit);
    if (!length || length.inches <= 0) {
      errors.push(`Line ${i + 1}: could not read a length.`);
      continue;
    }
    const g = parseGrain(length.rest);
    const label = g.rest.trim() || "Part";
    const group = inferGroup(label);
    parts.push({
      qty,
      widthTicks: ticksFromInches(width.inches),
      lengthTicks: ticksFromInches(length.inches),
      label,
      group,
      pairKey: pairKeyFrom(label, group, qty),
      grain: g.grain,
    });
  }
  return { parts, errors };
}
