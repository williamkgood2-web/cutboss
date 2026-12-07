import { useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  formatRect,
  formatShortDate,
  formatTicksCompact,
  type LengthFmt,
} from "@/lib/cutboss/format";
import { groupOffcutsByMaterial } from "@/lib/cutboss/select";
import { useCutBoss } from "@/lib/cutboss/store";
import type { Offcut } from "@/lib/cutboss/types";

function sizeLabel(off: Offcut, fmt: LengthFmt): string {
  if (off.type === "sheet") {
    return formatRect(off.widthTicks ?? 0, off.lengthTicks ?? 0, fmt);
  }
  return formatTicksCompact(off.lengthTicks ?? 0, fmt);
}

export function VaultList({
  items,
  gated,
  onNeedUnlock,
}: {
  items: Offcut[];
  gated: boolean;
  onNeedUnlock: () => void;
}) {
  const navigate = useNavigate();
  const patchOffcut = useCutBoss((s) => s.patchOffcut);
  const consumeOffcuts = useCutBoss((s) => s.consumeOffcuts);
  const sendOffcutToRun = useCutBoss((s) => s.sendOffcutToRun);
  const precision = useCutBoss((s) => s.settings.precision);
  const unit = useCutBoss((s) => s.settings.unitDisplay);
  const fmt: LengthFmt = { precision, unit };
  const keepers = items.filter((o) => o.keep);
  const scrap = items.filter((o) => !o.keep);
  const groups = groupOffcutsByMaterial(keepers);

  function send(off: Offcut) {
    if (gated) {
      onNeedUnlock();
      return;
    }
    const kind = sendOffcutToRun(off.id);
    if (!kind) return;
    toast(kind === "stick" ? "On the next Sticks sequence." : "On the next Sheets sequence.");
    void navigate({ to: kind === "stick" ? "/sticks" : "/sheets" });
  }

  return (
    <div className="flex flex-col gap-5">
      {groups.map((g) => (
        <div key={g.name}>
          <h3 className="text-sm font-medium text-muted">{g.name}</h3>
          <ul className="mt-2 flex flex-col gap-2">
            {g.items.map((o) => (
              <li key={o.id} className="rounded-lg bg-surface px-3 py-3 shadow-[var(--shadow-border)]">
                <p className="text-base font-medium tabular">{sizeLabel(o, fmt)}</p>
                <p className="mt-0.5 text-sm text-muted">
                  {o.sourceJobName ? `${o.sourceJobName} · ` : ""}
                  {formatShortDate(o.date)}
                </p>
                {o.note && o.note !== "from sequence" ? (
                  <p className="mt-1 text-sm text-muted">{o.note}</p>
                ) : null}
                <div className="mt-2 flex flex-col gap-2">
                  <Button type="button" onClick={() => send(o)}>
                    Send to {o.type === "stick" ? "Sticks" : "Sheets"}
                  </Button>
                  <div className="grid grid-cols-2 gap-2">
                    <Button type="button" variant="secondary" onClick={() => patchOffcut(o.id, { keep: false })}>
                      Scrap
                    </Button>
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={() => {
                        consumeOffcuts([o.id]);
                        toast("Marked used.");
                      }}
                    >
                      Used
                    </Button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </div>
      ))}
      {scrap.length ? (
        <div>
          <h3 className="text-sm font-medium text-muted">Scrap</h3>
          <ul className="mt-2 flex flex-col gap-2">
            {scrap.map((o) => (
              <li key={o.id} className="rounded-lg bg-surface px-3 py-3 shadow-[var(--shadow-border)]">
                <p className="text-base font-medium tabular">
                  {sizeLabel(o, fmt)}
                  <span className="ml-2 text-sm font-normal text-muted">{o.materialName}</span>
                </p>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <Button type="button" variant="secondary" onClick={() => patchOffcut(o.id, { keep: true })}>
                    Keep
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => {
                      consumeOffcuts([o.id]);
                      toast("Marked used.");
                    }}
                  >
                    Used
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
