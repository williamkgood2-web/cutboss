import { useRef } from "react";
import { toast } from "sonner";
import { ChipGroup } from "@/components/chip-group";
import { DisplayModeBar } from "@/components/display-mode-bar";
import { UnlockPanel } from "@/components/unlock-panel";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { backupFilename, parseBackup, serializeBackup } from "@/lib/cutboss/backup";
import { useCutBoss } from "@/lib/cutboss/store";
import type {
  Precision,
  SheetsSequence,
  SticksSequence,
  ThemeMode,
} from "@/lib/cutboss/types";
import { ticksFromInches } from "@/lib/cutboss/units";

/** Settings. `compact` is the short version shown inside the menu drawer. */
export function SettingsPanel({ compact = false }: { compact?: boolean } = {}) {
  const settings = useCutBoss((s) => s.settings);
  const patch = useCutBoss((s) => s.patchSettings);
  const importSlice = useCutBoss((s) => s.importSlice);
  const fileRef = useRef<HTMLInputElement>(null);

  function exportBackup() {
    const s = useCutBoss.getState();
    const json = serializeBackup({
      settings: s.settings,
      jobs: s.jobs,
      activeJobId: s.activeJobId,
      calcMemoryIn: s.calcMemoryIn,
      calcTape: s.calcTape,
    });
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = backupFilename();
    a.click();
    URL.revokeObjectURL(url);
    toast("Backup saved.");
  }

  function onPickFile(file: File | undefined) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === "string" ? reader.result : "";
      const out = parseBackup(text);
      if (!out.ok) {
        toast(out.error);
        return;
      }
      if (!window.confirm("Replace jobs and settings on this device with this backup?")) return;
      importSlice({
        settings: out.slice.settings,
        jobs: out.slice.jobs,
        activeJobId: out.slice.activeJobId,
        calcMemoryIn: out.slice.calcMemoryIn,
        calcTape: out.slice.calcTape as never,
      });
      toast("Backup restored.");
    };
    reader.readAsText(file);
  }

  return (
    <section className={compact ? "flex flex-col gap-4 pb-2" : "flex flex-col gap-6 pb-8"}>
      <div>
        <h2 className="text-lg font-semibold">{compact ? "Quick settings" : "Settings"}</h2>
        <p className="mt-1 text-sm text-muted">Stored on this phone. No account.</p>
      </div>

      <ChipGroup<Precision>
        label="Precision"
        value={settings.precision}
        onChange={(precision) => patch({ precision })}
        columns={4}
        options={[
          { value: 4, label: "¼" },
          { value: 8, label: "⅛" },
          { value: 16, label: "¹⁄₁₆" },
          { value: 32, label: "¹⁄₃₂" },
        ]}
      />

      <fieldset className="min-w-0">
        <legend className="mb-2 text-sm font-medium text-muted">Units</legend>
        <DisplayModeBar
          value={settings.unitDisplay}
          onChange={(unitDisplay) => patch({ unitDisplay })}
        />
        <p className="mt-2 text-sm text-muted">
          Digits you type and how lengths print. CONV on Calc is a glance only.
        </p>
      </fieldset>

      <ChipGroup<ThemeMode>
        label="Theme"
        value={settings.theme}
        onChange={(theme) => patch({ theme })}
        columns={2}
        options={[
          { value: "dark", label: "Dark" },
          { value: "light", label: "Light" },
        ]}
      />

      <ChipGroup<"on" | "off">
        label="Haptics"
        value={settings.haptics ? "on" : "off"}
        onChange={(v) => patch({ haptics: v === "on" })}
        columns={2}
        options={[
          { value: "on", label: "On" },
          { value: "off", label: "Off" },
        ]}
      />
      <p className="-mt-2 text-sm text-muted">
        Phone vibration on calc taps. Off never vibrates. Silent where the OS has no vibrate API.
      </p>

      {compact ? null : (
        <>
          <Separator />

          <div>
            <h2 className="text-lg font-semibold">Cut lists</h2>
            <p className="mt-1 text-sm text-muted">How Sticks and Sheets plan cuts and what they keep.</p>
          </div>

          <ChipGroup<number>
            label="Keep stick leftover ≥"
            value={settings.leftoverKeepStickTicks}
            onChange={(leftoverKeepStickTicks) => patch({ leftoverKeepStickTicks })}
            columns={4}
            options={[
              { value: ticksFromInches(12), label: '12"' },
              { value: ticksFromInches(16), label: '16"' },
              { value: ticksFromInches(24), label: "2'" },
              { value: ticksFromInches(36), label: "3'" },
            ]}
          />

          <ChipGroup<number>
            label="Keep sheet leftover if both sides ≥"
            value={settings.leftoverKeepSheetTicks}
            onChange={(leftoverKeepSheetTicks) => patch({ leftoverKeepSheetTicks })}
            columns={4}
            options={[
              { value: ticksFromInches(4), label: '4"' },
              { value: ticksFromInches(6), label: '6"' },
              { value: ticksFromInches(8), label: '8"' },
              { value: ticksFromInches(12), label: '12"' },
            ]}
          />

          <ChipGroup<SticksSequence>
            label="Sticks sequence"
            value={settings.sticksSequence}
            onChange={(sticksSequence) => patch({ sticksSequence })}
            options={[
              { value: "by-room", label: "By room" },
              { value: "min-stock", label: "Min stock" },
              { value: "min-handling", label: "Min handling" },
            ]}
          />

          <ChipGroup<SheetsSequence>
            label="Sheets sequence"
            value={settings.sheetsSequence}
            onChange={(sheetsSequence) => patch({ sheetsSequence })}
            columns={3}
            options={[
              { value: "by-rip-width", label: "Rip then crosscut" },
              { value: "crosscut-first", label: "Crosscut first" },
              { value: "by-sheet", label: "By sheet" },
            ]}
          />
          <p className="-mt-2 text-sm text-muted">
            Default is rip-then-crosscut (panel-saw style). Use Crosscut first when alone on a
            contractor table saw with a large 4×8 and weak/no outfeed — blank the sheet, then rip.
          </p>

          <Separator />

          <div className="flex flex-col gap-2">
            <h2 className="text-lg font-semibold">Backup</h2>
            <p className="text-sm text-muted">
              One JSON file with your jobs, settings and calc memory. Stays on this device.
            </p>
            <div className="grid grid-cols-2 gap-2">
              <Button type="button" variant="secondary" onClick={exportBackup}>
                Export
              </Button>
              <Button type="button" variant="secondary" onClick={() => fileRef.current?.click()}>
                Import
              </Button>
            </div>
            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(e) => {
                onPickFile(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
          </div>

          <Separator />

          <UnlockPanel />
        </>
      )}
    </section>
  );
}
