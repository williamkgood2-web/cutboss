import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { formatConv, formatUnitless, type ConvMode } from "@/lib/cutboss/format.ts";
import type { TapeLine } from "@/lib/cutboss/calc-engine.ts";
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
  onRecall: (inches: number) => void;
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
          {tape.map((line) => (
            <li key={line.id} className="border-b border-border">
              <button
                type="button"
                onClick={() => onRecall(line.resultIn)}
                className="flex min-h-14 w-full flex-col items-stretch py-2 text-left"
              >
                <span className="text-sm text-muted">{line.expr}</span>
                <span className="font-display text-2xl font-semibold tabular">
                  {line.resultUnitless
                    ? formatUnitless(line.resultIn)
                    : formatConv(line.resultIn, conv, precision)}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
