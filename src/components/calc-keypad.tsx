import { useEffect, useRef, useState } from "react";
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
  type CalcKey,
  type CalcState,
} from "@/lib/cutboss/calc-engine";
import { settingsToConv } from "@/lib/cutboss/format";
import { hapticLight, hapticStrong } from "@/lib/cutboss/haptics";
import { useCutBoss } from "@/lib/cutboss/store";
import type { Precision, UnitDisplay } from "@/lib/cutboss/types";
import { cn } from "@/lib/utils";
import { useWoodBoard } from "@/lib/wood";

/** Sixteenths in size order, 1/16 to 15/16, reduced. */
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

/**
 * Species follow a common calculator's color grouping:
 * ebony for numbers, purpleheart for operators and functions,
 * cherry for the keys that commit (=, FT, IN), maple for CLR alone.
 */
type Wood = "ebony" | "purpleheart" | "cherry" | "maple";

type KeyDef = {
  label: string;
  aria?: string;
  key: CalcKey | "tape";
  wood: Wood;
  size?: "keypad" | "keypadSm";
  span?: 2;
};

export function CalcKeypad({
  precision,
  unit,
  onUnitChange,
}: {
  precision: Precision;
  unit: UnitDisplay;
  /** This session only. Must not write the saved unit in Settings. */
  onUnitChange: (unit: UnitDisplay) => void;
}) {
  const hydrated = useCutBoss((s) => s.hydrated);
  const [engine, setEngine] = useState<CalcState>(() =>
    initialCalcState({ conv: settingsToConv(unit) }),
  );
  const [tapeOpen, setTapeOpen] = useState(false);
  const hydratedRef = useRef(false);
  const rootRef = useRef<HTMLDivElement>(null);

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
    let nextError: string | null = null;
    setEngine((s) => {
      const next = reduceCalc(s, key, precision, unit);
      const result = key.t === "conv" ? next : { ...next, conv: unit };
      nextError = result.error;
      return result;
    });
    if (key.t === "eq" || key.t === "clr" || nextError) {
      hapticStrong();
    } else {
      hapticLight();
    }
  }

  // Running expression in the readout; the result replaces it after =.
  const big = primaryDisplay(engine, precision, engine.conv, unit);

  const imperialKeys = unit === "in-frac" || unit === "ft-in-frac";

  // Imperial units show the fraction block and FT / IN, so the key layout changes with them.
  useWoodBoard(rootRef, [imperialKeys]);

  const fnKeys: KeyDef[] = [
    { label: "TAPE", key: "tape", wood: "purpleheart", size: "keypadSm" },
    { label: "CONV", key: { t: "conv" }, wood: "purpleheart", size: "keypadSm" },
    { label: "M+", key: { t: "mplus" }, wood: "purpleheart", size: "keypadSm" },
    {
      label: "MR",
      key: { t: "mr" },
      wood: engine.memoryIn !== 0 ? "cherry" : "purpleheart",
      size: "keypadSm",
    },
    { label: "MC", key: { t: "mc" }, wood: "purpleheart", size: "keypadSm" },
  ];

  const actionKeys: KeyDef[] = [
    { label: "BACK", key: { t: "back" }, wood: "purpleheart", size: "keypadSm", span: 2 },
    { label: "CLR", key: { t: "clr" }, wood: "maple", size: "keypadSm", span: 2 },
  ];

  const mainKeys: KeyDef[] = [
    { label: "7", key: { t: "digit", d: "7" }, wood: "ebony" },
    { label: "8", key: { t: "digit", d: "8" }, wood: "ebony" },
    { label: "9", key: { t: "digit", d: "9" }, wood: "ebony" },
    { label: "÷", aria: "Divide", key: { t: "op", op: "÷" }, wood: "purpleheart" },
    { label: "4", key: { t: "digit", d: "4" }, wood: "ebony" },
    { label: "5", key: { t: "digit", d: "5" }, wood: "ebony" },
    { label: "6", key: { t: "digit", d: "6" }, wood: "ebony" },
    { label: "×", aria: "Multiply", key: { t: "op", op: "×" }, wood: "purpleheart" },
    { label: "1", key: { t: "digit", d: "1" }, wood: "ebony" },
    { label: "2", key: { t: "digit", d: "2" }, wood: "ebony" },
    { label: "3", key: { t: "digit", d: "3" }, wood: "ebony" },
    { label: "−", aria: "Subtract", key: { t: "op", op: "−" }, wood: "purpleheart" },
    { label: "0", key: { t: "digit", d: "0" }, wood: "ebony" },
    { label: ".", aria: "Decimal point", key: { t: "dot" }, wood: "ebony" },
    { label: "=", aria: "Equals", key: { t: "eq" }, wood: "cherry" },
    { label: "+", aria: "Add", key: { t: "op", op: "+" }, wood: "purpleheart" },
  ];
  if (imperialKeys) {
    mainKeys.push(
      { label: "FT", aria: "Feet", key: { t: "ft" }, wood: "cherry", span: 2 },
      { label: "IN", aria: "Inches", key: { t: "in" }, wood: "cherry", span: 2 },
    );
  }

  function handle(def: KeyDef) {
    if (def.key === "tape") {
      hapticLight();
      setTapeOpen(true);
      return;
    }
    press(def.key);
  }

  function renderKey(def: KeyDef) {
    return (
      <Button
        key={def.label}
        type="button"
        variant="key"
        size={def.size ?? "keypad"}
        data-wood={def.wood}
        aria-label={def.aria ?? def.label}
        onClick={() => handle(def)}
        className={cn("w-full", def.span === 2 && "col-span-2")}
      >
        {def.label}
      </Button>
    );
  }

  return (
    <div ref={rootRef} className="cb-calc relative flex min-h-0 flex-1 flex-col px-2.5 pb-2.5 pt-2">
      <div className="cb-calc-display flex flex-col items-end px-3 pb-3 pt-3">
        {/* One fixed-height line for the memory flag and any error, so nothing below it moves. */}
        <p className="flex min-h-5 w-full items-center justify-between gap-3">
          <span className="text-sm text-faint">{engine.memoryIn !== 0 ? "M" : ""}</span>
          {engine.error ? (
            <span role="alert" className="text-right text-sm font-semibold leading-tight text-danger">
              {engine.error}
            </span>
          ) : null}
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
        <div className="mt-2 w-full">
          <DisplayModeBar wood value={unit} onChange={onUnitChange} />
        </div>
      </div>

      <div className="cb-tray relative mt-2 flex min-h-0 flex-1 flex-col gap-1.5">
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
                variant="key"
                size="keypadSm"
                data-wood="ebony"
                aria-label={`${f.num} over ${f.den}`}
                onClick={() => press({ t: "frac", num: f.num, den: f.den })}
                className="w-full tabular-nums"
              >
                <FracGlyph num={f.num} den={f.den} />
              </Button>
            ))}
            <Button
              type="button"
              variant="key"
              size="keypadSm"
              data-wood="purpleheart"
              aria-label="Fraction slash"
              onClick={() => press({ t: "slash" })}
              className="w-full text-base"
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
      </div>
    </div>
  );
}
