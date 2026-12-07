import { ChipGroup } from "@/components/chip-group";
import { GrainFourByEightIcon } from "@/components/grain-four-by-eight-icon";
import { GRADE_LABEL, GRAIN_SHORT, SHEET_GRAIN_ALONG_SHORT } from "@/lib/cutboss/labels.ts";
import type { Grade, GrainDir, SheetMaterial, StickMaterial } from "@/lib/cutboss/types.ts";
import { TICK } from "@/lib/cutboss/units.ts";

const KERF_OPTS = [
  { value: TICK.sixteenth, label: "1/16" },
  { value: TICK.eighth, label: "1/8" },
  { value: 3 * TICK.sixteenth, label: "3/16" },
  { value: TICK.quarter, label: "1/4" },
];

const END_TRIM_OPTS = [
  { value: 0, label: "0" },
  { value: TICK.eighth, label: "1/8" },
  { value: TICK.quarter, label: "1/4" },
  { value: TICK.half, label: "1/2" },
];

const EDGE_TRIM_OPTS = [
  { value: 0, label: "0" },
  { value: TICK.eighth, label: "1/8" },
  { value: TICK.quarter, label: "1/4" },
];

const OVERSIZE_OPTS = [
  { value: 0, label: "0" },
  { value: TICK.sixteenth, label: "1/16" },
];

const THICKNESS_OPTS = ["1/4", "1/2", "5/8", "3/4", "1"] as const;

const GRADE_OPTS: { value: Grade; label: string }[] = [
  { value: "paint", label: GRADE_LABEL.paint },
  { value: "stain", label: GRADE_LABEL.stain },
];

const GRAIN_OPTS: { value: GrainDir; label: string }[] = [
  { value: "with-sheet", label: GRAIN_SHORT["with-sheet"] },
  { value: "across", label: GRAIN_SHORT.across },
  { value: "dont-care", label: GRAIN_SHORT["dont-care"] },
];

export function StickMaterialSetup({
  material,
  onGrade,
  onKerf,
  onEndTrim,
}: {
  material: StickMaterial;
  onGrade: (grade: Grade) => void;
  onKerf: (ticks: number) => void;
  onEndTrim: (ticks: number) => void;
}) {
  return (
    <div className="flex flex-col gap-4">
      <ChipGroup<Grade>
        label="Grade"
        value={material.grade}
        onChange={onGrade}
        columns={2}
        options={GRADE_OPTS}
      />
      <ChipGroup<number>
        label="Kerf"
        value={material.kerfTicks}
        onChange={onKerf}
        columns={4}
        options={KERF_OPTS}
      />
      <ChipGroup<number>
        label="End trim"
        value={material.endTrimTicks}
        onChange={onEndTrim}
        columns={4}
        options={END_TRIM_OPTS}
      />
    </div>
  );
}

export function SheetMaterialSetup({
  material,
  onGrade,
  onKerf,
  onEdgeTrim,
  onOversize,
  onGrainDefault,
  onGrainAlong,
  onTrimAll,
  onThickness,
}: {
  material: SheetMaterial;
  onGrade: (grade: Grade) => void;
  onKerf: (ticks: number) => void;
  onEdgeTrim: (ticks: number) => void;
  onOversize: (ticks: number) => void;
  onGrainDefault: (grain: GrainDir) => void;
  onGrainAlong: (along: "length" | "width") => void;
  onTrimAll: (trimAll: boolean) => void;
  onThickness: (label: string) => void;
}) {
  const thickness = material.thicknessLabel;

  return (
    <div className="flex flex-col gap-4">
      <ChipGroup<string>
        label="Thickness"
        value={thickness}
        onChange={onThickness}
        columns={4}
        options={THICKNESS_OPTS.map((value) => ({ value, label: value }))}
      />
      <ChipGroup<Grade>
        label="Grade"
        value={material.grade}
        onChange={onGrade}
        columns={2}
        options={GRADE_OPTS}
      />
      <ChipGroup<number>
        label="Kerf"
        value={material.kerfTicks}
        onChange={onKerf}
        columns={4}
        options={KERF_OPTS}
      />
      <ChipGroup<number>
        label="Edge trim"
        value={material.edgeTrimTicks}
        onChange={onEdgeTrim}
        columns={3}
        options={EDGE_TRIM_OPTS}
      />
      <ChipGroup<"first" | "all">
        label="Trim"
        value={material.trimAllEdges ? "all" : "first"}
        onChange={(v) => onTrimAll(v === "all")}
        columns={2}
        options={[
          { value: "first", label: "First edge" },
          { value: "all", label: "All four" },
        ]}
      />
      <ChipGroup<number>
        label="Part oversize"
        value={material.partOversizeTicks}
        onChange={onOversize}
        columns={2}
        options={OVERSIZE_OPTS}
      />
      <ChipGroup<GrainDir>
        label="Part grain default"
        value={material.grainDefault}
        onChange={onGrainDefault}
        columns={3}
        options={GRAIN_OPTS}
      />
      <fieldset className="min-w-0">
        <legend className="mb-2 text-sm font-medium text-muted">Sheet grain (4×8)</legend>
        <p className="mb-2 text-sm text-muted">
          Vertical = grain along 96″ long edge. Horizontal = grain along 48″ short edge.
        </p>
        <div className="grid grid-cols-2 gap-2">
          {(
            [
              { value: "length" as const, label: SHEET_GRAIN_ALONG_SHORT.length },
              { value: "width" as const, label: SHEET_GRAIN_ALONG_SHORT.width },
            ] as const
          ).map((opt) => {
            const selected = material.grainAlong === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                aria-pressed={selected}
                onClick={() => onGrainAlong(opt.value)}
                className={
                  "flex min-h-14 items-center justify-center gap-2 rounded-md px-3 text-base font-medium " +
                  (selected
                    ? "bg-accent text-accent-fg"
                    : "bg-surface text-fg shadow-[var(--shadow-border)]")
                }
              >
                <GrainFourByEightIcon grainAlong={opt.value} />
                {opt.label}
              </button>
            );
          })}
        </div>
      </fieldset>
    </div>
  );
}
