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
  hasEntry,
  initialCalcState,
  isFracMode,
  isRounded,
  liveInches,
  primaryDisplay,
  reduceCalc,
  resultDimOf,
  shownInches,
  type CalcKey,
  type CalcState,
} from "@/lib/cutboss/calc-engine";
import { settingsToConv, unitLabel } from "@/lib/cutboss/format";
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
  key: CalcKey | "tape" | "list";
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
  const [listOpen, setListOpen] = useState(false);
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
  let big = primaryDisplay(engine, precision, engine.conv, unit);

  // "≈" when the fraction on screen is rounded to the chosen precision.
  const showingResult = engine.justEquals && !hasEntry(engine) && engine.ops.length === 0;
  const shownLength =
    engine.terms.length > 0 || engine.slashNumer !== null
      ? null
      : showingResult
        ? resultDimOf(engine) === 1
          ? engine.resultIn
          : null
        : hasEntry(engine)
          ? liveInches(engine, unit)
          : null;
  if (shownLength !== null && isFracMode(engine.conv) && isRounded(shownLength, precision)) {
    big = `≈ ${big}`;
  }

  // The display's top line: an error, what CONV is showing, or the problem just finished.
  const topNote: { text: string; className: string } | null = engine.error
    ? { text: engine.error, className: "font-semibold text-danger" }
    : engine.conv !== unit
      ? {
          text: `Viewing ${unitLabel(engine.conv)} · any key returns to ${unitLabel(unit)}`,
          className: "font-semibold text-fg",
        }
      : showingResult && /[+−×÷]/.test(engine.lastExpr)
        ? { text: `${engine.lastExpr} =`, className: "text-faint" }
        : null;

  const imperialKeys = unit === "in-frac" || unit === "ft-in-frac";

  // What "→ LIST" sends: the entry in progress, or the result on screen.
  const sendInches = shownInches(engine, unit);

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
    { label: "BACK", key: { t: "back" }, wood: "purpleheart", size: "keypadSm" },
    { label: "CLR", key: { t: "clr" }, wood: "maple", size: "keypadSm" },
    // Sends the length on screen to the active job's cut list.
    { label: "→ LIST", aria: "Send to cut list", key: "list", wood: "cherry", size: "keypadSm", span: 2 },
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
    if (def.key === "list") {
      hapticLight();
      // Only a length can go on a cut list: not an area, a volume or a plain number.
      const lengthShown = hasEntry(engine) || resultDimOf(engine) === 1;
      if (!lengthShown || Math.abs(sendInches) < 1 / 256) {
        toast(lengthShown ? "Enter a length first." : "That result is not a length.");
        return;
      }
      setListOpen(true);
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
        {/* One fixed-height line: memory flag on the left; an error, the CONV note or the
            problem just finished on the right. Nothing below it moves. */}
        <p className="flex min-h-5 w-full items-center justify-between gap-3">
          <span className="text-sm text-faint">{engine.memoryIn !== 0 ? "M" : ""}</span>
          {topNote ? (
            <span
              role={engine.error ? "alert" : undefined}
              className={cn("min-w-0 truncate text-right text-sm leading-tight tabular", topNote.className)}
            >
              {topNote.text}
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
          <DisplayModeBar wood value={unit} glance={engine.conv} onChange={onUnitChange} />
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
          onRecall={(value, dim) => {
            press({ t: "recall", inches: value, dim });
            setTapeOpen(false);
          }}
        />
        <CalcSend
          open={listOpen}
          inches={sendInches}
          precision={precision}
          conv={engine.conv}
          onClose={() => setListOpen(false)}
        />
      </div>
    </div>
  );
}
