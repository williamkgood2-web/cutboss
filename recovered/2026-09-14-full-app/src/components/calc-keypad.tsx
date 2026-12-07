import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { CalcSend } from "@/components/calc-send";
import { CalcTape } from "@/components/calc-tape";
import { DisplayModeBar } from "@/components/display-mode-bar";
import { FracGlyph } from "@/components/frac-glyph";
import { RichFracText } from "@/components/rich-frac-text";
import { Button } from "@/components/ui/button";
import {
  applyUnitDisplayChange,
  initialCalcState,
  primaryDisplay,
  reduceCalc,
  shownInches,
  type CalcKey,
  type CalcState,
} from "@/lib/cutboss/calc-engine";
import { settingsToConv } from "@/lib/cutboss/format";
import { useCutBoss } from "@/lib/cutboss/store";
import type { Precision, UnitDisplay } from "@/lib/cutboss/types";
import { cn } from "@/lib/utils";

/** Sixteenths size order (Will 2026-09-11): 1/16 → 15/16, equivalents reduced. */
const FRACTIONS: { num: number; den: number }[] = [
  { num: 1, den: 16 },
  { num: 1, den: 8 },
  { num: 3, den: 16 },
  { num: 1, den: 4 },
  { num: 5, den: 16 },
  { num: 3, den: 8 },
  { num: 7, den: 16 },
  { num: 1, den: 2 },
  { num: 9, den: 16 },
  { num: 5, den: 8 },
  { num: 11, den: 16 },
  { num: 3, den: 4 },
  { num: 13, den: 16 },
  { num: 7, den: 8 },
  { num: 15, den: 16 },
];

type KeyDef = {
  label: string;
  aria?: string;
  key: CalcKey | "tape" | "list";
  variant?: "keypad" | "keypadAccent" | "secondary" | "default";
  size?: "keypad" | "keypadSm";
  span?: 2;
  /** Exclusive maple face — CLR only. */
  wood?: "maple";
};

export function CalcKeypad({
  precision,
  unit,
  onUnitChange,
}: {
  precision: Precision;
  unit: UnitDisplay;
  /** Session-local only — must not write settings.unitDisplay (Will 2026-09-11). */
  onUnitChange: (unit: UnitDisplay) => void;
}) {
  const hydrated = useCutBoss((s) => s.hydrated);
  const [engine, setEngine] = useState<CalcState>(() =>
    initialCalcState({ conv: settingsToConv(unit) }),
  );
  const [tapeOpen, setTapeOpen] = useState(false);
  const [listOpen, setListOpen] = useState(false);
  const hydratedRef = useRef(false);

  useEffect(() => {
    if (!hydrated || hydratedRef.current) return;
    hydratedRef.current = true;
    const { calcMemoryIn, calcTape } = useCutBoss.getState();
    setEngine((s) => ({
      ...s,
      memoryIn: calcMemoryIn,
      tape: calcTape,
      conv: settingsToConv(unit),
    }));
  }, [hydrated, unit]);

  const unitRef = useRef(unit);

  useEffect(() => {
    const prev = unitRef.current;
    unitRef.current = unit;
    if (prev === unit) return;
    setEngine((s) => applyUnitDisplayChange(s, prev, unit, precision));
  }, [unit, precision]);

  useEffect(() => {
    if (!hydratedRef.current) return;
    useCutBoss.getState().setCalcMemory(engine.memoryIn);
    useCutBoss.getState().setCalcTape(engine.tape);
  }, [engine.memoryIn, engine.tape]);

  function press(key: CalcKey) {
    setEngine((s) => {
      const next = reduceCalc(s, key, precision, unit);
      if (key.t === "conv") return next;
      return { ...next, conv: unit };
    });
  }

  const inches = shownInches(engine, unit);
  // Phone-calc: running expression in primary; result after =. No secondary preview line.
  const big = primaryDisplay(engine, precision, engine.conv);

  const imperialKeys = unit === "in-frac" || unit === "ft-in-frac";

  const fnKeys: KeyDef[] = [
    { label: "TAPE", key: "tape", variant: "secondary", size: "keypadSm" },
    { label: "CONV", key: { t: "conv" }, variant: "secondary", size: "keypadSm" },
    { label: "M+", key: { t: "mplus" }, variant: "secondary", size: "keypadSm" },
    {
      label: "MR",
      key: { t: "mr" },
      variant: engine.memoryIn !== 0 ? "keypadAccent" : "secondary",
      size: "keypadSm",
    },
    { label: "MC", key: { t: "mc" }, variant: "secondary", size: "keypadSm" },
  ];

  const actionKeys: KeyDef[] = [
    { label: "BACK", key: { t: "back" }, variant: "secondary", size: "keypadSm" },
    { label: "CLR", key: { t: "clr" }, variant: "secondary", size: "keypadSm", wood: "maple" },
    { label: "→ LIST", key: "list", variant: "default", size: "keypadSm", span: 2 },
  ];

  const mainKeys: KeyDef[] = [
    { label: "7", key: { t: "digit", d: "7" } },
    { label: "8", key: { t: "digit", d: "8" } },
    { label: "9", key: { t: "digit", d: "9" } },
    { label: "÷", key: { t: "op", op: "÷" }, variant: "secondary" },
    { label: "4", key: { t: "digit", d: "4" } },
    { label: "5", key: { t: "digit", d: "5" } },
    { label: "6", key: { t: "digit", d: "6" } },
    { label: "×", key: { t: "op", op: "×" }, variant: "secondary" },
    { label: "1", key: { t: "digit", d: "1" } },
    { label: "2", key: { t: "digit", d: "2" } },
    { label: "3", key: { t: "digit", d: "3" } },
    { label: "−", key: { t: "op", op: "−" }, variant: "secondary" },
    { label: "0", key: { t: "digit", d: "0" } },
    { label: ".", key: { t: "dot" } },
    { label: "=", key: { t: "eq" }, variant: "keypadAccent" },
    { label: "+", key: { t: "op", op: "+" }, variant: "secondary" },
  ];
  if (imperialKeys) {
    mainKeys.push(
      { label: "FT", key: { t: "ft" }, variant: "keypadAccent", span: 2 },
      { label: "IN", key: { t: "in" }, variant: "keypadAccent", span: 2 },
    );
  }

  function handle(def: KeyDef) {
    if (def.key === "tape") {
      setTapeOpen(true);
      return;
    }
    if (def.key === "list") {
      if (Math.abs(inches) < 1 / 256) {
        toast("Enter a length first.");
        return;
      }
      setListOpen(true);
      return;
    }
    press(def.key);
  }

  function woodClass(def: KeyDef) {
    if (def.wood === "maple") return "cb-calc-key-clr";
    const variant = def.variant ?? "keypad";
    if (variant === "keypadAccent" || variant === "default") return "cb-calc-key-accent";
    if (variant === "secondary") return "cb-calc-key-fn";
    return "cb-calc-key";
  }

  function renderKey(def: KeyDef) {
    const variant = def.variant ?? "keypad";
    return (
      <Button
        key={def.label}
        type="button"
        size={def.size ?? "keypad"}
        variant={variant === "default" ? "keypadAccent" : variant}
        aria-label={def.aria ?? def.label}
        onClick={() => handle(def)}
        className={cn("w-full", woodClass(def), def.span === 2 && "col-span-2")}
      >
        {def.label}
      </Button>
    );
  }

  return (
    <div className="cb-calc relative flex min-h-0 flex-1 flex-col px-2.5 pb-2.5 pt-2">
      <div className="cb-calc-display flex flex-col items-end px-3 pb-3 pt-3">
        <p className="flex min-h-5 w-full items-center justify-start">
          <span className="text-sm text-faint">
            {engine.memoryIn !== 0 ? "M" : ""}
          </span>
        </p>
        <div className="cb-calc-readout-x">
          <p
            className={cn(
              "cb-calc-readout w-full text-right font-display tabular",
              big.length > 12 && "cb-calc-readout--md",
              big.length > 20 && "cb-calc-readout--sm",
              big.length > 28 && "cb-calc-readout--xs",
            )}
          >
            <RichFracText text={big} />
          </p>
        </div>
        {engine.error ? (
          <p className="mt-1 min-h-8 w-full text-right text-xs leading-snug tabular text-danger">
            {engine.error}
          </p>
        ) : null}
        <div className="mt-2 w-full">
          <DisplayModeBar
            value={unit}
            onChange={(next) => {
              onUnitChange(next);
            }}
          />
        </div>
      </div>

      <div className="relative mt-2 flex min-h-0 flex-1 flex-col gap-1.5 pb-0.5">
        <div className="grid min-h-9 flex-[11] grid-cols-5 grid-rows-1 gap-1.5">
          {fnKeys.map(renderKey)}
        </div>
        <div className="grid min-h-9 flex-[11] grid-cols-4 grid-rows-1 gap-1.5">
          {actionKeys.map(renderKey)}
        </div>
        {imperialKeys ? (
          <div className="grid min-h-0 flex-[36] grid-cols-4 grid-rows-4 gap-1.5">
            {FRACTIONS.map((f) => (
              <Button
                key={`${f.num}/${f.den}`}
                type="button"
                size="keypadSm"
                variant="keypad"
                aria-label={`${f.num} over ${f.den}`}
                onClick={() => press({ t: "frac", num: f.num, den: f.den })}
                className="cb-calc-key w-full tabular-nums"
              >
                <FracGlyph num={f.num} den={f.den} />
              </Button>
            ))}
            <Button
              type="button"
              size="keypadSm"
              variant="secondary"
              aria-label="Fraction slash"
              onClick={() => press({ t: "slash" })}
              className="cb-calc-key-fn w-full"
            >
              /
            </Button>
          </div>
        ) : null}
        <div
          className={cn(
            "grid min-h-0 grid-cols-4 gap-1.5",
            imperialKeys ? "flex-[60] grid-rows-5" : "flex-[80] grid-rows-4",
          )}
        >
          {mainKeys.map(renderKey)}
        </div>

        <CalcTape
          open={tapeOpen}
          tape={engine.tape}
          precision={precision}
          conv={engine.conv}
          onClose={() => setTapeOpen(false)}
          onRecall={(value) => {
            press({ t: "recall", inches: value });
            setTapeOpen(false);
          }}
        />
        <CalcSend
          open={listOpen}
          inches={inches}
          precision={precision}
          conv={engine.conv}
          onClose={() => setListOpen(false)}
        />
      </div>
    </div>
  );
}
