import { useMemo, useState } from "react";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatTicksCompact } from "@/lib/cutboss/format.ts";
import type {
  Precision,
  SheetSequenceResult,
  StickSequenceResult,
  UnitDisplay,
} from "@/lib/cutboss/types.ts";
import { cn } from "@/lib/utils";

type StickNext = {
  kind: "stick";
  stickId: string;
  cutId: string;
  stickIndex: number;
  stockLabel: string;
  label: string;
  sizeTicks: number;
};

type SheetNext = {
  kind: "sheet-rip" | "sheet-cut";
  sheetId: string;
  stripId: string;
  cutId: string | null;
  sheetIndex: number;
  stripIndex: number;
  label: string;
  sizeTicks: number;
  stockLabel: string;
};

export type NextCutTarget = StickNext | SheetNext;

function findNextStick(result: StickSequenceResult): StickNext | null {
  for (const st of result.sticks) {
    for (const cut of st.cuts) {
      if (!cut.done) {
        return {
          kind: "stick",
          stickId: st.id,
          cutId: cut.id,
          stickIndex: st.index,
          stockLabel: st.stockLabel,
          label: cut.label,
          sizeTicks: cut.lengthTicks,
        };
      }
    }
  }
  return null;
}

function findNextSheet(result: SheetSequenceResult): SheetNext | null {
  // crosscut-first: prefer unfinished crosscuts (blank lengths) before rip checkboxes.
  // Nest is still guillotine rip-strips — this matches procedure order, not a re-packer.
  const crosscutFirst = result.mode === "crosscut-first";
  for (const sh of result.sheets) {
    for (const st of sh.strips) {
      if (crosscutFirst) {
        for (const cut of st.cuts) {
          if (!cut.done) {
            return {
              kind: "sheet-cut",
              sheetId: sh.id,
              stripId: st.id,
              cutId: cut.id,
              sheetIndex: sh.index,
              stripIndex: st.index,
              label: cut.label,
              sizeTicks: cut.alongTicks,
              stockLabel: sh.stockLabel,
            };
          }
        }
        if (!st.ripDone) {
          return {
            kind: "sheet-rip",
            sheetId: sh.id,
            stripId: st.id,
            cutId: null,
            sheetIndex: sh.index,
            stripIndex: st.index,
            label: `RIP ${st.index}`,
            sizeTicks: st.widthTicks,
            stockLabel: sh.stockLabel,
          };
        }
        continue;
      }
      if (!st.ripDone) {
        return {
          kind: "sheet-rip",
          sheetId: sh.id,
          stripId: st.id,
          cutId: null,
          sheetIndex: sh.index,
          stripIndex: st.index,
          label: `RIP ${st.index}`,
          sizeTicks: st.widthTicks,
          stockLabel: sh.stockLabel,
        };
      }
      for (const cut of st.cuts) {
        if (!cut.done) {
          return {
            kind: "sheet-cut",
            sheetId: sh.id,
            stripId: st.id,
            cutId: cut.id,
            sheetIndex: sh.index,
            stripIndex: st.index,
            label: cut.label,
            sizeTicks: cut.alongTicks,
            stockLabel: sh.stockLabel,
          };
        }
      }
    }
  }
  return null;
}

export function NextCutMode({
  stickResult,
  sheetResult,
  precision,
  unit,
  onStickDone,
  onSheetDone,
}: {
  stickResult?: StickSequenceResult | null;
  sheetResult?: SheetSequenceResult | null;
  precision: Precision;
  unit: UnitDisplay;
  onStickDone?: (stickId: string, cutId: string, done: boolean) => void;
  onSheetDone?: (
    sheetId: string,
    stripId: string,
    cutId: string | null,
    done: boolean,
  ) => void;
}) {
  const [enabled, setEnabled] = useState(false);
  const fmt = { precision, unit };

  const next = useMemo((): NextCutTarget | null => {
    if (stickResult) return findNextStick(stickResult);
    if (sheetResult) return findNextSheet(sheetResult);
    return null;
  }, [stickResult, sheetResult]);

  const total =
    stickResult?.sticks.reduce((n, s) => n + s.cuts.length, 0) ??
    sheetResult?.sheets.reduce(
      (n, sh) => n + sh.strips.reduce((m, st) => m + 1 + st.cuts.length, 0),
      0,
    ) ??
    0;
  const doneCount =
    stickResult?.sticks.reduce((n, s) => n + s.cuts.filter((c) => c.done).length, 0) ??
    sheetResult?.sheets.reduce(
      (n, sh) =>
        n +
        sh.strips.reduce(
          (m, st) => m + (st.ripDone ? 1 : 0) + st.cuts.filter((c) => c.done).length,
          0,
        ),
      0,
    ) ??
    0;

  function markDone() {
    if (!next) return;
    if (next.kind === "stick") {
      onStickDone?.(next.stickId, next.cutId, true);
      return;
    }
    onSheetDone?.(next.sheetId, next.stripId, next.cutId, true);
  }

  return (
    <section className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-sm font-medium text-muted">Shop floor</h2>
        <button
          type="button"
          aria-pressed={enabled}
          onClick={() => setEnabled((v) => !v)}
          className={cn(
            "min-h-11 rounded-md px-3 text-sm font-medium",
            enabled
              ? "bg-accent text-accent-fg"
              : "bg-surface text-fg shadow-[var(--shadow-border)]",
          )}
        >
          Next-cut mode
        </button>
      </div>

      {enabled ? (
        next ? (
          <div className="flex flex-col gap-3 rounded-lg bg-surface px-4 py-4 shadow-[var(--shadow-border)]">
            <p className="text-sm font-medium uppercase tracking-wide text-muted">Next cut</p>
            <p className="text-2xl font-semibold leading-tight">
              {next.kind === "stick" ? (
                <>
                  Stick {next.stickIndex}
                  <span className="text-muted"> · {next.stockLabel}</span>
                </>
              ) : next.kind === "sheet-rip" ? (
                <>
                  Sheet {next.sheetIndex} · RIP {next.stripIndex}
                </>
              ) : (
                <>
                  Sheet {next.sheetIndex} · crosscut
                </>
              )}
            </p>
            <p className="text-xl tabular">
              <span className="font-medium">{next.label}</span>
              <span className="text-muted">
                {"  "}
                {formatTicksCompact(next.sizeTicks, fmt)}
              </span>
            </p>
            {total > 0 ? (
              <p className="text-sm text-muted">
                {doneCount} of {total} done
              </p>
            ) : null}
            <Button type="button" size="lg" className="w-full" onClick={markDone}>
              <Check className="size-5" strokeWidth={2.5} />
              Done — next
            </Button>
          </div>
        ) : (
          <div className="rounded-lg bg-surface px-4 py-4 text-base shadow-[var(--shadow-border)]">
            All cuts marked done.
          </div>
        )
      ) : null}
    </section>
  );
}
