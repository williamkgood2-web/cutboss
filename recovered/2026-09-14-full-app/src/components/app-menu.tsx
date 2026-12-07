import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "@tanstack/react-router";
import { Calculator, FolderOpen, Menu, Ruler, Settings2, Square, X } from "lucide-react";
import { JobsSettings } from "@/components/jobs-settings";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const NAV = [
  { to: "/", label: "Calc", icon: Calculator },
  { to: "/jobs", label: "Jobs", icon: FolderOpen },
  { to: "/sticks", label: "Sticks", icon: Ruler },
  { to: "/sheets", label: "Sheets", icon: Square },
] as const;

/**
 * Bottom-nav menu trigger + upward drawer (settings + section links).
 * Escape and overlay dismiss. No top-header chrome.
 */
export function AppMenu() {
  const [open, setOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const panelId = useId();
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  useEffect(() => {
    if (!open) setSettingsOpen(false);
  }, [open]);

  function close() {
    setOpen(false);
  }

  return (
    <>
      <button
        type="button"
        aria-label={open ? "Close menu" : "Open menu"}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((v) => !v)}
        className={cn(
          "relative flex min-h-14 w-full flex-col items-center justify-center gap-0.5 px-1 text-xs font-medium tracking-wide",
          "transition-colors duration-[var(--motion-quick)] ease-[var(--ease-out)]",
          open ? "text-fg" : "text-muted",
        )}
      >
        {open ? (
          <X className="size-5" strokeWidth={2.25} aria-hidden="true" />
        ) : (
          <Menu className="size-5" strokeWidth={1.75} aria-hidden="true" />
        )}
        <span>Menu</span>
      </button>

      {open
        ? createPortal(
            <>
              <button
                type="button"
                aria-label="Dismiss menu"
                className="fixed inset-0 z-[55] bg-bg/70"
                onClick={close}
              />
              <div
                id={panelId}
                ref={panelRef}
                role="dialog"
                aria-label="App menu"
                className={cn(
                  "fixed inset-x-4 z-[60]",
                  "bottom-[calc(3.75rem+env(safe-area-inset-bottom,0px))]",
                  "max-h-[min(70dvh,36rem)] overflow-y-auto",
                  "rounded-lg bg-surface p-3 shadow-[var(--shadow-border)]",
                )}
              >
                <div className="mb-2 flex items-center justify-between gap-2">
                  <div className="min-w-0 px-1">
                    <p className="font-display text-lg font-semibold tracking-wide text-fg">CutBoss</p>
                    <p className="text-sm text-muted">Cut list. In order.</p>
                  </div>
                  <Button type="button" variant="ghost" className="min-h-11 shrink-0 px-3" onClick={close}>
                    Close
                  </Button>
                </div>
                <nav aria-label="App sections">
                  <ul className="flex flex-col gap-1">
                    {NAV.map((item) => {
                      const Icon = item.icon;
                      return (
                        <li key={item.to}>
                          <Link
                            to={item.to}
                            onClick={close}
                            className="flex min-h-11 items-center gap-3 rounded-md px-3 text-base font-medium text-fg no-underline hover:bg-surface-2"
                          >
                            <Icon className="size-5 text-muted" strokeWidth={1.75} />
                            {item.label}
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                </nav>

                <div className="mt-3 border-t border-border pt-3">
                  <Button
                    type="button"
                    variant="secondary"
                    className="w-full justify-start pl-3"
                    onClick={() => setSettingsOpen((v) => !v)}
                    aria-expanded={settingsOpen}
                  >
                    <Settings2 className="size-4" strokeWidth={2} />
                    Settings
                  </Button>
                  {settingsOpen ? (
                    <div className="mt-3 rounded-md bg-bg px-2 py-2">
                      <p className="mb-2 px-1 text-sm text-muted">
                        Quick settings — one scroll in this menu. Vault, unlock, and full options
                        live on Jobs.
                      </p>
                      <JobsSettings compact />
                      <div className="mt-3 pb-1">
                        <Button asChild variant="secondary" className="w-full">
                          <Link to="/jobs" hash="settings" onClick={close}>
                            Open Jobs settings
                          </Link>
                        </Button>
                      </div>
                    </div>
                  ) : null}
                </div>
              </div>
            </>,
            document.body,
          )
        : null}
    </>
  );
}
