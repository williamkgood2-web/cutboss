import { PasteBox } from "@/components/paste-box";
import { formatTicksCompact } from "@/lib/cutboss/format.ts";
import { readPastedStickLines, type PastedStickPart } from "@/lib/cutboss/paste-parts.ts";

export function StickPaste({
  onPaste,
}: {
  onPaste: (rows: {
    label: string;
    lengthTicks: number;
    qty: number;
    group: string;
    pairKey?: string;
  }[]) => string[];
}) {
  return (
    <PasteBox<PastedStickPart>
      kind="sticks"
      placeholder={"2 @ 81 1/2 DR1 leg\n1 @ 32 1/4 DR1 head\n2 @ 81 1/2 DR2 leg"}
      form="qty @ length label"
      read={readPastedStickLines}
      describe={(part, fmt) => ({
        size: formatTicksCompact(part.lengthTicks, fmt),
        note: part.label,
      })}
      onAdd={onPaste}
    />
  );
}
