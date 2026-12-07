import { Button } from "@/components/ui/button";

/** Guided CTA after cut-list paste / parts entry (Will 2026-09-11). */
export function NextStepBanner({
  kind,
  hasStock,
  onPrimary,
}: {
  kind: "sticks" | "sheets";
  hasStock: boolean;
  onPrimary: () => void;
}) {
  const stockLabel = kind === "sticks" ? "stock on the truck" : "sheet stock qty";
  const primaryLabel = hasStock ? "Sequence cut list" : `Set ${stockLabel}, then Sequence`;
  const body = hasStock
    ? "Parts are loaded. Tap Sequence to optimize materials and build the cut plan."
    : `Parts are loaded. Set ${stockLabel} (chips above), then Sequence to optimize.`;

  return (
    <section
      className="rounded-xl bg-accent/15 px-4 py-4 shadow-[var(--shadow-border)]"
      aria-live="polite"
    >
      <p className="text-sm font-medium text-fg">Next step</p>
      <p className="mt-1 text-base text-muted">{body}</p>
      <Button type="button" size="lg" className="mt-3 w-full" onClick={onPrimary}>
        {primaryLabel}
      </Button>
    </section>
  );
}
