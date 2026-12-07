import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { CalcKeypad } from "@/components/calc-keypad";
import { useCutBoss } from "@/lib/cutboss/store";
import type { UnitDisplay } from "@/lib/cutboss/types";

export const Route = createFileRoute("/_app/")({
  component: CalcPage,
  head: () => ({ meta: [{ title: "CutBoss" }] }),
});

function CalcPage() {
  const precision = useCutBoss((s) => s.settings.precision);
  // Durable default is settings.unitDisplay (DEFAULT_SETTINGS = in-frac / inches).
  // Will 2026-09-11 clarify: respect deliberate Jobs settings (e.g. mm); do not let
  // ephemeral Calc toggles rewrite settings — those stay session-local via onUnitChange.
  const settingsUnit = useCutBoss((s) => s.settings.unitDisplay);
  const [calcUnit, setCalcUnit] = useState<UnitDisplay>(settingsUnit);

  useEffect(() => {
    setCalcUnit(settingsUnit);
  }, [settingsUnit]);

  return (
    <div className="flex min-h-0 flex-1 flex-col pb-3">
      <CalcKeypad precision={precision} unit={calcUnit} onUnitChange={setCalcUnit} />
    </div>
  );
}
