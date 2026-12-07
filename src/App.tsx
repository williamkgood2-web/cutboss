import { useEffect, useState } from "react";
import { AppProviders } from "@/components/app-providers";
import { AppShell } from "@/components/app-shell";
import { CalcKeypad } from "@/components/calc-keypad";
import { AppNotFound } from "@/components/not-found";
import { SettingsPanel } from "@/components/settings-panel";
import { UnlockOffer } from "@/components/unlock-offer";
import { useCutBoss } from "@/lib/cutboss/store";
import type { UnitDisplay } from "@/lib/cutboss/types";
import { useRoute, type Route } from "@/lib/route";
import { JobsPage } from "@/pages/jobs";
import { RunPage } from "@/pages/run";
import { SheetsPage } from "@/pages/sheets";
import { SticksPage } from "@/pages/sticks";

function CalcPage() {
  const precision = useCutBoss((s) => s.settings.precision);
  // The unit saved in Settings is the starting point. Switching units on the
  // calculator is for this session only and never rewrites the saved setting.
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

function SettingsPage() {
  return (
    <div id="settings" className="flex flex-col gap-8 pb-4">
      <SettingsPanel />
    </div>
  );
}

function Screen({ route }: { route: Route }) {
  switch (route) {
    case "calc":
      return <CalcPage />;
    case "sticks":
      return <SticksPage />;
    case "sheets":
      return <SheetsPage />;
    case "run":
      return <RunPage />;
    case "jobs":
      return <JobsPage />;
    case "settings":
      return <SettingsPage />;
    default:
      return <AppNotFound />;
  }
}

export function App() {
  const route = useRoute();
  return (
    <AppProviders>
      <AppShell>
        <Screen route={route} />
      </AppShell>
      <UnlockOffer />
    </AppProviders>
  );
}
