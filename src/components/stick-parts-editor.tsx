import { Copy, Plus, Trash2 } from "lucide-react";
import { LengthEdit } from "@/components/length-edit";
import { QtyStepper } from "@/components/qty-stepper";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { StickPart } from "@/lib/cutboss/types.ts";

export function StickPartsEditor({
  parts,
  onPatch,
  onDuplicate,
  onRemove,
  onAdd,
}: {
  parts: StickPart[];
  onPatch: (id: string, patch: Partial<StickPart>) => void;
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
      {parts.length === 0 ? (
        <p className="mt-3 text-base text-muted">
          Add a row, paste a list, or send a length from Calc.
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
                  ticks={part.lengthTicks}
                  ariaLabel={`${part.label} length`}
                  onCommit={(lengthTicks) => onPatch(part.id, { lengthTicks })}
                />
                <QtyStepper
                  value={part.qty}
                  min={1}
                  ariaLabel={`${part.label} qty`}
                  onChange={(qty) => onPatch(part.id, { qty: Math.max(1, qty) })}
                />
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
