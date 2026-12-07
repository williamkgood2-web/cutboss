import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { FREE_SEQUENCE_CAP, readGateNotice, clearGateNotice } from "@/lib/cutboss/license";
import { useCutBoss } from "@/lib/cutboss/store";

export function UnlockPanel() {
  const pro = useCutBoss((s) => s.settings.pro);
  const sticksFreeUsed = useCutBoss((s) => s.settings.sticksFreeUsed);
  const sheetsFreeUsed = useCutBoss((s) => s.settings.sheetsFreeUsed);
  const patchSettings = useCutBoss((s) => s.patchSettings);
  const [gateNotice, setGateNotice] = useState<string | null>(null);

  useEffect(() => {
    const notice = readGateNotice();
    if (notice) {
      setGateNotice(notice.message);
      clearGateNotice();
    }
  }, []);

  const freeUsed = sticksFreeUsed || sheetsFreeUsed;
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

      {gateNotice && !pro ? (
        <div
          className="rounded-xl bg-accent/15 px-4 py-3 shadow-[var(--shadow-border)]"
          role="status"
          aria-live="polite"
        >
          <p className="text-sm font-medium text-fg">Free Sequence limit</p>
          <p className="mt-1 text-base text-muted">{gateNotice}</p>
          <p className="mt-2 text-sm text-muted">
            Unlock keeps your cut list and opens unlimited Sequence, vault leftovers, and PDF on
            this device.
          </p>
        </div>
      ) : null}

      {!pro && freeUsed && !gateNotice ? (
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
            Already unlocked on another phone? Export backup there, then Import under Settings on
            this device.
          </p>
        </div>
      ) : null}

      {pro ? (
        <div className="rounded-xl bg-ok/15 px-4 py-3 shadow-[var(--shadow-border)]" role="status">
          <p className="text-base font-medium text-fg">Unlocked on this device</p>
          <p className="mt-1 text-sm text-muted">
            Unlimited Sequence, vault leftovers, and PDF. To move to another phone, Export a backup
            under Settings and Import there.
          </p>
        </div>
      ) : (
        <>
          <ul className="flex flex-col gap-1 text-base text-muted">
            <li>Unlimited Sequence on Sticks and Sheets</li>
            <li>Vault leftovers + PDF print</li>
            <li>One-time unlock on this device</li>
          </ul>
          <Button
            type="button"
            size="lg"
            onClick={() => {
              // TODO(Stripe): replace with Stripe Checkout for $19.99 lifetime.
              // grok.me preview: local pro flag so the full flow can be tested. No charge.
              patchSettings({ pro: true });
            }}
          >
            $19.99 lifetime
          </Button>
          <p className="text-sm text-muted">On this device. No charge in this preview.</p>
        </>
      )}
    </section>
  );
}
