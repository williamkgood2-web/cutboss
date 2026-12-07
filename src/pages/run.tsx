import { Plus, X } from "lucide-react";
import { ChipGroup } from "@/components/chip-group";
import { LengthEdit } from "@/components/length-edit";
import { QtyStepper } from "@/components/qty-stepper";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { formatTicks, formatTicksCompact } from "@/lib/cutboss/format";
import { useCutBoss } from "@/lib/cutboss/store";
import { TICK, TICKS_PER_INCH, ticksFromInches } from "@/lib/cutboss/units";
import { planRun, scribeFiller, type ScribePoint } from "@/lib/run/run";
import { useRun } from "@/lib/run/run-store";
import { cn } from "@/lib/utils";

/** Common box widths, one tap each. Inches; hidden when working in millimetres. */
const QUICK_WIDTHS_IN = [9, 12, 15, 18, 21, 24, 27, 30, 33, 36];

const POINT_LABEL: Record<ScribePoint, string> = { top: "Top", middle: "Middle", bottom: "Bottom" };

function joinWidths(parts: string[]): string {
  if (parts.length <= 1) return parts.join("");
  return `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}`;
}

/**
 * Cabinet run and filler. Top half: wall width minus boxes, with the leftover split across
 * the fillers. Bottom half: size one filler from gap readings at the top, middle and bottom.
 */
export function RunPage() {
  const precision = useCutBoss((s) => s.settings.precision);
  const unit = useCutBoss((s) => s.settings.unitDisplay);
  const fmt = { precision, unit };

  const wallTicks = useRun((s) => s.wallTicks);
  const boxes = useRun((s) => s.boxes);
  const fillers = useRun((s) => s.fillers);
  const scribeIn = useRun((s) => s.scribe);
  const setWall = useRun((s) => s.setWall);
  const addBox = useRun((s) => s.addBox);
  const patchBox = useRun((s) => s.patchBox);
  const removeBox = useRun((s) => s.removeBox);
  const setFillers = useRun((s) => s.setFillers);
  const patchScribe = useRun((s) => s.patchScribe);
  const clearRun = useRun((s) => s.clearRun);
  const clearScribe = useRun((s) => s.clearScribe);

  // Fillers are split on the fraction chosen in Settings (sixteenths by default).
  const plan = planRun({ wallTicks, boxes, fillers }, TICKS_PER_INCH / precision);
  const scribe = scribeFiller(scribeIn);
  const show = (ticks: number) => formatTicks(ticks, fmt);
  const showSmall = (ticks: number) => formatTicksCompact(ticks, fmt);
  const runStarted = wallTicks > 0 || boxes.length > 0;
  const scribeStarted = scribeIn.topTicks > 0 || scribeIn.middleTicks > 0 || scribeIn.bottomTicks > 0;

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-6 pb-8">
      <section className="flex flex-col gap-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-lg font-semibold">Cabinet run</h1>
            <p className="mt-1 text-sm text-muted">
              Wall width minus boxes. What is left is split across your fillers.
            </p>
          </div>
          {runStarted ? (
            <Button type="button" variant="ghost" className="shrink-0 px-3" onClick={clearRun}>
              Clear
            </Button>
          ) : null}
        </div>

        <div className="flex items-center justify-between gap-3">
          <span className="text-base font-medium">Wall width</span>
          <LengthEdit ticks={wallTicks} onCommit={setWall} ariaLabel="wall width" emptyLabel="Tap to enter" />
        </div>

        <div>
          <div className="mb-2 flex items-center justify-between gap-3">
            <h2 className="text-sm font-medium text-muted">Boxes and openings</h2>
            <Button type="button" variant="secondary" className="pl-3 pr-3.5" onClick={() => addBox()}>
              <Plus className="size-4" strokeWidth={2.25} aria-hidden="true" />
              Add box
            </Button>
          </div>

          {unit === "mm" ? null : (
            <div className="mb-3 grid grid-cols-5 gap-1.5" role="group" aria-label="Add a box by width">
              {QUICK_WIDTHS_IN.map((inches) => (
                <button
                  key={inches}
                  type="button"
                  aria-label={`Add a ${inches} inch box`}
                  onClick={() => addBox(ticksFromInches(inches))}
                  className="min-h-11 rounded-md bg-surface text-base font-medium tabular text-fg shadow-[var(--shadow-border)] transition-transform duration-[var(--motion-quick)] ease-[var(--ease-out)] active:scale-[0.96]"
                >
                  {inches}
                </button>
              ))}
            </div>
          )}

          {boxes.length === 0 ? (
            <p className="text-base text-muted">
              {unit === "mm"
                ? "Add each cabinet and appliance opening."
                : "Tap a width for each cabinet and appliance opening, or add a box and type it."}
            </p>
          ) : (
            <ul className="flex flex-col gap-2">
              {boxes.map((box, index) => (
                <li key={box.id} className="flex items-center justify-between gap-2">
                  <LengthEdit
                    ticks={box.widthTicks}
                    onCommit={(widthTicks) => patchBox(box.id, { widthTicks })}
                    ariaLabel={`box ${index + 1} width`}
                    emptyLabel="Width"
                  />
                  <div className="flex items-center gap-1">
                    <QtyStepper
                      value={box.qty}
                      min={1}
                      ariaLabel={`box ${index + 1} quantity`}
                      onChange={(qty) => patchBox(box.id, { qty })}
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={`Remove box ${index + 1}`}
                      onClick={() => removeBox(box.id)}
                    >
                      <X className="size-4" strokeWidth={2.25} aria-hidden="true" />
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="flex items-center justify-between gap-3">
          <span className="text-base font-medium">Fillers</span>
          <QtyStepper value={fillers} min={0} ariaLabel="fillers" onChange={setFillers} />
        </div>

        <div
          role="status"
          aria-live="polite"
          aria-label="Run result"
          className={cn(
            "rounded-xl px-4 py-3 shadow-[var(--shadow-border)]",
            plan.status === "over" ? "bg-danger/15" : "bg-surface",
          )}
        >
          {plan.status === "empty" ? (
            <p className="text-base text-muted">Enter the wall width to see what is left.</p>
          ) : plan.status === "over" ? (
            <>
              <p className="text-sm font-medium text-danger">Does not fit</p>
              <p className="mt-1 font-display text-3xl font-semibold tabular">
                {show(-plan.remainderTicks)} over
              </p>
              <p className="mt-1 text-sm text-muted">
                {plan.boxCount} {plan.boxCount === 1 ? "box" : "boxes"} total {show(plan.boxesTicks)} on a{" "}
                {show(wallTicks)} wall.
              </p>
            </>
          ) : (
            <>
              <p className="text-sm font-medium text-muted">Left over</p>
              <p className="mt-1 font-display text-3xl font-semibold tabular">{show(plan.remainderTicks)}</p>
              <p className="mt-1 text-sm text-muted">
                {plan.boxCount} {plan.boxCount === 1 ? "box" : "boxes"} total {show(plan.boxesTicks)}.
              </p>
              <p className="mt-3 text-base text-fg">
                {plan.remainderTicks === 0
                  ? "Exact fit. No room for a filler."
                  : fillers === 0
                    ? "No fillers set, so that much is open."
                    : plan.even
                      ? plan.fillerTicks.length === 1
                        ? `One filler at ${show(plan.fillerTicks[0]!)}.`
                        : `${plan.fillerTicks.length} fillers at ${show(plan.fillerTicks[0]!)} each.`
                      : `Fillers at ${joinWidths(plan.fillerTicks.map(show))}.`}
              </p>
              {plan.remainderTicks > 0 && fillers > 0 ? (
                <p className="mt-1 text-sm text-muted">
                  Finished widths. A filler against a wall gets ripped wider and scribed: size it below.
                </p>
              ) : null}
            </>
          )}
        </div>
      </section>

      <Separator />

      <section className="flex flex-col gap-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-lg font-semibold">Scribe a filler</h2>
            <p className="mt-1 text-sm text-muted">
              Measure the gap from the box to the wall at the top, middle and bottom.
            </p>
          </div>
          {scribeStarted ? (
            <Button type="button" variant="ghost" className="shrink-0 px-3" onClick={clearScribe}>
              Clear
            </Button>
          ) : null}
        </div>

        {(
          [
            ["top", scribeIn.topTicks, (v: number) => patchScribe({ topTicks: v })],
            ["middle", scribeIn.middleTicks, (v: number) => patchScribe({ middleTicks: v })],
            ["bottom", scribeIn.bottomTicks, (v: number) => patchScribe({ bottomTicks: v })],
          ] as const
        ).map(([point, ticks, commit]) => (
          <div key={point} className="flex items-center justify-between gap-3">
            <span className="text-base font-medium">{POINT_LABEL[point]}</span>
            <LengthEdit
              ticks={ticks}
              onCommit={commit}
              ariaLabel={`gap at the ${point}`}
              emptyLabel={point === "middle" ? "Optional" : "Gap"}
            />
          </div>
        ))}

        <ChipGroup<number>
          label="Leave on for scribing"
          value={scribeIn.allowanceTicks}
          onChange={(allowanceTicks) => patchScribe({ allowanceTicks })}
          columns={4}
          options={[
            { value: 0, label: "0" },
            { value: TICK.eighth, label: "1/8" },
            { value: TICK.quarter, label: "1/4" },
            { value: TICK.half, label: "1/2" },
          ]}
        />

        <div
          role="status"
          aria-live="polite"
          aria-label="Scribe result"
          className="rounded-xl bg-surface px-4 py-3 shadow-[var(--shadow-border)]"
        >
          {!scribe.ready ? (
            <p className="text-base text-muted">Enter the gap at the top and bottom to size the filler.</p>
          ) : (
            <>
              <p className="text-sm font-medium text-muted">Rip the filler to</p>
              <p className="mt-1 font-display text-3xl font-semibold tabular">{show(scribe.ripTicks)}</p>
              <p className="mt-1 text-sm text-muted">
                {scribe.readings.length < 2
                  ? "One reading only. Add another to see how far the wall runs out."
                  : scribe.taperTicks === 0
                    ? "The wall is parallel to the box at these points."
                    : `The wall runs out ${showSmall(scribe.taperTicks)}. Widest at the ${scribe.widestAt}.`}
              </p>
              <ul className="mt-3 flex flex-col gap-1">
                {scribe.readings.map((r) => (
                  <li key={r.point} className="flex items-baseline justify-between gap-3 text-base">
                    <span className="text-muted">{POINT_LABEL[r.point]}</span>
                    <span className="tabular">
                      {show(r.gapTicks)}
                      <span className="text-sm text-muted">
                        {r.takeOffTicks > 0 ? ` · take off ${showSmall(r.takeOffTicks)}` : " · full width"}
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      </section>
    </div>
  );
}
