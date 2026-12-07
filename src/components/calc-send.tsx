import { useMemo, useState } from "react";
import { toast } from "sonner";
import { QtyStepper } from "@/components/qty-stepper";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatConv, type ConvMode } from "@/lib/cutboss/format.ts";
import { GRAIN_SHORT } from "@/lib/cutboss/labels.ts";
import { activeSheetMaterial, activeStickMaterial } from "@/lib/cutboss/select.ts";
import { useActiveJob, useCutBoss } from "@/lib/cutboss/store.ts";
import type { GrainDir, Precision } from "@/lib/cutboss/types.ts";
import { cn } from "@/lib/utils";

const GRAIN_OPTIONS: { value: GrainDir; label: string }[] = [
  { value: "with-sheet", label: GRAIN_SHORT["with-sheet"] },
  { value: "across", label: GRAIN_SHORT.across },
  { value: "dont-care", label: GRAIN_SHORT["dont-care"] },
];

export function CalcSend({
  open,
  inches,
  precision,
  conv,
  onClose,
}: {
  open: boolean;
  inches: number;
  precision: Precision;
  conv: ConvMode;
  onClose: () => void;
}) {
  const job = useActiveJob();
  const tape = useCutBoss((s) => s.calcTape);
  const addStickPart = useCutBoss((s) => s.addStickPart);
  const addSheetPart = useCutBoss((s) => s.addSheetPart);
  const setActiveStickMaterial = useCutBoss((s) => s.setActiveStickMaterial);
  const setActiveSheetMaterial = useCutBoss((s) => s.setActiveSheetMaterial);
  const [kind, setKind] = useState<"sticks" | "sheets">("sticks");
  const [label, setLabel] = useState("");
  const [group, setGroup] = useState("");
  const [pairKey, setPairKey] = useState("");
  const [qty, setQty] = useState(1);
  const [grain, setGrain] = useState<GrainDir | null>(null);
  const [sheetField, setSheetField] = useState<"width" | "length">("width");
  const [otherIn, setOtherIn] = useState<number | "same">("same");

  const stick = useMemo(() => activeStickMaterial(job), [job]);
  const sheet = useMemo(() => activeSheetMaterial(job), [job]);
  const grainValue = grain ?? sheet.grainDefault;

  const tapeChoices = useMemo(() => {
    const seen = new Set<number>();
    const rows: number[] = [];
    for (const line of tape) {
      const v = Math.round(line.resultIn * 64) / 64;
      if (v <= 0 || seen.has(v) || Math.abs(v - inches) < 1 / 256) continue;
      seen.add(v);
      rows.push(v);
      if (rows.length >= 4) break;
    }
    return rows;
  }, [tape, inches]);

  if (!open) return null;

  const shown = formatConv(inches, conv, precision);
  const otherValue = otherIn === "same" ? inches : otherIn;
  const otherShown = formatConv(otherValue, conv, precision);
  const defaultLabel =
    kind === "sticks"
      ? `Part ${stick.parts.length + 1}`
      : `Part ${sheet.parts.length + 1}`;

  function send() {
    const name = label.trim() || defaultLabel;
    if (kind === "sticks") {
      addStickPart({
        label: name,
        lengthIn: inches,
        qty,
        group,
        pairKey,
        materialId: stick.id,
      });
      toast(`Added ${qty}× ${name} to ${stick.name}`);
    } else {
      const widthIn = sheetField === "width" ? inches : otherValue;
      const lengthIn = sheetField === "length" ? inches : otherValue;
      addSheetPart({
        label: name,
        widthIn,
        lengthIn,
        qty,
        grain: grainValue,
        group,
        pairKey,
        materialId: sheet.id,
      });
      toast(`Added ${qty}× ${name} to ${sheet.name}`);
    }
    setLabel("");
    setGroup("");
    setPairKey("");
    setQty(1);
    setGrain(null);
    setOtherIn("same");
    onClose();
  }

  return (
    <div className="absolute inset-0 z-20 flex flex-col bg-bg/80">
      <button type="button" className="min-h-8 flex-1" aria-label="Close" onClick={onClose} />
      <div className="max-h-[85%] overflow-y-auto rounded-t-xl bg-surface px-4 pb-4 pt-3 shadow-[var(--shadow-border)]">
        <p className="text-sm text-muted">Send to {job.name}</p>
        <p className="mt-1 font-display text-3xl font-semibold tabular">{shown}</p>

        <div className="mt-4 grid grid-cols-2 gap-2">
          <Button
            type="button"
            variant={kind === "sticks" ? "default" : "secondary"}
            onClick={() => setKind("sticks")}
          >
            Sticks
          </Button>
          <Button
            type="button"
            variant={kind === "sheets" ? "default" : "secondary"}
            onClick={() => setKind("sheets")}
          >
            Sheets
          </Button>
        </div>

        {(kind === "sticks" ? job.stickMaterials : job.sheetMaterials).length > 1 ? (
          <div className="mt-3 flex flex-wrap gap-2">
            {(kind === "sticks" ? job.stickMaterials : job.sheetMaterials).map((m) => {
              const active = kind === "sticks" ? m.id === stick.id : m.id === sheet.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() =>
                    kind === "sticks"
                      ? setActiveStickMaterial(m.id)
                      : setActiveSheetMaterial(m.id)
                  }
                  className={cn(
                    "min-h-11 max-w-full truncate rounded-md px-3 text-base font-medium",
                    active ? "bg-accent text-accent-fg" : "bg-bg text-fg shadow-[var(--shadow-border)]",
                  )}
                >
                  {m.name}
                </button>
              );
            })}
          </div>
        ) : (
          <p className="mt-3 text-sm text-muted">
            {kind === "sticks" ? stick.name : sheet.name}
          </p>
        )}

        <label className="mt-4 block text-sm font-medium text-muted" htmlFor="part-label">
          Label
        </label>
        <Input
          id="part-label"
          value={label}
          placeholder={defaultLabel}
          onChange={(e) => setLabel(e.target.value)}
          className="mt-1"
        />

        <label className="mt-3 block text-sm font-medium text-muted" htmlFor="part-group">
          Group
        </label>
        <Input
          id="part-group"
          value={group}
          placeholder="DR1, Kitchen…"
          onChange={(e) => setGroup(e.target.value)}
          className="mt-1"
        />

        <label className="mt-3 block text-sm font-medium text-muted" htmlFor="part-pair">
          Pair
        </label>
        <Input
          id="part-pair"
          value={pairKey}
          placeholder="Same stick or sheet when possible"
          onChange={(e) => setPairKey(e.target.value)}
          className="mt-1"
        />

        <p className="mt-4 text-sm font-medium text-muted">Qty</p>
        <div className="mt-1">
          <QtyStepper value={qty} onChange={(n) => setQty(Math.max(1, n))} min={1} />
        </div>

        {kind === "sheets" ? (
          <>
            <p className="mt-4 text-sm font-medium text-muted">This measurement is</p>
            <div className="mt-1 grid grid-cols-2 gap-2">
              <Button
                type="button"
                variant={sheetField === "width" ? "default" : "secondary"}
                onClick={() => setSheetField("width")}
              >
                Width
              </Button>
              <Button
                type="button"
                variant={sheetField === "length" ? "default" : "secondary"}
                onClick={() => setSheetField("length")}
              >
                Length
              </Button>
            </div>

            <p className="mt-4 text-sm font-medium text-muted">
              Other side · {otherShown}
            </p>
            <div className="mt-1 flex flex-wrap gap-2">
              <Button
                type="button"
                variant={otherIn === "same" ? "default" : "secondary"}
                onClick={() => setOtherIn("same")}
              >
                Same
              </Button>
              {tapeChoices.map((v) => (
                <Button
                  key={v}
                  type="button"
                  variant={otherIn === v ? "default" : "secondary"}
                  onClick={() => setOtherIn(v)}
                >
                  {formatConv(v, conv, precision)}
                </Button>
              ))}
            </div>

            <p className="mt-4 text-sm font-medium text-muted">Grain</p>
            <div className="mt-1 grid grid-cols-3 gap-2">
              {GRAIN_OPTIONS.map((opt) => (
                <Button
                  key={opt.value}
                  type="button"
                  variant={grainValue === opt.value ? "default" : "secondary"}
                  onClick={() => setGrain(opt.value)}
                >
                  {opt.label}
                </Button>
              ))}
            </div>
          </>
        ) : null}

        {/* Stays in view while the fields above scroll, so "Add to list" is never off screen. */}
        <div className="sticky -bottom-4 -mx-4 mt-5 grid grid-cols-2 gap-2 bg-surface px-4 pb-4 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="button" onClick={send}>
            Add to list
          </Button>
        </div>
      </div>
    </div>
  );
}
