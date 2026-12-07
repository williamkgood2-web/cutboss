import { useEffect, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { AddOffcutForm } from "@/components/add-offcut";
import { EmptyPanel } from "@/components/empty-panel";
import { InlineEdit } from "@/components/inline-edit";
import { JobsSettings } from "@/components/jobs-settings";
import { ShareActions } from "@/components/share-actions";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { VaultList } from "@/components/vault-list";
import { formatShortDate, formatTicksCompact } from "@/lib/cutboss/format";
import { formatCutProgress, jobCutProgress } from "@/lib/cutboss/progress";
import { jobPrintHtml, jobShareText } from "@/lib/cutboss/share-text";
import { partCount, vaultOffcuts } from "@/lib/cutboss/select";
import { useCutBoss } from "@/lib/cutboss/store";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_app/jobs")({
  component: JobsPage,
  head: () => ({ meta: [{ title: "CutBoss" }] }),
});

function JobsPage() {
  const jobs = useCutBoss((s) => s.jobs);
  const activeJobId = useCutBoss((s) => s.activeJobId);
  const settings = useCutBoss((s) => s.settings);
  const setActiveJob = useCutBoss((s) => s.setActiveJob);
  const addJob = useCutBoss((s) => s.addJob);
  const renameJob = useCutBoss((s) => s.renameJob);
  const setJobNotes = useCutBoss((s) => s.setJobNotes);
  const deleteJob = useCutBoss((s) => s.deleteJob);
  const navigate = useNavigate();
  const [addOpen, setAddOpen] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<{
    id: string;
    name: string;
    last: boolean;
  } | null>(null);

  // Sequence → Unlock (/jobs#unlock) or menu → Settings (/jobs#settings).
  useEffect(() => {
    if (typeof window === "undefined") return;
    const hash = window.location.hash;
    const id = hash === "#unlock" ? "unlock" : hash === "#settings" ? "settings" : null;
    if (!id) return;
    const t = window.setTimeout(() => {
      document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 50);
    return () => window.clearTimeout(t);
  }, []);

  const activeJob = jobs.find((j) => j.id === activeJobId) ?? jobs[0]!;
  const offcuts = vaultOffcuts(jobs);
  const fmt = { precision: settings.precision, unit: settings.unitDisplay };
  const shareText = jobShareText(activeJob, fmt);
  const gated = !settings.pro;

  function needUnlock() {
    toast("Unlock for unlimited sequence + vault + PDF.");
    document.getElementById("unlock")?.scrollIntoView({ behavior: "smooth" });
  }

  return (
    <div className="flex flex-col gap-8 pb-4">
      <section>
        <div className="mb-3 flex items-center justify-between gap-3">
          <h1 className="text-lg font-semibold">Jobs</h1>
          <Button type="button" variant="secondary" onClick={() => addJob()} className="pl-3 pr-3.5">
            <Plus className="size-4" strokeWidth={2.25} />
            New job
          </Button>
        </div>
        <ul className="flex flex-col gap-2">
          {jobs.map((job) => {
            const active = job.id === activeJobId;
            const stickParts = job.stickMaterials.reduce((n, m) => n + partCount(m), 0);
            const sheetParts = job.sheetMaterials.reduce((n, m) => n + partCount(m), 0);
            const progress = formatCutProgress(jobCutProgress(job));
            return (
              <li
                key={job.id}
                className={cn(
                  "flex flex-col gap-2 rounded-lg px-3 py-3",
                  active ? "bg-surface shadow-[var(--shadow-border)]" : "bg-transparent",
                )}
              >
                <div className="flex items-start gap-2">
                  <div className="min-w-0 flex-1">
                    <InlineEdit
                      value={job.name}
                      onCommit={(name) => renameJob(job.id, name)}
                      ariaLabel="job name"
                      className="w-full text-base font-medium"
                    />
                    <p className="px-1 text-sm text-muted">
                      {formatShortDate(job.updatedAt || job.createdAt)}
                      {" · "}
                      {stickParts} stick
                      {" · "}
                      {sheetParts} sheet
                    </p>
                    {progress ? <p className="px-1 text-sm text-muted">{progress}</p> : null}
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    className="shrink-0 gap-1.5 px-2 text-sm text-muted"
                    aria-label={
                      jobs.length <= 1
                        ? `Delete & start fresh — ${job.name}`
                        : `Delete job ${job.name}`
                    }
                    onClick={() => {
                      setPendingDelete({
                        id: job.id,
                        name: job.name,
                        last: jobs.length <= 1,
                      });
                    }}
                  >
                    <Trash2 className="size-4" />
                    {jobs.length <= 1 ? "Delete & start fresh" : "Delete job"}
                  </Button>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <Button
                    type="button"
                    variant={active ? "default" : "secondary"}
                    onClick={() => setActiveJob(job.id)}
                  >
                    {active ? "Active" : "Open"}
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => {
                      setActiveJob(job.id);
                      void navigate({ to: "/sticks" });
                    }}
                  >
                    Sticks
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => {
                      setActiveJob(job.id);
                      void navigate({ to: "/sheets" });
                    }}
                  >
                    Sheets
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>

        <label className="mt-4 block text-sm font-medium text-muted" htmlFor="job-notes">
          Notes
        </label>
        <textarea
          id="job-notes"
          value={activeJob.notes}
          onChange={(e) => setJobNotes(activeJob.id, e.target.value)}
          placeholder="Site notes for this job"
          rows={3}
          className="mt-1 w-full rounded-md bg-surface px-3 py-2 text-base text-fg shadow-[var(--shadow-border)] placeholder:text-faint focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        />

        {shareText.includes("STICK") || shareText.includes("SHEET") ? (
          <div className="mt-3">
            <ShareActions
              title={`CutBoss · ${activeJob.name}`}
              text={shareText}
              printHtml={jobPrintHtml(activeJob, fmt)}
              canPrint={settings.pro}
              onNeedUnlock={needUnlock}
            />
          </div>
        ) : null}
      </section>

      <Separator />

      <section>
        <div className="mb-1 flex items-center justify-between gap-3">
          <h2 className="text-lg font-semibold">Vault</h2>
          <Button
            type="button"
            variant="secondary"
            onClick={() => {
              if (gated) {
                needUnlock();
                return;
              }
              setAddOpen((v) => !v);
            }}
            className="pl-3 pr-3.5"
          >
            <Plus className="size-4" strokeWidth={2.25} />
            Add leftover
          </Button>
        </div>
        <p className="text-sm text-muted">
          Keep sticks ≥ {formatTicksCompact(settings.leftoverKeepStickTicks, fmt)}. Sheets if both sides ≥{" "}
          {formatTicksCompact(settings.leftoverKeepSheetTicks, fmt)}.
        </p>
        {addOpen ? (
          <div className="mt-3">
            <AddOffcutForm
              gated={gated}
              onNeedUnlock={needUnlock}
              onAdded={() => {
                setAddOpen(false);
                toast("In the vault.");
              }}
            />
          </div>
        ) : null}
        {offcuts.length === 0 ? (
          <EmptyPanel
            title="Vault is empty"
            body="After a sequence, leftovers that pass the keep threshold are offered here. One tap."
          />
        ) : (
          <div className="mt-3">
            <VaultList items={offcuts} gated={gated} onNeedUnlock={needUnlock} />
          </div>
        )}
      </section>

      <Separator />

      <div id="settings">
        <JobsSettings />
      </div>

      <ConfirmDialog
        open={pendingDelete !== null}
        onOpenChange={(open) => {
          if (!open) setPendingDelete(null);
        }}
        title={
          pendingDelete?.last
            ? "Delete & start fresh?"
            : "Delete job?"
        }
        description={
          pendingDelete
            ? pendingDelete.last
              ? `Delete "${pendingDelete.name}" and start fresh with an empty job?`
              : `Delete job "${pendingDelete.name}"? This cannot be undone.`
            : ""
        }
        confirmLabel={pendingDelete?.last ? "Delete & start fresh" : "Delete"}
        cancelLabel="Cancel"
        onConfirm={() => {
          if (!pendingDelete) return;
          const { id, last } = pendingDelete;
          setPendingDelete(null);
          deleteJob(id);
          toast(last ? "Started fresh." : "Job deleted.");
        }}
      />
    </div>
  );
}
