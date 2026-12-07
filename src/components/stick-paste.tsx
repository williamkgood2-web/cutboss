import { useState } from "react";
import { Button } from "@/components/ui/button";
import { parsePastedStickLines } from "@/lib/cutboss/paste-parts.ts";
import { useCutBoss } from "@/lib/cutboss/store.ts";
import { cn } from "@/lib/utils";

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
  const [text, setText] = useState("");
  const [hint, setHint] = useState<string | null>(null);
  const unit = useCutBoss((s) => s.settings.unitDisplay);

  function run() {
    const { parts, errors } = parsePastedStickLines(text, unit);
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
        placeholder={"2 @ 81 1/2 DR1 leg\n1 @ 32 1/4 DR1 head\n2 @ 81 1/2 DR2 leg"}
        className={cn(
          "mt-2 w-full resize-y rounded-lg bg-surface px-3 py-3 text-base text-fg shadow-[var(--shadow-border)]",
          "placeholder:text-faint",
          "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
        )}
      />
      <div className="mt-2 flex items-center justify-between gap-3">
        <p className="min-h-5 text-sm text-muted">{hint ?? "qty @ length label"}</p>
        <Button type="button" variant="secondary" onClick={run} disabled={!text.trim()}>
          Add lines
        </Button>
      </div>
    </section>
  );
}
