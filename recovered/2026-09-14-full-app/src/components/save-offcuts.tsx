import { Button } from "@/components/ui/button";

export function SaveOffcutsCard({
  count,
  saved,
  onSave,
  gated,
  onNeedUnlock,
}: {
  count: number;
  saved: boolean;
  onSave: () => void;
  gated: boolean;
  onNeedUnlock: () => void;
}) {
  if (count <= 0) return null;
  if (saved) {
    return <p className="text-sm text-muted">{count} offcut{count === 1 ? "" : "s"} in the vault.</p>;
  }
  return (
    <div className="flex flex-col gap-2 rounded-lg bg-surface px-3 py-3 shadow-[var(--shadow-border)]">
      <p className="text-base">
        Save {count} offcut{count === 1 ? "" : "s"} to vault. One tap.
      </p>
      <Button
        type="button"
        onClick={() => {
          if (gated) {
            onNeedUnlock();
            return;
          }
          onSave();
        }}
      >
        Save {count} offcut{count === 1 ? "" : "s"} to vault
      </Button>
    </div>
  );
}
