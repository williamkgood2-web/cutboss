import { formatRect, formatSheetChip, formatStickStockLabel, formatTicks, type LengthFmt } from "./format.ts";
import { sheetTruckList, stickTruckList, stockOriginLabel } from "./truck.ts";
import type { Job, SheetMaterial, SheetSequenceResult, StickMaterial, StickSequenceResult } from "./types.ts";

/** "  on truck" / "  buy" after a stick or sheet heading, or nothing. */
function originSuffix(item: { source: "stock" | "offcut"; fromTruck?: boolean }): string {
  const label = stockOriginLabel(item);
  return label ? `  ${label}` : "";
}

function leftoverFlag(keep: boolean): string {
  return keep ? "KEEP" : "SCRAP";
}

const DEFAULT_FMT: LengthFmt = { precision: 16, unit: "in-frac" };

function dim(ticks: number, fmt: LengthFmt): string {
  return formatTicks(ticks, fmt);
}

export function stickProcedureText(
  material: StickMaterial,
  result: StickSequenceResult,
  fmt: LengthFmt = DEFAULT_FMT,
): string {
  const lines: string[] = [];
  lines.push(material.name);
  const stickTruck = stickTruckList(result.sticks);
  if (stickTruck.length) {
    const have = stickTruck.map((b) => `${b.qty} × ${formatStickStockLabel(b.lengthTicks)}`).join(", ");
    lines.push(`From truck ${have}`);
  }
  if (result.buy.length) {
    const buy = result.buy.map((b) => `${b.qty} × ${formatStickStockLabel(b.lengthTicks)}`).join(", ");
    lines.push(`Buy ${buy}`);
  }
  lines.push(`Yield ${result.yieldPct}%`);
  for (const stick of result.sticks) {
    lines.push("");
    lines.push(`STICK ${stick.index}  ${stick.stockLabel}${originSuffix(stick)}`);
    stick.cuts.forEach((cut, i) => {
      const mark = cut.done ? "x" : " ";
      lines.push(`  ${i + 1}  [${mark}]  ${cut.label}  ${dim(cut.lengthTicks, fmt)}`);
    });
    if (stick.leftoverTicks > 0) {
      lines.push(
        `  leftover  ${dim(stick.leftoverTicks, fmt)}  ${leftoverFlag(stick.leftoverKeep)}`,
      );
    }
  }
  for (const u of result.unplaced) {
    lines.push("");
    lines.push(u.message);
  }
  return lines.join("\n").trim();
}

export function sheetProcedureText(
  material: SheetMaterial,
  result: SheetSequenceResult,
  fmt: LengthFmt = DEFAULT_FMT,
): string {
  const lines: string[] = [];
  lines.push(`${material.thicknessLabel} ${material.name.replace(material.thicknessLabel, "").trim()}`.trim());
  const sheetTruck = sheetTruckList(result.sheets);
  if (sheetTruck.length) {
    const have = sheetTruck
      .map((b) => `${b.qty} × ${formatSheetChip(b.widthTicks, b.lengthTicks)}`)
      .join(", ");
    lines.push(`From truck ${have}`);
  }
  if (result.buy.length) {
    const buy = result.buy
      .map((b) => `${b.qty} × ${formatSheetChip(b.widthTicks, b.lengthTicks)}`)
      .join(", ");
    lines.push(`Buy ${buy}`);
  }
  lines.push(`Yield ${result.yieldPct}%`);
  if (result.mode === "by-rip-width") {
    const widths: number[] = [];
    for (const sh of result.sheets) {
      for (const st of sh.strips) {
        if (!widths.includes(st.widthTicks)) widths.push(st.widthTicks);
      }
    }
    for (const w of widths) {
      lines.push("");
      lines.push(`ALL ${dim(w, fmt)} RIPS`);
      for (const sh of result.sheets) {
        for (const st of sh.strips.filter((s) => s.widthTicks === w)) {
          const mark = st.ripDone ? "x" : " ";
          lines.push(
            `  [${mark}]  Sheet ${sh.index} · RIP ${st.index}${st.offFactoryEdge ? "  off factory long edge" : ""}`,
          );
        }
      }
      lines.push("CROSSCUT those strips");
      for (const sh of result.sheets) {
        for (const st of sh.strips.filter((s) => s.widthTicks === w)) {
          st.cuts.forEach((cut, i) => {
            const mark = cut.done ? "x" : " ";
            lines.push(
              `  [${mark}]  Sheet ${sh.index} · X${i + 1}  ${cut.label}  ${dim(cut.alongTicks, fmt)}`,
            );
          });
        }
      }
    }
  } else {
    const crosscutFirst = result.mode === "crosscut-first";
    for (const sheet of result.sheets) {
      lines.push("");
      lines.push(`SHEET ${sheet.index} — ${material.thicknessLabel} ${material.name.replace(material.thicknessLabel, "").trim()}  ${sheet.stockLabel}${originSuffix(sheet)}`);
      if (crosscutFirst) {
        lines.push("  Crosscut blanks first, then rip");
      }
      if (sheet.ripNote) lines.push(`  ${sheet.ripNote}`);
      for (const st of sheet.strips) {
        const ripLine = () => {
          const ripMark = st.ripDone ? "x" : " ";
          lines.push(
            `  RIP ${st.index}  [${ripMark}]  ${dim(st.widthTicks, fmt)}${st.offFactoryEdge ? "  off factory long edge" : ""}`,
          );
        };
        const cutLines = () => {
          st.cuts.forEach((cut, i) => {
            const mark = cut.done ? "x" : " ";
            const indent = crosscutFirst ? "  " : "    ";
            lines.push(`${indent}X${i + 1}  [${mark}]  ${cut.label}  ${dim(cut.alongTicks, fmt)}`);
          });
        };
        if (crosscutFirst) {
          cutLines();
          ripLine();
        } else {
          ripLine();
          cutLines();
        }
        if (st.leftover) {
          lines.push(
            `    leftover strip  ${formatRect(st.leftover.widthTicks, st.leftover.lengthTicks, fmt)}  ${leftoverFlag(st.leftover.keep)}`,
          );
        }
      }
      if (sheet.leftoverBand) {
        lines.push(
          `  leftover band  ${formatRect(sheet.leftoverBand.widthTicks, sheet.leftoverBand.lengthTicks, fmt)}  ${leftoverFlag(sheet.leftoverBand.keep)}`,
        );
      }
    }
  }
  for (const u of result.unplaced) {
    lines.push("");
    lines.push(u.message);
  }
  return lines.join("\n").trim();
}

export function jobShareText(job: Job, fmt: LengthFmt = DEFAULT_FMT): string {
  const blocks: string[] = [`CutBoss  ${job.name}`];
  if (job.notes.trim()) blocks.push(job.notes.trim());
  for (const m of job.stickMaterials) {
    if (!m.lastSequence) continue;
    blocks.push("");
    blocks.push(stickProcedureText(m, m.lastSequence, fmt));
  }
  for (const m of job.sheetMaterials) {
    if (!m.lastSequence) continue;
    blocks.push("");
    blocks.push(sheetProcedureText(m, m.lastSequence, fmt));
  }
  return blocks.join("\n").trim();
}

export function stickMapHtml(result: StickSequenceResult): string {
  return result.sticks
    .map((st) => {
      const cuts = st.cuts
        .map(
          (c) =>
            `<span style="flex:${Math.max(c.lengthTicks, 1)};background:${c.done ? "#7a9474" : "#1a1814"};color:#fffdf8;padding:2px 4px;overflow:hidden;white-space:nowrap;font-size:10px">${escapeHtml(c.label)}</span>`,
        )
        .join("");
      const left = st.leftoverTicks
        ? `<span style="flex:${st.leftoverTicks};background:repeating-linear-gradient(135deg,#ddd 0 4px,#fff 4px 8px)"></span>`
        : "";
      return `<p style="margin:12px 0 4px;font-weight:600">STICK ${st.index}  ${escapeHtml(st.stockLabel + originSuffix(st))}</p><div style="display:flex;height:28px;border:1px solid #ccc;overflow:hidden">${cuts}${left}</div>`;
    })
    .join("");
}

export function sheetMapHtml(result: SheetSequenceResult): string {
  return result.sheets
    .map((sh) => {
      const strips = sh.strips
        .map((st) => {
          const cuts = st.cuts
            .map(
              (c) =>
                `<span style="flex:${Math.max(c.alongTicks, 1)};background:${c.done ? "#7a9474" : "#1a1814"};color:#fffdf8;padding:2px 4px;overflow:hidden;white-space:nowrap;font-size:10px">${escapeHtml(c.label)}</span>`,
            )
            .join("");
          const left = st.leftover
            ? `<span style="flex:${st.leftover.widthTicks};background:repeating-linear-gradient(135deg,#ddd 0 4px,#fff 4px 8px)"></span>`
            : "";
          return `<div style="display:flex;flex:${st.widthTicks};min-height:18px">${cuts}${left}</div>`;
        })
        .join("");
      const band = sh.leftoverBand
        ? `<div style="flex:${Math.max(sh.leftoverBand.widthTicks, 8)};min-height:10px;background:repeating-linear-gradient(135deg,#ddd 0 4px,#fff 4px 8px)"></div>`
        : "";
      return `<p style="margin:12px 0 4px;font-weight:600">SHEET ${sh.index}  ${escapeHtml(sh.stockLabel + originSuffix(sh))}</p><div style="display:flex;flex-direction:column;height:140px;border:1px solid #ccc;overflow:hidden">${strips}${band}</div>`;
    })
    .join("");
}

export function jobPrintHtml(job: Job, fmt: LengthFmt = DEFAULT_FMT): string {
  const sections: string[] = [];
  for (const m of job.stickMaterials) {
    if (!m.lastSequence) continue;
    sections.push(
      `<h2>${escapeHtml(m.name)}</h2>${stickMapHtml(m.lastSequence)}<pre>${escapeHtml(stickProcedureText(m, m.lastSequence, fmt))}</pre>`,
    );
  }
  for (const m of job.sheetMaterials) {
    if (!m.lastSequence) continue;
    sections.push(
      `<h2>${escapeHtml(m.name)}</h2>${sheetMapHtml(m.lastSequence)}<pre>${escapeHtml(sheetProcedureText(m, m.lastSequence, fmt))}</pre>`,
    );
  }
  return `<!doctype html>
<html><head><meta charset="utf-8"><title>CutBoss · ${escapeHtml(job.name)}</title>
<style>
  body{font-family:ui-sans-serif,system-ui,sans-serif;color:#1a1814;background:#fff;margin:24px;max-width:720px}
  h1{font-size:20px;margin:0 0 8px}
  h2{font-size:16px;margin:24px 0 8px}
  pre{font-family:ui-monospace,Menlo,Consolas,monospace;font-size:12px;white-space:pre-wrap;line-height:1.45}
  @media print{body{margin:12px}}
</style></head>
<body>
<h1>CutBoss · ${escapeHtml(job.name)}</h1>
${job.notes.trim() ? `<p>${escapeHtml(job.notes.trim())}</p>` : ""}
${sections.join("\n")}
</body></html>`;
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"]/g, (ch) => {
    if (ch === "&") return "&" + "amp;";
    if (ch === "<") return "&" + "lt;";
    if (ch === ">") return "&" + "gt;";
    return "&" + "quot;";
  });
}
