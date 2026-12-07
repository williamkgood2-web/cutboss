import { useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { ChipGroup } from "@/components/chip-group";
import { MaterialBar } from "@/components/material-bar";
import { StickMaterialSetup } from "@/components/material-setup";
import { SaveOffcutsCard } from "@/components/save-offcuts";
import { ShareActions } from "@/components/share-actions";
import { NextCutMode } from "@/components/next-cut-mode";
import { NextStepBanner } from "@/components/next-step-banner";
import { StickPaste } from "@/components/stick-paste";
import { StickPartsEditor } from "@/components/stick-parts-editor";
import { StickPlan } from "@/components/stick-plan";
import { StickStockChips } from "@/components/stick-stock-chips";
import { ToolHeader } from "@/components/tool-header";
import { Button } from "@/components/ui/button";
import { formatTicksCompact } from "@/lib/cutboss/format";
import { GRADE_LABEL } from "@/lib/cutboss/labels";
import { stickKeepers } from "@/lib/cutboss/leftover";
import { markFreeUsedPatch, sequenceGate, writeGateNotice } from "@/lib/cutboss/license";
import { formatInchesFrac } from "@/lib/cutboss/parse-length";
import { partCount, matchingStickOffcuts, stockStickCount, vaultOffcuts } from "@/lib/cutboss/select";
import { jobPrintHtml, stickProcedureText } from "@/lib/cutboss/share-text";
import { useActiveJob, useActiveStick, useCutBoss } from "@/lib/cutboss/store";
import type { SticksSequence } from "@/lib/cutboss/types";
import { inchesFromTicks } from "@/lib/cutboss/units";
import { sequenceSticks } from "@/lib/optimize/sticks";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_app/sticks")({
  component: SticksPage,
  head: () => ({ meta: [{ title: "CutBoss" }] }),
});

function SticksPage() {
  const job = useActiveJob();
  const jobs = useCutBoss((s) => s.jobs);
  const stick = useActiveStick();
  const settings = useCutBoss((s) => s.settings);
  const renameJob = useCutBoss((s) => s.renameJob);
  const renameStickMaterial = useCutBoss((s) => s.renameStickMaterial);
  const addStickMaterial = useCutBoss((s) => s.addStickMaterial);
  const setActiveStickMaterial = useCutBoss((s) => s.setActiveStickMaterial);
  const setStickGrade = useCutBoss((s) => s.setStickGrade);
  const patchStickMaterial = useCutBoss((s) => s.patchStickMaterial);
  const setStickStockQty = useCutBoss((s) => s.setStickStockQty);
  const patchStickPart = useCutBoss((s) => s.patchStickPart);
  const removeStickPart = useCutBoss((s) => s.removeStickPart);
  const duplicateStickPart = useCutBoss((s) => s.duplicateStickPart);
  const addBlankStickPart = useCutBoss((s) => s.addBlankStickPart);
  const addStickParts = useCutBoss((s) => s.addStickParts);
  const clearStickParts = useCutBoss((s) => s.clearStickParts);
  const toggleStickOffcut = useCutBoss((s) => s.toggleStickOffcut);
  const setStickSequence = useCutBoss((s) => s.setStickSequence);
  const patchSequenceCut = useCutBoss((s) => s.patchSequenceCut);
  const consumeOffcuts = useCutBoss((s) => s.consumeOffcuts);
  const saveStickSequenceOffcuts = useCutBoss((s) => s.saveStickSequenceOffcuts);
  const patchSettings = useCutBoss((s) => s.patchSettings);
  const navigate = useNavigate();
  const [offcutOpen, setOffcutOpen] = useState(false);

  const fmt = { precision: settings.precision, unit: settings.unitDisplay };
  const onTruck = stockStickCount(stick);
  const matches = matchingStickOffcuts(jobs, stick);
  const meta = [
    GRADE_LABEL[stick.grade],
    `kerf ${formatTicksCompact(stick.kerfTicks, fmt)}`,
    stick.endTrimTicks
      ? `trim ${formatTicksCompact(stick.endTrimTicks, fmt)}`
      : "no end trim",
    onTruck ? `${onTruck} on truck` : "nothing on the truck",
  ].join(" · ");

  function needUnlock() {
    const message = "Unlock for unlimited Sequence + vault leftovers + PDF.";
    writeGateNotice("sticks", message);
    toast(message);
    void navigate({ to: "/jobs", hash: "unlock" });
  }

  function onSequence() {
    if (stick.parts.length === 0) {
      toast("Add parts first — paste a list, add a row, or send from Calc.");
      return;
    }
    const gate = sequenceGate("sticks", partCount(stick), settings);
    if (!gate.allow) {
      writeGateNotice("sticks", gate.message);
      toast(gate.message);
      void navigate({ to: "/jobs", hash: "unlock" });
      return;
    }
    const result = sequenceSticks(job, settings, { vault: vaultOffcuts(jobs) });
    setStickSequence({ ...result, leftoversSaved: false });
    if (!settings.pro) patchSettings(markFreeUsedPatch("sticks"));
    if (result.ok) {
      toast(
        result.sticks.length
          ? `${result.sticks.length} stick${result.sticks.length === 1 ? "" : "s"} · ${result.yieldPct}% yield`
          : "Sequenced.",
      );
    }
    if (result.reason) toast(result.reason);
  }

  // by-room is the shop default: finish a room before jumping; pairs stay on one stick when possible.
  const modeHint =
    settings.sticksSequence === "by-room"
      ? "By room — keep groups together and cut longest-first; matched pairs stay on one stick when they fit."
      : settings.sticksSequence === "min-stock"
        ? "Min stock — fewest sticks (rooms may mix). Less handling of extras, more mixed leftovers."
        : "Min handling — prefer full sticks over a pile of shorts; fewer unique lengths to carry.";

  const keepCount = stick.lastSequence ? stickKeepers(stick.lastSequence).length : 0;
  const shareText = stick.lastSequence ? stickProcedureText(stick, stick.lastSequence, fmt) : "";

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-6 pb-8">
      <ToolHeader
        jobName={job.name}
        materialName={stick.name}
        materialMeta={meta}
        onRenameJob={(name) => renameJob(job.id, name)}
        onRenameMaterial={renameStickMaterial}
      />

      <MaterialBar
        items={job.stickMaterials}
        activeId={stick.id}
        onSelect={setActiveStickMaterial}
        onAdd={addStickMaterial}
        addLabel="Add material"
      />

      <StickStockChips
        stocks={stick.stockLengths}
        onQty={setStickStockQty}
        offcutCount={stick.selectedOffcutIds.length}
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
            const on = stick.selectedOffcutIds.includes(off.id);
            const len = off.lengthTicks ?? 0;
            return (
              <li key={off.id}>
                <button
                  type="button"
                  aria-pressed={on}
                  onClick={() => toggleStickOffcut(off.id)}
                  className={cn(
                    "flex min-h-12 w-full items-center justify-between rounded-lg px-3 text-left",
                    on ? "bg-accent text-accent-fg" : "bg-surface text-fg shadow-[var(--shadow-border)]",
                  )}
                >
                  <span className="text-base tabular">
                    {formatInchesFrac(inchesFromTicks(len), 16)}
                  </span>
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

      <StickPartsEditor
        parts={stick.parts}
        onPatch={patchStickPart}
        onDuplicate={duplicateStickPart}
        onRemove={removeStickPart}
        onAdd={addBlankStickPart}
      />

      <StickPaste
        onPaste={(rows) => {
          addStickParts(rows);
          return [];
        }}
      />

      {stick.parts.length > 0 && !stick.lastSequence ? (
        <NextStepBanner
          kind="sticks"
          hasStock={onTruck > 0 || stick.selectedOffcutIds.length > 0}
          onPrimary={() => {
            if (onTruck > 0 || stick.selectedOffcutIds.length > 0) onSequence();
            else toast("Set stock qty on the chips above (or pick vault leftovers), then Sequence.");
          }}
        />
      ) : null}

      <div className="flex flex-col gap-2">
        <ChipGroup<SticksSequence>
          label="Sequence"
          value={settings.sticksSequence}
          onChange={(sticksSequence) => patchSettings({ sticksSequence })}
          columns={3}
          options={[
            { value: "by-room", label: "By room" },
            { value: "min-stock", label: "Min stock" },
            { value: "min-handling", label: "Min handling" },
          ]}
        />
        <p className="text-sm text-muted">{modeHint}</p>
        {stick.lastSequence && stick.lastSequence.mode !== settings.sticksSequence ? (
          <p className="text-sm text-muted">Sequence again to rebuild the plan for this mode.</p>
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
            clearStickParts();
            toast("Parts cleared.");
          }}
        >
          Clear parts
        </Button>
      </div>

      {stick.lastSequence ? (
        <>
          <SaveOffcutsCard
            count={keepCount}
            saved={Boolean(stick.lastSequence.leftoversSaved)}
            gated={!settings.pro}
            onNeedUnlock={needUnlock}
            onSave={() => {
              const n = saveStickSequenceOffcuts();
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
            stickResult={stick.lastSequence}
            precision={settings.precision}
            unit={settings.unitDisplay}
            onStickDone={patchSequenceCut}
          />
          <StickPlan
            result={stick.lastSequence}
            endTrimTicks={stick.endTrimTicks}
            precision={settings.precision}
            unit={settings.unitDisplay}
            onToggleCut={patchSequenceCut}
            onConsumeOffcuts={(ids) => {
              consumeOffcuts(ids);
              toast("Taken out of the vault.");
            }}
          />
        </>
      ) : null}

      <StickMaterialSetup
        material={stick}
        onGrade={(grade) => setStickGrade(stick.id, grade)}
        onKerf={(kerfTicks) => patchStickMaterial(stick.id, { kerfTicks, lastSequence: null })}
        onEndTrim={(endTrimTicks) =>
          patchStickMaterial(stick.id, { endTrimTicks, lastSequence: null })
        }
      />
    </div>
  );
}
