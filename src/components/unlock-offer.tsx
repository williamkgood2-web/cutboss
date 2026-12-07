import { useEffect } from "react";
import { createPortal } from "react-dom";
import { toast } from "sonner";
import { UnlockPanel } from "@/components/unlock-panel";
import { Button } from "@/components/ui/button";
import { hideUnlockOffer, useUnlockOffer } from "@/lib/unlock-offer";
import { cn } from "@/lib/utils";

/**
 * The unlock offer as a sheet over the current screen. The person stays on their cut list;
 * Escape, "Not now" or a tap outside closes it.
 */
export function UnlockOffer() {
  const open = useUnlockOffer((s) => s.open);
  const reason = useUnlockOffer((s) => s.reason);

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") hideUnlockOffer();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  if (!open) return null;

  return createPortal(
    <>
      <button
        type="button"
        aria-label="Dismiss unlock offer"
        className="fixed inset-0 z-[65] bg-bg/70"
        onClick={hideUnlockOffer}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Unlock"
        className={cn(
          "fixed inset-x-4 z-[70] mx-auto max-w-xl",
          "bottom-[calc(1rem+env(safe-area-inset-bottom,0px))]",
          "max-h-[min(80dvh,40rem)] overflow-y-auto",
          "rounded-lg bg-surface p-4 shadow-[var(--shadow-border)]",
        )}
      >
        <UnlockPanel
          reason={reason}
          onUnlocked={() => {
            hideUnlockOffer();
            toast("Unlocked. Run it again.");
          }}
        />
        <Button type="button" variant="ghost" className="mt-2 w-full" onClick={hideUnlockOffer}>
          Not now
        </Button>
      </div>
    </>,
    document.body,
  );
}
