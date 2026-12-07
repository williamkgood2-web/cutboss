import type { ReactNode } from "react";
import { FracGlyph } from "@/components/frac-glyph";

const VULGAR: Record<string, [number, number]> = {
  "¼": [1, 4],
  "½": [1, 2],
  "¾": [3, 4],
  "⅛": [1, 8],
  "⅜": [3, 8],
  "⅝": [5, 8],
  "⅞": [7, 8],
};

const SUPER = "⁰¹²³⁴⁵⁶⁷⁸⁹";
const SUB = "₀₁₂₃₄₅₆₇₈₉";
const SUPER_SET = new Set(SUPER);
const SUB_SET = new Set(SUB);

function fromSuper(s: string): number {
  return Number(
    [...s]
      .map((c) => {
        const i = SUPER.indexOf(c);
        return i >= 0 ? String(i) : c;
      })
      .join(""),
  );
}

function fromSub(s: string): number {
  return Number(
    [...s]
      .map((c) => {
        const i = SUB.indexOf(c);
        return i >= 0 ? String(i) : c;
      })
      .join(""),
  );
}

/**
 * Render a length/calc string with CSS FracGlyph for any fraction forms
 * (vulgar, super⁄sub, or ASCII n/d). Plain text otherwise.
 */
export function RichFracText({ text }: { text: string }): ReactNode {
  const nodes: ReactNode[] = [];
  let i = 0;
  let key = 0;
  while (i < text.length) {
    const ch = text[i]!;

    // Vulgar single glyph
    if (VULGAR[ch]) {
      const [n, d] = VULGAR[ch]!;
      nodes.push(<FracGlyph key={key++} num={n} den={d} />);
      i += 1;
      continue;
    }

    // Superscripts + U+2044 + subscripts
    if (SUPER_SET.has(ch)) {
      let j = i;
      while (j < text.length && SUPER_SET.has(text[j]!)) j += 1;
      if (text[j] === "⁄") {
        let k = j + 1;
        while (k < text.length && SUB_SET.has(text[k]!)) k += 1;
        if (k > j + 1) {
          const num = fromSuper(text.slice(i, j));
          const den = fromSub(text.slice(j + 1, k));
          if (Number.isFinite(num) && Number.isFinite(den) && den > 0) {
            nodes.push(<FracGlyph key={key++} num={num} den={den} />);
            i = k;
            continue;
          }
        }
      }
    }

    // ASCII n/d (not decimals like 1.5/2 — require no dot immediately before)
    if (ch >= "0" && ch <= "9") {
      const m = text.slice(i).match(/^(\d+)\s*[\/⁄]\s*(\d+)/);
      if (m) {
        const prev = i > 0 ? text[i - 1]! : "";
        // skip if looks like decimal continuation (e.g. .5/16 rare) — allow after - ' " space start
        if (prev !== "." ) {
          const num = Number(m[1]);
          const den = Number(m[2]);
          if (den > 0) {
            nodes.push(<FracGlyph key={key++} num={num} den={den} />);
            i += m[0].length;
            continue;
          }
        }
      }
    }

    // Accumulate plain run
    let j = i + 1;
    while (j < text.length) {
      const c = text[j]!;
      if (VULGAR[c] || SUPER_SET.has(c)) break;
      if (c >= "0" && c <= "9") {
        const rest = text.slice(j);
        if (/^\d+\s*[\/⁄]\s*\d+/.test(rest)) break;
      }
      j += 1;
    }
    let plain = text.slice(i, j);
    // Drop trailing hyphen/space before a following fraction (stacked or ascii)
    const next = j < text.length ? text[j]! : "";
    if (next && (VULGAR[next] || SUPER_SET.has(next) || (next >= "0" && next <= "9"))) {
      plain = plain.replace(/[-\s\u00a0]+$/u, "");
    }
    if (plain.length) nodes.push(<span key={key++}>{plain}</span>);
    i = j;
  }
  return (
    <span className="cb-readout-line inline-flex max-w-full items-center justify-end gap-0">
      {nodes}
    </span>
  );
}

