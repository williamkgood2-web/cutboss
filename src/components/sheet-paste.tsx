import { useState } from "react";
import { Button } from "@/components/ui/button";
import { parsePastedSheetLines } from "@/lib/cutboss/paste-parts.ts";
import type { GrainDir } from "@/lib/cutboss/types.ts";
import { useCutBoss } from "@/lib/cutboss/store.ts";
import { cn } from "@/lib/utils";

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
  const [text, setText] = useState("");
  const [hint, setHint] = useState<string | null>(null);
  const unit = useCutBoss((s) => s.settings.unitDisplay);

  function run() {
    const { parts, errors } = parsePastedSheetLines(text, unit);
    if (!parts.length && errors.length) {
      setHint(errors[0] ?? "Could not read that list.");
      return;
    }
    const extra = onPaste(parts);
    const all = [...errors, ...extra];
    if (parts.length) {
      setText("");
      setHint(all.length ? all.join(" ") : `Added ${parts.length} line${parts.length === 1 ? "" : "s"}. Next: set stock, then Sequence.`);
    } else {
      setHint(all[0] ?? "Nothing to add.");
    }
  }

  return (
    <section>
      <h2 className="text-sm font-medium text-muted">Paste list</h2>
      <textarea
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          setHint(null);
        }}
        rows={4}
        spellCheck={false}
        placeholder={"2 @ 24 3/4 x 81 1/2 grain-long cab side\n4 @ 11 1/4 x 35 1/2 grain-long shelf"}
        className={cn(
          "mt-2 w-full resize-y rounded-lg bg-surface px-3 py-3 text-base text-fg shadow-[var(--shadow-border)]",
          "placeholder:text-faint",
          "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
        )}
      />
      <div className="mt-2 flex items-center justify-between gap-3">
        <p className="min-h-5 text-sm text-muted">{hint ?? "qty @ width x length label"}</p>
        <Button type="button" variant="secondary" onClick={run} disabled={!text.trim()}>
          Add lines
        </Button>
      </div>
    </section>
  );
}
