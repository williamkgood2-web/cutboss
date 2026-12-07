/**
 * Local optimizer proofs for grain / stock / procedure (no live Sequence needed).
 * Writes JSON + simple HTML under cutboss-qa/sequencer-play-2026-09-12/
 */
import { writeFileSync, mkdirSync } from "node:fs";
import { DEFAULT_SETTINGS, makeDefaultJob, makeSheetMaterial } from "../src/lib/cutboss/defaults.ts";
import { SHEET_GRAIN_ALONG_SHORT, GRAIN_SHORT } from "../src/lib/cutboss/labels.ts";
import { newId } from "../src/lib/cutboss/ids.ts";
import { ticksFromInches } from "../src/lib/cutboss/units.ts";
import { sequenceSheets, __sheetInternals } from "../src/lib/optimize/sheets.ts";
import type { GrainDir, SheetGrainAlong, SheetPart, Settings } from "../src/lib/cutboss/types.ts";

const OUT = "/workspace/cutboss-qa/sequencer-play-2026-09-12";
mkdirSync(OUT, { recursive: true });

function part(
  label: string,
  wIn: number,
  lIn: number,
  qty: number,
  grain: GrainDir,
): SheetPart {
  return {
    id: newId("shtpt"),
    label,
    widthTicks: ticksFromInches(wIn),
    lengthTicks: ticksFromInches(lIn),
    qty,
    group: "QA",
    pairKey: "",
    grain,
    done: false,
  };
}

function run(
  name: string,
  parts: SheetPart[],
  opts: {
    grainAlong?: SheetGrainAlong;
    stock?: { w: number; l: number; qty: number }[];
    mode?: Settings["sheetsSequence"];
  },
) {
  const sheet = makeSheetMaterial({
    name: "QA ply",
    grainAlong: opts.grainAlong ?? "length",
    grainDefault: "with-sheet",
    stockSheets: (opts.stock ?? [{ w: 48, l: 96, qty: 4 }]).map((s) => ({
      widthTicks: ticksFromInches(s.w),
      lengthTicks: ticksFromInches(s.l),
      qty: s.qty,
    })),
    parts,
  });
  const job = {
    ...makeDefaultJob(),
    id: "job-qa-play",
    name: name,
    sheetMaterials: [sheet],
    activeSheetMaterialId: sheet.id,
  };
  const settings: Settings = {
    ...DEFAULT_SETTINGS,
    sheetsSequence: opts.mode ?? "by-rip-width",
    pro: true,
  };
  const result = sequenceSheets(job, settings, { vault: [] });
  return {
    name,
    grainAlong: sheet.grainAlong,
    grainAlongLabel: SHEET_GRAIN_ALONG_SHORT[sheet.grainAlong],
    mode: settings.sheetsSequence,
    stock: sheet.stockSheets.map((s) => ({
      wIn: s.widthTicks / 16,
      lIn: s.lengthTicks / 16,
      qty: s.qty,
    })),
    ok: result.ok,
    reason: result.reason ?? null,
    yieldPct: result.yieldPct,
    sheetCount: result.sheets.length,
    buy: result.buy.map((b) => ({
      qty: b.qty,
      wIn: b.widthTicks / 16,
      lIn: b.lengthTicks / 16,
    })),
    unplaced: result.unplaced.map((u) => u.message),
    ripNotes: result.sheets.map((sh) => sh.ripNote ?? null),
    layout: result.sheets.map((sh) => ({
      index: sh.index,
      stockLabel: sh.stockLabel,
      wIn: sh.widthTicks / 16,
      lIn: sh.lengthTicks / 16,
      strips: sh.strips.map((st) => ({
        ripIn: st.widthTicks / 16,
        cuts: st.cuts.map((c) => ({
          label: c.label,
          alongIn: c.alongTicks / 16,
          grain: c.grain,
        })),
      })),
    })),
  };
}

const lockedParts = [
  part("L gable", 23.75, 34.5, 2, "with-sheet"),
  part("R gable", 23.75, 34.5, 2, "with-sheet"),
  part("Door", 14.875, 30.5, 4, "with-sheet"),
  part("Shelf", 11.25, 22.5, 4, "dont-care"),
];

const cases = [
  run("1a grainAlong=length (Vertical)", lockedParts, {
    grainAlong: "length",
    stock: [{ w: 48, l: 96, qty: 4 }],
    mode: "by-rip-width",
  }),
  run("1b grainAlong=width (Horizontal)", lockedParts, {
    grainAlong: "width",
    stock: [{ w: 48, l: 96, qty: 4 }],
    mode: "by-rip-width",
  }),
  run("2a stock 48×96", lockedParts, {
    grainAlong: "length",
    stock: [{ w: 48, l: 96, qty: 4 }],
  }),
  run("2b stock 60×60", lockedParts, {
    grainAlong: "length",
    stock: [{ w: 60, l: 60, qty: 4 }],
  }),
  run("2c stock 48×120", lockedParts, {
    grainAlong: "length",
    stock: [{ w: 48, l: 120, qty: 4 }],
  }),
  run(
    "3a part grain with-sheet (Vertical)",
    [part("panel", 24, 48, 2, "with-sheet")],
    { grainAlong: "length", stock: [{ w: 48, l: 96, qty: 2 }] },
  ),
  run(
    "3b part grain across (Horizontal)",
    [part("panel", 24, 48, 2, "across")],
    { grainAlong: "length", stock: [{ w: 48, l: 96, qty: 2 }] },
  ),
  run(
    "3c part grain dont-care (Either)",
    [part("panel", 24, 48, 2, "dont-care")],
    { grainAlong: "length", stock: [{ w: 48, l: 96, qty: 2 }] },
  ),
  run("4a by-rip-width", lockedParts, {
    mode: "by-rip-width",
    stock: [{ w: 48, l: 96, qty: 4 }],
  }),
  run("4b crosscut-first", lockedParts, {
    mode: "crosscut-first",
    stock: [{ w: 48, l: 96, qty: 4 }],
  }),
];

const orientProbe = (() => {
  const piece = {
    id: "1",
    partId: "1",
    label: "p",
    group: "",
    pairKey: "",
    grain: "with-sheet" as const,
    rawW: ticksFromInches(12),
    rawL: ticksFromInches(30),
  };
  return {
    willMapping: {
      length: SHEET_GRAIN_ALONG_SHORT.length,
      width: SHEET_GRAIN_ALONG_SHORT.width,
      withSheet: GRAIN_SHORT["with-sheet"],
      across: GRAIN_SHORT.across,
    },
    orientsLength: __sheetInternals.orients(piece, "length", "length"),
    orientsWidth: __sheetInternals.orients(piece, "length", "width"),
  };
})();

const summary = {
  generatedAt: new Date().toISOString(),
  note: "Local optimizer proofs. Live Sequence on cutboss.grok.me may be free-tier blocked.",
  orientProbe,
  diffs: {
    grainAlongChangesNest:
      JSON.stringify(cases[0]!.layout) !== JSON.stringify(cases[1]!.layout),
    stock48vs60ChangesNest:
      JSON.stringify(cases[2]!.layout) !== JSON.stringify(cases[3]!.layout),
    partGrainWithVsAcross:
      JSON.stringify(cases[5]!.layout) !== JSON.stringify(cases[6]!.layout),
    procedureModeRipNoteDiffers:
      (cases[8]!.ripNotes.join("|") || "") !== (cases[9]!.ripNotes.join("|") || "") ||
      cases[8]!.mode !== cases[9]!.mode,
  },
  cases,
};

writeFileSync(`${OUT}/play-results.json`, JSON.stringify(summary, null, 2));

const html = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"/><title>CutBoss sequencer play 2026-09-12</title>
<style>
body{font-family:ui-sans-serif,system-ui,sans-serif;margin:1.5rem;background:#111;color:#eee}
h1,h2{color:#f5f5f5} pre{background:#1c1c1c;padding:1rem;overflow:auto;border-radius:8px;font-size:12px}
.ok{color:#6d6}.bad{color:#f66} .card{border:1px solid #333;border-radius:8px;padding:1rem;margin:1rem 0}
</style></head><body>
<h1>Sequencer grain / nest play — 2026-09-12</h1>
<p>Local optimizer proofs (no redeploy). Will grain: Vertical↔length(96″), Horizontal↔width(48″).</p>
<ul>
<li>grainAlong length vs width nest differs: <b class="${summary.diffs.grainAlongChangesNest ? "ok" : "bad"}">${summary.diffs.grainAlongChangesNest}</b></li>
<li>48×96 vs 60×60 nest differs: <b class="${summary.diffs.stock48vs60ChangesNest ? "ok" : "bad"}">${summary.diffs.stock48vs60ChangesNest}</b></li>
<li>part with-sheet vs across differs: <b class="${summary.diffs.partGrainWithVsAcross ? "ok" : "bad"}">${summary.diffs.partGrainWithVsAcross}</b></li>
<li>by-rip-width vs crosscut-first differs: <b class="${summary.diffs.procedureModeRipNoteDiffers ? "ok" : "bad"}">${summary.diffs.procedureModeRipNoteDiffers}</b></li>
</ul>
${cases
  .map(
    (c) => `<div class="card"><h2>${c.name}</h2>
<pre>${JSON.stringify(
      {
        grainAlong: c.grainAlong,
        label: c.grainAlongLabel,
        mode: c.mode,
        stock: c.stock,
        sheetCount: c.sheetCount,
        yieldPct: c.yieldPct,
        buy: c.buy,
        ripNotes: c.ripNotes,
        layout: c.layout,
        unplaced: c.unplaced,
      },
      null,
      2,
    )}</pre></div>`,
  )
  .join("\n")}
</body></html>`;
writeFileSync(`${OUT}/play-report.html`, html);
console.log(JSON.stringify({ out: OUT, diffs: summary.diffs }, null, 2));
