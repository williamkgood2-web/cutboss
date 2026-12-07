import { Button } from "@/components/ui/button";
import { FREE_SEQUENCE_CAP } from "@/lib/cutboss/license";
import { useCutBoss } from "@/lib/cutboss/store";

/**
 * The unlock offer. Shown at the bottom of Settings, and on top of Sticks, Sheets or Jobs
 * when the free limit is reached (`reason` says why, `onUnlocked` closes that sheet).
 *
 * Payment is NOT connected yet. The button sets the unlock on this device and makes no
 * charge, so the whole flow can be tried. Connect a checkout before selling.
 */
export function UnlockPanel({
  reason = null,
  onUnlocked,
}: {
  reason?: string | null;
  onUnlocked?: () => void;
} = {}) {
  const pro = useCutBoss((s) => s.settings.pro);
  const sticksFreeUsed = useCutBoss((s) => s.settings.sticksFreeUsed);
  const sheetsFreeUsed = useCutBoss((s) => s.settings.sheetsFreeUsed);
  const patchSettings = useCutBoss((s) => s.patchSettings);

  const freeUsedLabel =
    sticksFreeUsed && sheetsFreeUsed
      ? "Sticks and Sheets"
      : sticksFreeUsed
        ? "Sticks"
        : sheetsFreeUsed
          ? "Sheets"
          : null;

  return (
    <section id="unlock" className="flex flex-col gap-3">
      <div>
        <h2 className="text-lg font-semibold">Unlock</h2>
        <p className="mt-1 text-sm text-muted">
          Calc is free. First Sequence per job type (Sticks or Sheets) is free up to{" "}
          {FREE_SEQUENCE_CAP} parts.
        </p>
      </div>

      {reason && !pro ? (
        <div
          className="rounded-xl bg-accent/15 px-4 py-3 shadow-[var(--shadow-border)]"
          role="status"
          aria-live="polite"
        >
          <p className="text-base text-fg">{reason}</p>
          <p className="mt-2 text-sm text-muted">Your cut list stays exactly as it is.</p>
        </div>
      ) : null}

      {!pro && freeUsedLabel && !reason ? (
        <div
          className="rounded-xl bg-surface-2 px-4 py-3 shadow-[var(--shadow-border)]"
          role="status"
        >
          <p className="text-sm font-medium text-fg">Free Sequence already used</p>
          <p className="mt-1 text-base text-muted">
            You already ran the free {freeUsedLabel} Sequence on this device. Unlock for unlimited
            Sequence, vault leftovers, and PDF — same cut list stays.
          </p>
          <p className="mt-2 text-sm text-muted">
            Already unlocked on another phone? Export a backup there, then Import it here.
          </p>
        </div>
      ) : null}

      {pro ? (
        <div className="rounded-xl bg-ok/15 px-4 py-3 shadow-[var(--shadow-border)]" role="status">
          <p className="text-base font-medium text-fg">Unlocked on this device</p>
          <p className="mt-1 text-sm text-muted">
            Unlimited Sequence, vault leftovers, and PDF. To move to another phone, Export a backup
            and Import it there.
          </p>
        </div>
      ) : (
        <>
          <ul className="flex flex-col gap-1 text-base text-muted">
            <li>Unlimited Sequence on Sticks and Sheets</li>
            <li>Vault leftovers + PDF print</li>
            <li>One-time unlock on this device. No subscription.</li>
          </ul>
          <Button
            type="button"
            size="lg"
            onClick={() => {
              // Payment is not connected: this sets the unlock locally and charges nothing.
              patchSettings({ pro: true });
              onUnlocked?.();
            }}
          >
            $19.99 lifetime
          </Button>
          <p className="text-sm text-muted">Preview build: this unlocks without a charge.</p>
        </>
      )}
    </section>
  );
}
