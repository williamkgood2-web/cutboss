import * as AlertDialog from "@radix-ui/react-alert-dialog";
import { Button } from "@/components/ui/button";

/** In-app confirm (focus trap + Escape = Cancel). No window.confirm. */
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel = "Delete",
  cancelLabel = "Cancel",
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  onConfirm: () => void;
}) {
  return (
    <AlertDialog.Root open={open} onOpenChange={onOpenChange}>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="fixed inset-0 z-[80] bg-bg/70" />
        <AlertDialog.Content
          className="fixed left-1/2 top-1/2 z-[90] w-[min(100%-2rem,22rem)] -translate-x-1/2 -translate-y-1/2 rounded-lg bg-surface p-4 text-fg shadow-[var(--shadow-border)] focus:outline-none"
          onOpenAutoFocus={(e) => {
            // Prefer Cancel for safer default focus (destructive confirm)
            const cancel = (e.currentTarget as HTMLElement).querySelector<HTMLElement>(
              "[data-confirm-cancel]",
            );
            if (cancel) {
              e.preventDefault();
              cancel.focus();
            }
          }}
        >
          <AlertDialog.Title className="text-base font-semibold">{title}</AlertDialog.Title>
          <AlertDialog.Description className="mt-2 text-sm text-muted">
            {description}
          </AlertDialog.Description>
          <div className="mt-4 flex justify-end gap-2">
            <AlertDialog.Cancel asChild>
              <Button type="button" variant="secondary" data-confirm-cancel>
                {cancelLabel}
              </Button>
            </AlertDialog.Cancel>
            <AlertDialog.Action asChild>
              <Button
                type="button"
                variant="danger"
                onClick={() => {
                  onConfirm();
                }}
              >
                {confirmLabel}
              </Button>
            </AlertDialog.Action>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
