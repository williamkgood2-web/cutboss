import { useEffect, useRef, useState } from "react";
import { formatTicks, lengthPlaceholder } from "@/lib/cutboss/format.ts";
import { parseLengthToTicks } from "@/lib/cutboss/parse-length.ts";
import { useCutBoss } from "@/lib/cutboss/store.ts";
import { cn } from "@/lib/utils";

export function LengthEdit({
  ticks,
  onCommit,
  ariaLabel,
  emptyLabel,
}: {
  ticks: number;
  onCommit: (ticks: number) => void;
  ariaLabel: string;
  emptyLabel?: string;
}) {
  const unit = useCutBoss((s) => s.settings.unitDisplay);
  const precision = useCutBoss((s) => s.settings.precision);
  const shown = ticks > 0 ? formatTicks(ticks, { precision, unit }) : "";
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(shown);
  const ref = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!editing) setDraft(shown);
  }, [shown, editing]);

  useEffect(() => {
    if (editing) {
      ref.current?.focus();
      ref.current?.select();
    }
  }, [editing]);

  function commit() {
    setEditing(false);
    const parsed = parseLengthToTicks(draft, unit);
    if (parsed == null || parsed < 0) {
      setDraft(shown);
      return;
    }
    if (parsed !== ticks) onCommit(parsed);
  }

  if (!editing) {
    return (
      <button
        type="button"
        onClick={() => setEditing(true)}
        aria-label={`Edit ${ariaLabel}`}
        className={cn(
          "min-h-11 min-w-28 rounded-md px-2 text-left text-base tabular",
          "shadow-[var(--shadow-border)]",
          shown ? "text-fg" : "text-faint",
        )}
      >
        {shown || emptyLabel || "Length"}
      </button>
    );
  }

  return (
    <input
      ref={ref}
      value={draft}
      aria-label={ariaLabel}
      placeholder={lengthPlaceholder(unit)}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === "Enter") commit();
        if (e.key === "Escape") {
          setDraft(shown);
          setEditing(false);
        }
      }}
      className="min-h-11 min-w-28 rounded-md bg-surface px-2 text-base text-fg tabular shadow-[var(--shadow-border)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
    />
  );
}
