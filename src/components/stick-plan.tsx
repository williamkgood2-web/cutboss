import { Check } from "lucide-react";
import { EmptyPanel } from "@/components/empty-panel";
import { StockOrigin } from "@/components/stock-origin";
import { Button } from "@/components/ui/button";
import {
  formatStickStockLabel,
  formatTicks,
  formatTicksCompact,
} from "@/lib/cutboss/format.ts";
import { formatCutProgress, stickCutProgress } from "@/lib/cutboss/progress.ts";
import { stickTruckList } from "@/lib/cutboss/truck.ts";
import type {
  Precision,
  SequencedStick,
  StickSequenceResult,
  UnitDisplay,
} from "@/lib/cutboss/types.ts";
import { cn } from "@/lib/utils";

function StickMap({
  stick,
  endTrimTicks,
  onToggle,
}: {
  stick: SequencedStick;
  endTrimTicks: number;
  onToggle: (cutId: string, done: boolean) => void;
}) {
  const trim = stick.source === "stock" ? endTrimTicks : 0;
  return (
    <div
      className="flex h-12 w-full overflow-hidden rounded-md bg-surface-2"
      aria-hidden="true"
    >
      {trim > 0 ? (
        <div className="min-w-1 bg-surface" style={{ flexGrow: trim, flexBasis: 0 }} />
      ) : null}
      {stick.cuts.map((cut, i) => (
        <div key={cut.id} className="flex min-w-0" style={{ flexGrow: cut.lengthTicks, flexBasis: 0 }}>
          {i > 0 ? <div className="w-1 shrink-0 bg-bg" /> : null}
          <button
            type="button"
            onClick={() => onToggle(cut.id, !cut.done)}
            title={cut.label}
            className={cn(
              "min-w-0 flex-1 truncate px-1 text-left text-xs font-medium",
              cut.done ? "bg-ok/80 text-bg" : "bg-accent/90 text-accent-fg",
            )}
          >
            {cut.label}
          </button>
        </div>
      ))}
      {stick.leftoverTicks > 0 ? (
        <div
          className="cb-hatch min-w-2"
          style={{ flexGrow: stick.leftoverTicks, flexBasis: 0 }}
          title={stick.leftoverTag}
        />
      ) : null}
      {trim > 0 ? (
        <div className="min-w-1 bg-surface" style={{ flexGrow: trim, flexBasis: 0 }} />
      ) : null}
    </div>
  );
}

export function StickPlan({
  result,
  endTrimTicks,
  precision,
  unit,
  onToggleCut,
  onConsumeOffcuts,
}: {
  result: StickSequenceResult;
  endTrimTicks: number;
  precision: Precision;
  unit: UnitDisplay;
  onToggleCut: (stickId: string, cutId: string, done: boolean) => void;
  onConsumeOffcuts: (ids: string[]) => void;
}) {
  const fmt = { precision, unit };
  const progress = stickCutProgress(result);
  const fromTruck = stickTruckList(result.sticks);

  const emptyPlan =
    !result.ok && result.sticks.length === 0 && result.unplaced.length === 0 && result.buy.length === 0;

  if (emptyPlan) {
    return (
      <EmptyPanel
        title="Add parts first"
        body={result.reason ?? "Paste a list, add a row, or send a length from Calc — then Sequence."}
      />
    );
  }

  return (
    <section className="flex flex-col gap-5">
      <div>
        <h2 className="text-lg font-semibold">Cut list</h2>
        <p className="mt-1 text-sm text-muted">
          Yield {result.yieldPct}%
          {" · "}
          leftover {formatTicksCompact(result.leftoverTicks, fmt)}
          {progress.total ? ` · ${formatCutProgress(progress)}` : ""}
        </p>
      </div>

      {result.unplaced.map((u) => (
        <p key={`${u.partId}-${u.lengthTicks}`} className="text-base text-danger" role="status">
          {u.message}
        </p>
      ))}

      {result.reason && result.ok ? (
        <p className="text-base text-muted" role="status">
          {result.reason}
        </p>
      ) : null}

      <div className="rounded-lg bg-surface px-3 py-3 shadow-[var(--shadow-border)]">
        {fromTruck.length > 0 ? (
          <>
            <h3 className="text-sm font-medium text-muted">From the truck</h3>
            <ul className="mb-3 mt-1 flex flex-col gap-1">
              {fromTruck.map((line) => (
                <li key={line.lengthTicks} className="text-base tabular">
                  {line.qty} × {formatStickStockLabel(line.lengthTicks)}
                </li>
              ))}
            </ul>
          </>
        ) : null}
        <h3 className="text-sm font-medium text-muted">Buy</h3>
        {result.buy.length === 0 ? (
          <p className="mt-1 text-base">
            {result.sticks.some((s) => s.source === "stock")
              ? "None — already on the truck."
              : "None."}
          </p>
        ) : (
          <ul className="mt-1 flex flex-col gap-1">
            {result.buy.map((line) => (
              <li key={line.lengthTicks} className="text-base tabular">
                {line.qty} × {formatStickStockLabel(line.lengthTicks)}
              </li>
            ))}
          </ul>
        )}
      </div>

      {result.usedOffcutIds.length > 0 ? (
        <div className="flex flex-col gap-2 rounded-lg bg-surface px-3 py-3 shadow-[var(--shadow-border)]">
          <p className="text-base">
            This run used {result.usedOffcutIds.length} leftover
            {result.usedOffcutIds.length === 1 ? "" : "s"} from the vault. Remove{" "}
            {result.usedOffcutIds.length === 1 ? "it" : "them"} after you cut?
          </p>
          <Button type="button" variant="secondary" onClick={() => onConsumeOffcuts(result.usedOffcutIds)}>
            Take out of vault
          </Button>
        </div>
      ) : null}

      <ol className="flex flex-col gap-6">
        {result.sticks.map((stick) => (
          <li key={stick.id} className="flex flex-col gap-3">
            <div>
              <h3 className="text-base font-semibold">
                Stick {stick.index}
                {" · "}
                {stick.stockLabel}
                <StockOrigin item={stick} className="ml-2" />
              </h3>
              <p className="text-sm text-muted tabular">
                {formatTicks(stick.stockLengthTicks, fmt)}
                {stick.mixedRooms ? " · rooms mixed" : ""}
              </p>
            </div>
            <StickMap
              stick={stick}
              endTrimTicks={endTrimTicks}
              onToggle={(cutId, done) => onToggleCut(stick.id, cutId, done)}
            />
            <ol className="flex flex-col gap-1">
              {stick.cuts.map((cut, i) => (
                <li key={cut.id}>
                  <button
                    type="button"
                    onClick={() => onToggleCut(stick.id, cut.id, !cut.done)}
                    className={cn(
                      "flex min-h-12 w-full items-center gap-3 rounded-lg px-2 text-left",
                      cut.done ? "bg-surface-2 text-muted" : "bg-surface text-fg shadow-[var(--shadow-border)]",
                    )}
                  >
                    <span
                      className={cn(
                        "flex size-11 shrink-0 items-center justify-center rounded-md",
                        cut.done ? "bg-ok text-bg" : "bg-surface-2 text-faint",
                      )}
                    >
                      {cut.done ? <Check className="size-5" strokeWidth={2.5} /> : i + 1}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-base font-medium">{cut.label}</span>
                      <span className="block text-sm tabular text-muted">
                        {formatTicksCompact(cut.lengthTicks, fmt)}
                        {" · from "}
                        {formatTicksCompact(cut.fromLeftTicks, fmt)}
                        {cut.group ? ` · ${cut.group}` : ""}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ol>
            {stick.leftoverTicks > 0 ? (
              <p className="px-2 text-sm text-muted">
                Leftover {formatTicksCompact(stick.leftoverTicks, fmt)}
                {" · "}
                {stick.leftoverKeep ? "Keep" : "Scrap"}
                {stick.leftoverTag ? ` · ${stick.leftoverTag}` : ""}
              </p>
            ) : (
              <p className="px-2 text-sm text-muted">No leftover</p>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}
