import type { Job, SheetSequenceResult, StickSequenceResult } from "./types.ts";

export interface CutProgress {
  done: number;
  total: number;
}

export function stickCutProgress(result: StickSequenceResult | null | undefined): CutProgress {
  if (!result) return { done: 0, total: 0 };
  const cuts = result.sticks.flatMap((s) => s.cuts);
  return { done: cuts.filter((c) => c.done).length, total: cuts.length };
}

export function sheetCutProgress(result: SheetSequenceResult | null | undefined): CutProgress {
  if (!result) return { done: 0, total: 0 };
  const strips = result.sheets.flatMap((s) => s.strips);
  const xs = strips.flatMap((st) => st.cuts);
  return {
    done: strips.filter((st) => st.ripDone).length + xs.filter((c) => c.done).length,
    total: strips.length + xs.length,
  };
}

export function addProgress(a: CutProgress, b: CutProgress): CutProgress {
  return { done: a.done + b.done, total: a.total + b.total };
}

export function jobCutProgress(job: Job): CutProgress {
  let acc: CutProgress = { done: 0, total: 0 };
  for (const m of job.stickMaterials) acc = addProgress(acc, stickCutProgress(m.lastSequence));
  for (const m of job.sheetMaterials) acc = addProgress(acc, sheetCutProgress(m.lastSequence));
  return acc;
}

export function formatCutProgress(p: CutProgress): string {
  if (p.total <= 0) return "";
  return `${p.done} / ${p.total} cuts`;
}
