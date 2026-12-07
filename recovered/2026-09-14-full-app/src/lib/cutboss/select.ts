import type { Job, Offcut, SheetMaterial, StickMaterial } from "./types.ts";

export function activeStickMaterial(job: Job): StickMaterial {
  return (
    job.stickMaterials.find((m) => m.id === job.activeStickMaterialId) ??
    job.stickMaterials[0]!
  );
}

export function activeSheetMaterial(job: Job): SheetMaterial {
  return (
    job.sheetMaterials.find((m) => m.id === job.activeSheetMaterialId) ??
    job.sheetMaterials[0]!
  );
}

export function stockStickCount(material: StickMaterial): number {
  return material.stockLengths.reduce((n, s) => n + s.qty, 0);
}

export function stockSheetCount(material: SheetMaterial): number {
  return material.stockSheets.reduce((n, s) => n + s.qty, 0);
}

export function partCount(material: { parts: { qty: number }[] }): number {
  return material.parts.reduce((n, p) => n + p.qty, 0);
}

export function vaultOffcuts(jobs: Job[]): Offcut[] {
  const rows: Offcut[] = [];
  for (const job of jobs) {
    for (const off of job.offcuts) {
      rows.push({
        ...off,
        sourceJobId: off.sourceJobId || job.id,
        sourceJobName: off.sourceJobName || job.name,
      });
    }
  }
  return rows.sort((a, b) => b.date - a.date);
}

export function matchingStickOffcuts(jobs: Job[], material: StickMaterial): Offcut[] {
  const name = material.name.trim().toLowerCase();
  const selected = new Set(material.selectedOffcutIds);
  return vaultOffcuts(jobs).filter(
    (o) =>
      o.type === "stick" &&
      o.keep &&
      (o.lengthTicks ?? 0) > 0 &&
      (selected.has(o.id) || o.materialName.trim().toLowerCase() === name),
  );
}

export function matchingSheetOffcuts(jobs: Job[], material: SheetMaterial): Offcut[] {
  const name = material.name.trim().toLowerCase();
  const selected = new Set(material.selectedOffcutIds);
  return vaultOffcuts(jobs).filter(
    (o) =>
      o.type === "sheet" &&
      o.keep &&
      (o.widthTicks ?? 0) > 0 &&
      (o.lengthTicks ?? 0) > 0 &&
      (selected.has(o.id) || o.materialName.trim().toLowerCase() === name),
  );
}

export function groupOffcutsByMaterial(items: Offcut[]): { name: string; items: Offcut[] }[] {
  const map = new Map<string, Offcut[]>();
  for (const o of items) {
    const key = o.materialName.trim() || "Stock";
    const arr = map.get(key) ?? [];
    arr.push(o);
    map.set(key, arr);
  }
  return [...map.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([name, grouped]) => ({ name, items: grouped }));
}
