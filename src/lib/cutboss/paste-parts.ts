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

/** One line of a pasted list, as the app read it. Shown to the user before anything is added. */
export interface PasteLine<T> {
  /** 1-based line number in the pasted text. */
  line: number;
  /** The line as pasted, trimmed. */
  raw: string;
  /** The part read from it, or null when it could not be read. */
  part: T | null;
  /** Why it could not be read. */
  error?: string;
  /** The line carried a "?": whoever wrote it out was not sure of a number. */
  unsure: boolean;
}

/** 2 @ 81 1/2, 2x 81 1/2, 2 × 81 1/2 */
const QTY_AT = /^\s*(\d+)\s*[@x×]\s*(.+)$/i;
/** (2) 81 1/2 */
const QTY_PAREN = /^\(\s*(\d+)\s*\)\s*[@x×]?\s*(.+)$/i;
/** 2 pcs 81 1/2, 2 ea @ 81 1/2 */
const QTY_WORD = /^(\d+)\s*(?:pcs?|pieces?|ea|each)\b\.?\s*[@x×:]?\s*(.+)$/i;
/** 2 legs @ 81 1/2 — the name sits between the count and the size. */
const QTY_NAMED = /^(\d+)\s+([A-Za-z][^@\d]*?)\s*@\s*(.+)$/;

/**
 * Take off what an AI chat app (or a note app) wraps around a list: code-block
 * marks, bullets, list numbers, bold marks. Returns "" for a line that is only
 * wrapping. The list itself is not changed.
 */
export function unwrapPastedLine(line: string): string {
  let s = line.trim();
  if (/^(```|~~~)/.test(s)) return "";
  s = s.replace(/^[-*•·–]\s+/, "");
  s = s.replace(/^\d{1,3}[.)]\s+(?=\S)/, "");
  s = s.replace(/\*\*|`/g, "");
  return s.trim();
}

/** Lines worth reading: not blank, not a # comment or heading, and with a number in them. */
function listLines(text: string): { line: number; raw: string; body: string; unsure: boolean }[] {
  const out: { line: number; raw: string; body: string; unsure: boolean }[] = [];
  const lines = text.split(/\r?\n/);
  for (let i = 0; i < lines.length; i += 1) {
    const raw = unwrapPastedLine(lines[i]!);
    if (!raw || raw.startsWith("#")) continue;
    // No number, no part: a heading, or the sentence an AI puts before its answer.
    if (!/[0-9¼½¾⅛⅜⅝⅞]/.test(raw)) continue;
    const unsure = /[?？]/.test(raw);
    const body = raw.replace(/\s*[?？]+/g, " ").replace(/\s+/g, " ").trim();
    out.push({ line: i + 1, raw, body, unsure });
  }
  return out;
}

/** Pull the count off the front of a line. No count means one. */
function splitQty(raw: string, unit: UnitDisplay): { qty: number; rest: string } {
  const marked = QTY_AT.exec(raw) ?? QTY_PAREN.exec(raw) ?? QTY_WORD.exec(raw);
  if (marked) {
    return { qty: Math.max(1, Math.round(Number(marked[1]))), rest: marked[2]!.trim() };
  }
  const named = QTY_NAMED.exec(raw);
  if (named) {
    return {
      qty: Math.max(1, Math.round(Number(named[1]))),
      rest: `${named[3]!.trim()} ${named[2]!.trim()}`,
    };
  }
  return splitQtyPrefix(raw, unit) ?? { qty: 1, rest: raw };
}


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

function readStickLine(body: string, unit: UnitDisplay): PastedStickPart | string {
  const { qty, rest } = splitQty(body, unit);
  const got = consumeLength(rest, unit);
  if (!got || got.inches <= 0) return "could not read a length.";
  const label = got.rest.trim() || "Part";
  const group = inferGroup(label);
  return {
    qty,
    lengthTicks: ticksFromInches(got.inches),
    label,
    group,
    pairKey: pairKeyFrom(label, group, qty),
  };
}

function readSheetLine(body: string, unit: UnitDisplay): PastedSheetPart | string {
  const { qty, rest } = splitQty(body, unit);
  const width = consumeLength(rest, unit);
  if (!width || width.inches <= 0) return "could not read a width.";
  const afterX = width.rest.replace(/^[x×]\s*/i, "");
  if (afterX === width.rest.trimStart()) return "need width × length.";
  const length = consumeLength(afterX, unit);
  if (!length || length.inches <= 0) return "could not read a length.";
  const g = parseGrain(length.rest);
  const label = g.rest.trim() || "Part";
  const group = inferGroup(label);
  return {
    qty,
    widthTicks: ticksFromInches(width.inches),
    lengthTicks: ticksFromInches(length.inches),
    label,
    group,
    pairKey: pairKeyFrom(label, group, qty),
    grain: g.grain,
  };
}

function readLines<T>(
  text: string,
  unit: UnitDisplay,
  readLine: (body: string, unit: UnitDisplay) => T | string,
): PasteLine<T>[] {
  return listLines(text).map(({ line, raw, body, unsure }) => {
    const got = readLine(body, unit);
    return typeof got === "string"
      ? { line, raw, part: null, error: got, unsure }
      : { line, raw, part: got, unsure };
  });
}

function toResult<T>(lines: PasteLine<T>[]): PasteResult<T> {
  return {
    parts: lines.flatMap((l) => (l.part ? [l.part] : [])),
    errors: lines.flatMap((l) => (l.part ? [] : [`Line ${l.line}: ${l.error}`])),
  };
}

/** A pasted Sticks list, line by line, for the review step. */
export function readPastedStickLines(
  text: string,
  unit: UnitDisplay = "in-frac",
): PasteLine<PastedStickPart>[] {
  return readLines(text, unit, readStickLine);
}

/** A pasted Sheets list, line by line, for the review step. */
export function readPastedSheetLines(
  text: string,
  unit: UnitDisplay = "in-frac",
): PasteLine<PastedSheetPart>[] {
  return readLines(text, unit, readSheetLine);
}

export function parsePastedStickLines(
  text: string,
  unit: UnitDisplay = "in-frac",
): PasteResult<PastedStickPart> {
  return toResult(readPastedStickLines(text, unit));
}

export function parsePastedSheetLines(
  text: string,
  unit: UnitDisplay = "in-frac",
): PasteResult<PastedSheetPart> {
  return toResult(readPastedSheetLines(text, unit));
}
