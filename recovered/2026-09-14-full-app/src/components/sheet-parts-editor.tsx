import { Copy, Plus, Trash2 } from "lucide-react";
import { LengthEdit } from "@/components/length-edit";
import { QtyStepper } from "@/components/qty-stepper";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { GRAIN_SHORT } from "@/lib/cutboss/labels.ts";
import type { GrainDir, SheetPart } from "@/lib/cutboss/types.ts";
import { cn } from "@/lib/utils";

const GRAIN_OPTS: { value: GrainDir; label: string }[] = [
  { value: "with-sheet", label: GRAIN_SHORT["with-sheet"] },
  { value: "across", label: GRAIN_SHORT.across },
  { value: "dont-care", label: GRAIN_SHORT["dont-care"] },
];

export function SheetPartsEditor({
  parts,
  onPatch,
  onDuplicate,
  onRemove,
  onAdd,
}: {
  parts: SheetPart[];
  onPatch: (id: string, patch: Partial<SheetPart>) => void;
  onDuplicate: (id: string) => void;
  onRemove: (id: string) => void;
  onAdd: () => void;
}) {
  return (
    <section>
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-sm font-medium text-muted">Parts</h2>
        <Button type="button" variant="secondary" onClick={onAdd} className="pl-3 pr-3.5">
          <Plus className="size-4" strokeWidth={2.25} />
          Add row
        </Button>
      </div>
      <p className="mt-1 text-sm text-muted">
        W × L. Vertical = long side follows sheet grain; Horizontal = across; Either = rotate freely.
      </p>
      {parts.length === 0 ? (
        <p className="mt-3 text-base text-muted">
          Add a row, paste a list, or send a size from Calc.
        </p>
      ) : (
        <ul className="mt-2 flex flex-col gap-2">
          {parts.map((part) => (
            <li
              key={part.id}
              className="flex flex-col gap-2 rounded-lg bg-surface px-3 py-3 shadow-[var(--shadow-border)]"
            >
              <div className="flex items-center gap-2">
                <Input
                  value={part.label}
                  aria-label="label"
                  placeholder="Label"
                  onChange={(e) => onPatch(part.id, { label: e.target.value })}
                  className="h-11 min-h-11 flex-1 bg-surface-2"
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={`Duplicate ${part.label}`}
                  onClick={() => onDuplicate(part.id)}
                >
                  <Copy className="size-4 text-muted" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={`Delete ${part.label}`}
                  onClick={() => onRemove(part.id)}
                >
                  <Trash2 className="size-4 text-muted" />
                </Button>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <LengthEdit
                  ticks={part.widthTicks}
                  ariaLabel={`${part.label} width`}
                  emptyLabel="Width"
                  onCommit={(widthTicks) => onPatch(part.id, { widthTicks })}
                />
                <span className="text-sm text-muted">×</span>
                <LengthEdit
                  ticks={part.lengthTicks}
                  ariaLabel={`${part.label} length`}
                  emptyLabel="Length"
                  onCommit={(lengthTicks) => onPatch(part.id, { lengthTicks })}
                />
                <QtyStepper
                  value={part.qty}
                  min={1}
                  ariaLabel={`${part.label} qty`}
                  onChange={(qty) => onPatch(part.id, { qty: Math.max(1, qty) })}
                />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div
                  className="grid flex-1 grid-cols-3 gap-1"
                  role="group"
                  aria-label={`${part.label} grain`}
                >
                  {GRAIN_OPTS.map((opt) => {
                    const selected = part.grain === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => onPatch(part.id, { grain: opt.value })}
                        className={cn(
                          "min-h-11 rounded-md px-2 text-sm font-medium",
                          selected
                            ? "bg-accent text-accent-fg"
                            : "bg-surface-2 text-fg shadow-[var(--shadow-border)]",
                        )}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
                <Input
                  value={part.group}
                  aria-label="group"
                  placeholder="Group"
                  onChange={(e) => onPatch(part.id, { group: e.target.value })}
                  className="h-11 min-h-11 w-24 bg-surface-2 px-2"
                />
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
