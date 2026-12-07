import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import type { ConvMode } from "@/lib/cutboss/format.ts";
import {
  formatDimValue,
  isFracMode,
  isRounded,
  resultDimOf,
  type TapeLine,
} from "@/lib/cutboss/calc-engine.ts";
import type { Precision } from "@/lib/cutboss/types.ts";

export function CalcTape({
  open,
  tape,
  precision,
  conv,
  onClose,
  onRecall,
}: {
  open: boolean;
  tape: TapeLine[];
  precision: Precision;
  conv: ConvMode;
  onClose: () => void;
  /** dim: 0 plain number, 1 length, 2 area, 3 volume. */
  onRecall: (value: number, dim: number) => void;
}) {
  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="cb-calc-overlay absolute inset-0 z-20 flex flex-col rounded-lg px-2 pt-2">
      <div className="flex items-center justify-between gap-3 pb-2">
        <h2 className="text-lg font-semibold">Tape</h2>
        <Button type="button" variant="secondary" onClick={onClose}>
          Close
        </Button>
      </div>
      {tape.length === 0 ? (
        <p className="mt-4 text-base text-muted">
          Equals writes here. Tap a line to pull it back.
        </p>
      ) : (
        <ul className="min-h-0 flex-1 overflow-y-auto pb-2">
          {tape.map((line) => {
            const dim = resultDimOf(line);
            // "≈" when the fraction shown is rounded to the chosen precision.
            const rounded = dim === 1 && isFracMode(conv) && isRounded(line.resultIn, precision);
            return (
            <li key={line.id} className="border-b border-border">
              <button
                type="button"
                onClick={() => onRecall(line.resultIn, dim)}
                className="flex min-h-14 w-full flex-col items-stretch py-2 text-left"
              >
                <span className="text-sm text-muted">{line.expr}</span>
                <span className="font-display text-2xl font-semibold tabular">
                  {rounded ? "≈ " : ""}
                  {formatDimValue(line.resultIn, dim, precision, conv)}
                </span>
              </button>
            </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
