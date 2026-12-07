import { Check, Trash2 } from "lucide-react";
import { QtyStepper } from "@/components/qty-stepper";
import { Button } from "@/components/ui/button";
import { formatTicks } from "@/lib/cutboss/format.ts";
import { GRAIN_LABEL, nextGrain } from "@/lib/cutboss/labels.ts";
import type {
  GrainDir,
  Precision,
  SheetPart,
  StickPart,
  UnitDisplay,
} from "@/lib/cutboss/types.ts";
import { cn } from "@/lib/utils";

function DoneToggle({
  done,
  label,
  onToggle,
}: {
  done: boolean;
  label: string;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={done}
      aria-label={done ? `Mark ${label} not done` : `Mark ${label} done`}
      onClick={onToggle}
      className={cn(
        "flex size-11 shrink-0 items-center justify-center rounded-md transition-[transform,background-color] duration-[var(--motion-quick)] ease-[var(--ease-out)] active:scale-[0.96]",
        done ? "bg-ok text-bg" : "bg-surface-2 text-faint shadow-[var(--shadow-border)]",
      )}
    >
      <Check className="size-5" strokeWidth={2.5} />
    </button>
  );
}

export function StickPartList({
  parts,
  precision,
  unit,
  onRemove,
  onToggleDone,
  onChangeQty,
}: {
  parts: StickPart[];
  precision: Precision;
  unit: UnitDisplay;
  onRemove: (id: string) => void;
  onToggleDone: (id: string, done: boolean) => void;
  onChangeQty?: (id: string, qty: number) => void;
}) {
  return (
    <ul className="flex flex-col gap-2">
      {parts.map((part) => (
        <li
          key={part.id}
          className="flex items-center gap-2 rounded-lg bg-surface px-2 py-2 shadow-[var(--shadow-border)]"
        >
          <DoneToggle
            done={part.done}
            label={part.label}
            onToggle={() => onToggleDone(part.id, !part.done)}
          />
          <div className="min-w-0 flex-1">
            <p className={cn("truncate text-base font-medium", part.done && "text-muted")}>
              {part.label}
            </p>
            <p className="text-sm text-muted tabular whitespace-nowrap">
              {formatTicks(part.lengthTicks, { precision, unit })}
              {part.group ? ` · ${part.group}` : ""}
              {part.pairKey ? ` · pair ${part.pairKey}` : ""}
            </p>
          </div>
          {onChangeQty ? (
            <QtyStepper
              value={part.qty}
              min={1}
              ariaLabel={`${part.label} qty`}
              onChange={(qty) => onChangeQty(part.id, Math.max(1, qty))}
            />
          ) : (
            <span className="text-sm text-muted tabular">{part.qty}×</span>
          )}
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={`Remove ${part.label}`}
            onClick={() => onRemove(part.id)}
          >
            <Trash2 className="size-4 text-muted" />
          </Button>
        </li>
      ))}
    </ul>
  );
}

export function SheetPartList({
  parts,
  precision,
  unit,
  onRemove,
  onToggleDone,
  onChangeQty,
  onChangeGrain,
}: {
  parts: SheetPart[];
  precision: Precision;
  unit: UnitDisplay;
  onRemove: (id: string) => void;
  onToggleDone: (id: string, done: boolean) => void;
  onChangeQty?: (id: string, qty: number) => void;
  onChangeGrain?: (id: string, grain: GrainDir) => void;
}) {
  return (
    <ul className="flex flex-col gap-2">
      {parts.map((part) => (
        <li
          key={part.id}
          className="flex items-center gap-2 rounded-lg bg-surface px-2 py-2 shadow-[var(--shadow-border)]"
        >
          <DoneToggle
            done={part.done}
            label={part.label}
            onToggle={() => onToggleDone(part.id, !part.done)}
          />
          <div className="min-w-0 flex-1">
            <p className={cn("truncate text-base font-medium", part.done && "text-muted")}>
              {part.label}
            </p>
            <p className="text-sm text-muted tabular">
              {formatTicks(part.widthTicks, { precision, unit })} ×{" "}
              {formatTicks(part.lengthTicks, { precision, unit })}
              {part.group ? ` · ${part.group}` : ""}
              {part.pairKey ? ` · pair ${part.pairKey}` : ""}
            </p>
            {onChangeGrain ? (
              <button
                type="button"
                onClick={() => onChangeGrain(part.id, nextGrain(part.grain))}
                className="mt-1 min-h-11 rounded-md px-0 text-left text-sm font-medium text-fg"
              >
                {GRAIN_LABEL[part.grain]}
              </button>
            ) : (
              <p className="text-sm text-muted">{GRAIN_LABEL[part.grain]}</p>
            )}
          </div>
          {onChangeQty ? (
            <QtyStepper
              value={part.qty}
              min={1}
              ariaLabel={`${part.label} qty`}
              onChange={(qty) => onChangeQty(part.id, Math.max(1, qty))}
            />
          ) : (
            <span className="text-sm text-muted tabular">{part.qty}×</span>
          )}
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={`Remove ${part.label}`}
            onClick={() => onRemove(part.id)}
          >
            <Trash2 className="size-4 text-muted" />
          </Button>
        </li>
      ))}
    </ul>
  );
}
