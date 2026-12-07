import type { ReactNode } from "react";
import { Check } from "lucide-react";
import { EmptyPanel } from "@/components/empty-panel";
import { StockOrigin } from "@/components/stock-origin";
import { Button } from "@/components/ui/button";
import { formatRect, formatSheetChip, formatTicksCompact } from "@/lib/cutboss/format.ts";
import { formatCutProgress, sheetCutProgress } from "@/lib/cutboss/progress.ts";
import { sheetTruckList } from "@/lib/cutboss/truck.ts";
import type {
  Precision,
  SequencedSheet,
  SequencedStrip,
  SheetSequenceResult,
  UnitDisplay,
} from "@/lib/cutboss/types.ts";
import { cn } from "@/lib/utils";

function leftoverLine(
  widthTicks: number,
  lengthTicks: number,
  keep: boolean,
  fmt: { precision: Precision; unit: UnitDisplay },
) {
  return `${formatRect(widthTicks, lengthTicks, fmt)}  ${keep ? "KEEP" : "SCRAP"}`;
}

function SheetMap({ sheet }: { sheet: SequencedSheet }) {
  return (
    <div className="flex h-56 w-full flex-col overflow-hidden rounded-md bg-surface-2" aria-hidden="true">
      {sheet.strips.map((st, i) => (
        <div key={st.id} className="flex min-h-0 w-full flex-col" style={{ flexGrow: st.widthTicks, flexBasis: 0 }}>
          {i > 0 ? <div className="h-1 w-full shrink-0 bg-bg" /> : null}
          <div className="flex min-h-0 min-w-0 flex-1">
            {st.cuts.map((cut, ci) => (
              <div
                key={cut.id}
                className="flex min-w-0"
                style={{ flexGrow: cut.alongTicks, flexBasis: 0 }}
              >
                {ci > 0 ? <div className="w-1 shrink-0 bg-bg" /> : null}
                <div
                  className={cn(
                    "min-w-0 flex-1 truncate px-1 text-left text-xs font-medium leading-none",
                    cut.done ? "bg-ok/80 text-bg" : "bg-accent/90 text-accent-fg",
                  )}
                  title={cut.label}
                >
                  {cut.label}
                </div>
              </div>
            ))}
            {st.leftover && st.leftover.widthTicks > 0 ? (
              <div
                className="cb-hatch min-w-2"
                style={{ flexGrow: st.leftover.widthTicks, flexBasis: 0 }}
                title={st.leftover.tag}
              />
            ) : null}
          </div>
        </div>
      ))}
      {sheet.leftoverBand && sheet.leftoverBand.widthTicks > 0 ? (
        <div
          className="cb-hatch min-h-2 w-full"
          style={{ flexGrow: Math.max(sheet.leftoverBand.widthTicks, 8), flexBasis: 0 }}
          title={sheet.leftoverBand.tag}
        />
      ) : null}
    </div>
  );
}

function CutCheck({
  done,
  label,
  onToggle,
  indent,
}: {
  done: boolean;
  label: ReactNode;
  onToggle: () => void;
  indent?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      className={cn(
        "flex min-h-12 w-full items-center gap-3 rounded-lg px-2 text-left",
        indent && "pl-6",
        done ? "bg-surface-2 text-muted" : "bg-surface text-fg shadow-[var(--shadow-border)]",
      )}
    >
      <span
        className={cn(
          "flex size-11 shrink-0 items-center justify-center rounded-md",
          done ? "bg-ok text-bg" : "bg-surface-2 text-faint",
        )}
      >
        {done ? <Check className="size-5" strokeWidth={2.5} /> : null}
      </span>
      <span className="min-w-0 flex-1 text-base">{label}</span>
    </button>
  );
}

function StripProcedure({
  sheet,
  strip,
  fmt,
  onToggleRip,
  onToggleCut,
  crosscutFirst = false,
}: {
  sheet: SequencedSheet;
  strip: SequencedStrip;
  fmt: { precision: Precision; unit: UnitDisplay };
  onToggleRip: () => void;
  onToggleCut: (cutId: string, done: boolean) => void;
  /** Order blanking/crosscuts before the rip checkbox (crosscut-first mode). */
  crosscutFirst?: boolean;
}) {
  const ripCheck = (
    <CutCheck
      done={strip.ripDone}
      onToggle={onToggleRip}
      label={
        <span className="tabular">
          <span className="font-semibold">RIP {strip.index}</span>
          {"  "}
          {formatTicksCompact(strip.widthTicks, fmt)}
          {strip.offFactoryEdge ? "  off factory long edge" : ""}
        </span>
      }
    />
  );
  const cutChecks = strip.cuts.map((cut, i) => (
    <CutCheck
      key={cut.id}
      indent={!crosscutFirst}
      done={cut.done}
      onToggle={() => onToggleCut(cut.id, !cut.done)}
      label={
        <span className="flex min-w-0 items-baseline justify-between gap-3">
          <span className="truncate">
            {crosscutFirst ? (
              <>
                <span className="font-semibold">X{i + 1}</span>
                {"  "}
                {cut.label}
              </>
            ) : (
              <>
                X{i + 1}  {cut.label}
              </>
            )}
          </span>
          <span className="shrink-0 tabular text-muted">{formatTicksCompact(cut.alongTicks, fmt)}</span>
        </span>
      }
    />
  ));
  return (
    <li className="flex flex-col gap-1">
      {crosscutFirst ? (
        <>
          {cutChecks}
          {ripCheck}
        </>
      ) : (
        <>
          {ripCheck}
          {cutChecks}
        </>
      )}
      {strip.leftover ? (
        <p className="px-2 pl-16 text-sm text-muted tabular">
          leftover strip  {leftoverLine(strip.leftover.widthTicks, strip.leftover.lengthTicks, strip.leftover.keep, fmt)}
        </p>
      ) : null}
      <span className="sr-only">{sheet.stockLabel}</span>
    </li>
  );
}

export function SheetPlan({
  result,
  thicknessLabel,
  materialName,
  precision,
  unit,
  onToggleRip,
  onToggleCut,
  onConsumeOffcuts,
}: {
  result: SheetSequenceResult;
  thicknessLabel: string;
  materialName: string;
  precision: Precision;
  unit: UnitDisplay;
  onToggleRip: (sheetId: string, stripId: string, done: boolean) => void;
  onToggleCut: (sheetId: string, stripId: string, cutId: string, done: boolean) => void;
  onConsumeOffcuts: (ids: string[]) => void;
}) {
  const fmt = { precision, unit };
  const byRip = result.mode === "by-rip-width";
  const crosscutFirst = result.mode === "crosscut-first";
  const progress = sheetCutProgress(result);
  const widths: number[] = [];
  for (const sh of result.sheets) {
    for (const st of sh.strips) {
      if (!widths.includes(st.widthTicks)) widths.push(st.widthTicks);
    }
  }

  const fromTruck = sheetTruckList(result.sheets);

  const emptyPlan =
    !result.ok && result.sheets.length === 0 && result.unplaced.length === 0 && result.buy.length === 0;

  if (emptyPlan) {
    return (
      <EmptyPanel
        title="Add parts first"
        body={result.reason ?? "Paste a list, add a row, or send a size from Calc — then Sequence."}
      />
    );
  }

  return (
    <section className="flex flex-col gap-5">
      <div>
        <h2 className="text-lg font-semibold">Cut list</h2>
        <p className="mt-1 text-sm text-muted">
          Yield {result.yieldPct}%
          {progress.total ? ` · ${formatCutProgress(progress)}` : ""}
          {result.altSheetCount != null && result.altMode
            ? ` · ${result.mode} ${result.sheets.length}, ${result.altMode} ${result.altSheetCount}`
            : ""}
        </p>
      </div>

      {result.unplaced.map((u) => (
        <p key={`${u.partId}-${u.widthTicks}-${u.lengthTicks}`} className="text-base text-danger" role="status">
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
                <li key={`${line.widthTicks}x${line.lengthTicks}`} className="text-base tabular">
                  {line.qty} × {formatSheetChip(line.widthTicks, line.lengthTicks)}
                </li>
              ))}
            </ul>
          </>
        ) : null}
        <h3 className="text-sm font-medium text-muted">Buy</h3>
        {result.buy.length === 0 ? (
          <p className="mt-1 text-base">
            {result.sheets.some((s) => s.source === "stock")
              ? "None — already on the truck."
              : "None."}
          </p>
        ) : (
          <ul className="mt-1 flex flex-col gap-1">
            {result.buy.map((line) => (
              <li key={`${line.widthTicks}x${line.lengthTicks}`} className="text-base tabular">
                {line.qty} × {formatSheetChip(line.widthTicks, line.lengthTicks)}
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

      {/* Diagrams first — shop reads the map, then walks the steps. */}
      <div className="flex flex-col gap-3">
        <h3 className="text-base font-semibold">Sheet maps</h3>
        {result.sheets.map((sheet) => (
          <div key={`map-${sheet.id}`} className="flex flex-col gap-2">
            <h4 className="text-sm font-medium text-muted">
              Sheet {sheet.index} · {formatSheetChip(sheet.widthTicks, sheet.lengthTicks)}
              {sheet.source === "offcut" ? " · Offcut" : ""}
              <StockOrigin item={sheet} className="ml-2" />
            </h4>
            {sheet.ripNote ? <p className="text-sm text-muted">{sheet.ripNote}</p> : null}
            <SheetMap sheet={sheet} />
          </div>
        ))}
      </div>

      {byRip ? (
        <ol className="flex flex-col gap-8">
          {widths.map((w) => {
            const items = result.sheets.flatMap((sh) =>
              sh.strips.filter((st) => st.widthTicks === w).map((st) => ({ sh, st })),
            );
            return (
              <li key={w} className="flex flex-col gap-3">
                <h3 className="text-base font-semibold">ALL {formatTicksCompact(w, fmt)} RIPS</h3>
                <ol className="flex flex-col gap-1">
                  {items.map(({ sh, st }) => (
                    <li key={st.id}>
                      <CutCheck
                        done={st.ripDone}
                        onToggle={() => onToggleRip(sh.id, st.id, !st.ripDone)}
                        label={
                          <span className="tabular">
                            Sheet {sh.index} · RIP {st.index}
                            {st.offFactoryEdge ? "  off factory long edge" : ""}
                          </span>
                        }
                      />
                    </li>
                  ))}
                </ol>
                <h3 className="text-base font-semibold">CROSSCUT those strips</h3>
                <ol className="flex flex-col gap-1">
                  {items.flatMap(({ sh, st }) =>
                    st.cuts.map((cut, i) => (
                      <li key={cut.id}>
                        <CutCheck
                          done={cut.done}
                          onToggle={() => onToggleCut(sh.id, st.id, cut.id, !cut.done)}
                          label={
                            <span className="flex min-w-0 items-baseline justify-between gap-3">
                              <span className="truncate">
                                Sheet {sh.index} · X{i + 1}  {cut.label}
                              </span>
                              <span className="shrink-0 tabular text-muted">
                                {formatTicksCompact(cut.alongTicks, fmt)}
                              </span>
                            </span>
                          }
                        />
                      </li>
                    )),
                  )}
                </ol>
              </li>
            );
          })}
        </ol>
      ) : (
        <ol className="flex flex-col gap-8">
          {result.sheets.map((sheet) => (
            <li key={sheet.id} className="flex flex-col gap-3">
              <div>
                <h3 className="text-base font-semibold">
                  SHEET {sheet.index} — {thicknessLabel} {materialName.replace(thicknessLabel, "").trim()}{" "}
                  {sheet.stockLabel}
                  <StockOrigin item={sheet} className="ml-2" />
                </h3>
                {crosscutFirst ? (
                  <p className="text-sm text-muted">
                    Crosscut blanks first, then rip — safer solo on a contractor TS / weak outfeed.
                  </p>
                ) : null}
                {sheet.source === "offcut" ? (
                  <p className="text-sm text-muted">Offcut</p>
                ) : null}
              </div>
              <ol className="flex flex-col gap-2">
                {sheet.strips.map((st) => (
                  <StripProcedure
                    key={st.id}
                    sheet={sheet}
                    strip={st}
                    fmt={fmt}
                    crosscutFirst={crosscutFirst}
                    onToggleRip={() => onToggleRip(sheet.id, st.id, !st.ripDone)}
                    onToggleCut={(cutId, done) => onToggleCut(sheet.id, st.id, cutId, done)}
                  />
                ))}
              </ol>
              {sheet.leftoverBand ? (
                <p className="px-2 text-sm text-muted tabular">
                  leftover band  {leftoverLine(sheet.leftoverBand.widthTicks, sheet.leftoverBand.lengthTicks, sheet.leftoverBand.keep, fmt)}
                </p>
              ) : null}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
