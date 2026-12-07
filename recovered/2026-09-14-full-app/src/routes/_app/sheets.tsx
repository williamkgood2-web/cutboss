import { useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { ChipGroup } from "@/components/chip-group";
import { MaterialBar } from "@/components/material-bar";
import { SheetMaterialSetup } from "@/components/material-setup";
import { SaveOffcutsCard } from "@/components/save-offcuts";
import { ShareActions } from "@/components/share-actions";
import { NextCutMode } from "@/components/next-cut-mode";
import { NextStepBanner } from "@/components/next-step-banner";
import { SheetPaste } from "@/components/sheet-paste";
import { SheetPartsEditor } from "@/components/sheet-parts-editor";
import { SheetPlan } from "@/components/sheet-plan";
import { SheetStockChips } from "@/components/sheet-stock-chips";
import { ToolHeader } from "@/components/tool-header";
import { Button } from "@/components/ui/button";
import { formatSheetChip, formatTicksCompact } from "@/lib/cutboss/format";
import { GRADE_LABEL, GRAIN_LABEL } from "@/lib/cutboss/labels";
import { sheetKeepers } from "@/lib/cutboss/leftover";
import { markFreeUsedPatch, sequenceGate, writeGateNotice } from "@/lib/cutboss/license";
import { matchingSheetOffcuts, partCount, stockSheetCount, vaultOffcuts } from "@/lib/cutboss/select";
import { jobPrintHtml, sheetProcedureText } from "@/lib/cutboss/share-text";
import { useActiveJob, useActiveSheet, useCutBoss } from "@/lib/cutboss/store";
import type { SheetsSequence } from "@/lib/cutboss/types";
import { sequenceSheets } from "@/lib/optimize/sheets";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_app/sheets")({
  component: SheetsPage,
  head: () => ({ meta: [{ title: "CutBoss" }] }),
});

const MODE_HINT: Record<SheetsSequence, string> = {
  "by-sheet":
    "One sheet at a time — fewer sheets open, more flips when grain needs a turn.",
  "by-rip-width":
    "Rip matching widths first (keep grain), stack strips, then crosscut — fewer flips and less handling. Default for panel-saw style.",
  "crosscut-first":
    "Safer when alone on a contractor table saw with a full 4×8, weak/no outfeed, or no helper: crosscut the sheet into manageable blanks, then rip. Nest stays guillotine rip-strips; steps prefer blanking first.",
};

function SheetsPage() {
  const job = useActiveJob();
  const jobs = useCutBoss((s) => s.jobs);
  const sheet = useActiveSheet();
  const settings = useCutBoss((s) => s.settings);
  const renameJob = useCutBoss((s) => s.renameJob);
  const renameSheetMaterial = useCutBoss((s) => s.renameSheetMaterial);
  const addSheetMaterial = useCutBoss((s) => s.addSheetMaterial);
  const setActiveSheetMaterial = useCutBoss((s) => s.setActiveSheetMaterial);
  const setSheetGrade = useCutBoss((s) => s.setSheetGrade);
  const patchSheetMaterial = useCutBoss((s) => s.patchSheetMaterial);
  const setSheetStockQty = useCutBoss((s) => s.setSheetStockQty);
  const patchSheetPart = useCutBoss((s) => s.patchSheetPart);
  const removeSheetPart = useCutBoss((s) => s.removeSheetPart);
  const duplicateSheetPart = useCutBoss((s) => s.duplicateSheetPart);
  const addBlankSheetPart = useCutBoss((s) => s.addBlankSheetPart);
  const addSheetParts = useCutBoss((s) => s.addSheetParts);
  const clearSheetParts = useCutBoss((s) => s.clearSheetParts);
  const toggleSheetOffcut = useCutBoss((s) => s.toggleSheetOffcut);
  const setSheetSequence = useCutBoss((s) => s.setSheetSequence);
  const patchSequenceSheetCut = useCutBoss((s) => s.patchSequenceSheetCut);
  const consumeOffcuts = useCutBoss((s) => s.consumeOffcuts);
  const saveSheetSequenceOffcuts = useCutBoss((s) => s.saveSheetSequenceOffcuts);
  const patchSettings = useCutBoss((s) => s.patchSettings);
  const navigate = useNavigate();
  const [offcutOpen, setOffcutOpen] = useState(false);

  const fmt = { precision: settings.precision, unit: settings.unitDisplay };
  const onTruck = stockSheetCount(sheet);
  const matches = matchingSheetOffcuts(jobs, sheet);
  const meta = [
    sheet.thicknessLabel,
    GRADE_LABEL[sheet.grade],
    `kerf ${formatTicksCompact(sheet.kerfTicks, fmt)}`,
    GRAIN_LABEL[sheet.grainDefault],
    sheet.grainAlong === "width"
      ? "grain horizontal (48″ short)"
      : "grain vertical (96″ long)",
    onTruck ? `${onTruck} on truck` : "nothing on the truck",
  ].join(" · ");

  function needUnlock() {
    const message = "Unlock for unlimited Sequence + vault leftovers + PDF.";
    writeGateNotice("sheets", message);
    toast(message);
    void navigate({ to: "/jobs", hash: "unlock" });
  }

  function onSequence() {
    if (sheet.parts.length === 0) {
      toast("Add parts first — paste a list, add a row, or send from Calc.");
      return;
    }
    const gate = sequenceGate("sheets", partCount(sheet), settings);
    if (!gate.allow) {
      writeGateNotice("sheets", gate.message);
      toast(gate.message);
      void navigate({ to: "/jobs", hash: "unlock" });
      return;
    }
    const result = sequenceSheets(job, settings, { vault: vaultOffcuts(jobs) });
    setSheetSequence({ ...result, leftoversSaved: false });
    if (!settings.pro) patchSettings(markFreeUsedPatch("sheets"));
    if (result.ok) {
      toast(
        result.sheets.length
          ? `${result.sheets.length} sheet${result.sheets.length === 1 ? "" : "s"} · ${result.yieldPct}% yield`
          : "Sequenced.",
      );
    }
    if (result.reason) toast(result.reason);
  }

  const stale = sheet.lastSequence && sheet.lastSequence.mode !== settings.sheetsSequence;
  const keepCount = sheet.lastSequence ? sheetKeepers(sheet.lastSequence).length : 0;
  const shareText = sheet.lastSequence ? sheetProcedureText(sheet, sheet.lastSequence, fmt) : "";

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-6 pb-8">
      <ToolHeader
        jobName={job.name}
        materialName={sheet.name}
        materialMeta={meta}
        onRenameJob={(name) => renameJob(job.id, name)}
        onRenameMaterial={renameSheetMaterial}
      />

      <MaterialBar
        items={job.sheetMaterials}
        activeId={sheet.id}
        onSelect={setActiveSheetMaterial}
        onAdd={addSheetMaterial}
        addLabel="Add material"
      />

      <SheetStockChips
        stocks={sheet.stockSheets}
        onQty={setSheetStockQty}
        offcutCount={sheet.selectedOffcutIds.length}
        grainAlong={sheet.grainAlong}
        onGrainAlong={(grainAlong) =>
          patchSheetMaterial(sheet.id, { grainAlong, lastSequence: null })
        }
        onOffcut={() => {
          if (!matches.length) {
            toast("No matching leftovers in the vault.");
            return;
          }
          setOffcutOpen((v) => !v);
        }}
      />

      {offcutOpen ? (
        <ul className="flex flex-col gap-2">
          {matches.map((off) => {
            const on = sheet.selectedOffcutIds.includes(off.id);
            const w = off.widthTicks ?? 0;
            const l = off.lengthTicks ?? 0;
            return (
              <li key={off.id}>
                <button
                  type="button"
                  aria-pressed={on}
                  onClick={() => toggleSheetOffcut(off.id)}
                  className={cn(
                    "flex min-h-12 w-full items-center justify-between rounded-lg px-3 text-left",
                    on ? "bg-accent text-accent-fg" : "bg-surface text-fg shadow-[var(--shadow-border)]",
                  )}
                >
                  <span className="text-base tabular">{formatSheetChip(w, l)}</span>
                  <span className={cn("text-sm", on ? "text-accent-fg/80" : "text-muted")}>
                    {off.sourceJobName || "Vault"}
                  </span>
                </button>
              </li>
            );
          })}
          <p className="text-sm text-muted">
            Selected leftovers stay in the vault until you confirm after sequencing.
          </p>
        </ul>
      ) : null}

      <SheetPartsEditor
        parts={sheet.parts}
        onPatch={patchSheetPart}
        onDuplicate={duplicateSheetPart}
        onRemove={removeSheetPart}
        onAdd={addBlankSheetPart}
      />

      <SheetPaste
        onPaste={(rows) => {
          addSheetParts(rows);
          return [];
        }}
      />

      {sheet.parts.length > 0 && !sheet.lastSequence ? (
        <NextStepBanner
          kind="sheets"
          hasStock={onTruck > 0 || sheet.selectedOffcutIds.length > 0}
          onPrimary={() => {
            if (onTruck > 0 || sheet.selectedOffcutIds.length > 0) onSequence();
            else toast("Set sheet stock qty on the chips above (or pick vault leftovers), then Sequence.");
          }}
        />
      ) : null}

      <div className="flex flex-col gap-2">
        <ChipGroup<SheetsSequence>
          label="Sequence"
          value={settings.sheetsSequence}
          onChange={(sheetsSequence) => patchSettings({ sheetsSequence })}
          columns={3}
          options={[
            { value: "by-rip-width", label: "Rip then crosscut" },
            { value: "crosscut-first", label: "Crosscut first" },
            { value: "by-sheet", label: "By sheet" },
          ]}
        />
        <p className="text-sm text-muted">{MODE_HINT[settings.sheetsSequence]}</p>
        {stale ? (
          <p className="text-sm text-muted">Plan is from the other mode. Sequence again.</p>
        ) : null}
      </div>

      <div className="grid grid-cols-2 gap-2">
        <Button type="button" size="lg" onClick={onSequence}>
          Sequence
        </Button>
        <Button
          type="button"
          size="lg"
          variant="secondary"
          onClick={() => {
            clearSheetParts();
            toast("Parts cleared.");
          }}
        >
          Clear parts
        </Button>
      </div>

      {sheet.lastSequence ? (
        <>
          <SaveOffcutsCard
            count={keepCount}
            saved={Boolean(sheet.lastSequence.leftoversSaved)}
            gated={!settings.pro}
            onNeedUnlock={needUnlock}
            onSave={() => {
              const n = saveSheetSequenceOffcuts();
              toast(n ? `Saved ${n} to the vault.` : "Nothing to save.");
            }}
          />
          <ShareActions
            title={`CutBoss · ${job.name}`}
            text={shareText}
            printHtml={jobPrintHtml(job, fmt)}
            canPrint={settings.pro}
            onNeedUnlock={needUnlock}
          />
          <NextCutMode
            sheetResult={sheet.lastSequence}
            precision={settings.precision}
            unit={settings.unitDisplay}
            onSheetDone={patchSequenceSheetCut}
          />
          <SheetPlan
            result={sheet.lastSequence}
            thicknessLabel={sheet.thicknessLabel}
            materialName={sheet.name}
            precision={settings.precision}
            unit={settings.unitDisplay}
            onToggleRip={(sheetId, stripId, done) =>
              patchSequenceSheetCut(sheetId, stripId, null, done)
            }
            onToggleCut={(sheetId, stripId, cutId, done) =>
              patchSequenceSheetCut(sheetId, stripId, cutId, done)
            }
            onConsumeOffcuts={(ids) => {
              consumeOffcuts(ids);
              toast("Taken out of the vault.");
            }}
          />
        </>
      ) : null}

      <SheetMaterialSetup
        material={sheet}
        onGrade={(grade) => setSheetGrade(sheet.id, grade)}
        onKerf={(kerfTicks) => patchSheetMaterial(sheet.id, { kerfTicks, lastSequence: null })}
        onEdgeTrim={(edgeTrimTicks) =>
          patchSheetMaterial(sheet.id, { edgeTrimTicks, lastSequence: null })
        }
        onOversize={(partOversizeTicks) =>
          patchSheetMaterial(sheet.id, { partOversizeTicks, lastSequence: null })
        }
        onGrainDefault={(grainDefault) =>
          patchSheetMaterial(sheet.id, { grainDefault, lastSequence: null })
        }
        onGrainAlong={(grainAlong) =>
          patchSheetMaterial(sheet.id, { grainAlong, lastSequence: null })
        }
        onTrimAll={(trimAllEdges) =>
          patchSheetMaterial(sheet.id, { trimAllEdges, lastSequence: null })
        }
        onThickness={(thicknessLabel) => patchSheetMaterial(sheet.id, { thicknessLabel })}
      />
    </div>
  );
}
