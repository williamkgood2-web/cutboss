import { PasteBox } from "@/components/paste-box";
import { formatRect } from "@/lib/cutboss/format.ts";
import { GRAIN_SHORT } from "@/lib/cutboss/labels.ts";
import { readPastedSheetLines, type PastedSheetPart } from "@/lib/cutboss/paste-parts.ts";
import type { GrainDir } from "@/lib/cutboss/types.ts";

export function SheetPaste({
  onPaste,
}: {
  onPaste: (rows: {
    label: string;
    widthTicks: number;
    lengthTicks: number;
    qty: number;
    group: string;
    pairKey: string;
    grain: GrainDir;
  }[]) => string[];
}) {
  return (
    <PasteBox<PastedSheetPart>
      kind="sheets"
      placeholder={"2 @ 24 3/4 x 81 1/2 grain-long cab side\n4 @ 11 1/4 x 35 1/2 grain-long shelf"}
      form="qty @ width x length label"
      read={readPastedSheetLines}
      describe={(part, fmt) => ({
        size: formatRect(part.widthTicks, part.lengthTicks, fmt),
        note: `${part.label} · grain ${GRAIN_SHORT[part.grain].toLowerCase()}`,
      })}
      onAdd={onPaste}
    />
  );
}
