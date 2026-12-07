import { Camera, Check, Pencil } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import type { LengthFmt } from "@/lib/cutboss/format.ts";
import type { PasteLine } from "@/lib/cutboss/paste-parts.ts";
import { photoPrompt, type PhotoPromptKind } from "@/lib/cutboss/photo-prompt.ts";
import { useCutBoss } from "@/lib/cutboss/store.ts";
import type { UnitDisplay } from "@/lib/cutboss/types.ts";
import { cn } from "@/lib/utils";

interface Row<T> {
  id: number;
  line: PasteLine<T>;
  /** Goes into the cut list when the user taps Add. */
  include: boolean;
}

/** A line the app read cleanly starts ticked. One marked "?" waits for the user to tick it. */
function toRow<T>(line: PasteLine<T>, id: number): Row<T> {
  return { id, line, include: line.part != null && !line.unsure };
}

function plural(n: number, word: string): string {
  return `${n} ${word}${n === 1 ? "" : "s"}`;
}

const FIELD =
  "w-full rounded-lg bg-surface px-3 py-3 text-base text-fg shadow-[var(--shadow-border)] placeholder:text-faint focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";

/**
 * The Paste box on Sticks and Sheets. Text goes in (typed, pasted, or an AI
 * app's reading of a photo), every line is shown as the app understood it, and
 * nothing reaches the cut list until the user taps Add.
 */
export function PasteBox<T extends { qty: number }>({
  kind,
  placeholder,
  form,
  read,
  describe,
  onAdd,
}: {
  kind: PhotoPromptKind;
  placeholder: string;
  /** The line form, shown under the box: "qty @ length label". */
  form: string;
  read: (text: string, unit: UnitDisplay) => PasteLine<T>[];
  describe: (part: T, fmt: LengthFmt) => { size: string; note: string };
  /** Adds the parts. Returns any messages to show. */
  onAdd: (parts: T[]) => string[];
}) {
  const unit = useCutBoss((s) => s.settings.unitDisplay);
  const precision = useCutBoss((s) => s.settings.precision);
  const fmt: LengthFmt = { precision, unit };

  const [text, setText] = useState("");
  const [hint, setHint] = useState<string | null>(null);
  const [rows, setRows] = useState<Row<T>[] | null>(null);
  const [editing, setEditing] = useState<{ id: number; text: string } | null>(null);
  const [photoOpen, setPhotoOpen] = useState(false);
  const [promptShown, setPromptShown] = useState(false);

  const prompt = photoPrompt(kind, unit);

  async function copyPrompt() {
    try {
      await navigator.clipboard.writeText(prompt);
      toast("Prompt copied. Paste it into your AI app with the photo.");
    } catch {
      // No clipboard access: show the prompt so it can be copied by hand.
      setPromptShown(true);
      toast("Could not copy. The prompt is shown below: press and hold to copy it.");
    }
  }

  async function pasteFromClipboard() {
    try {
      const got = await navigator.clipboard.readText();
      if (!got.trim()) {
        toast("Nothing to paste yet.");
        return;
      }
      setText(got);
      setHint(null);
    } catch {
      toast("Press and hold in the box, then choose Paste.");
    }
  }

  function review() {
    const lines = read(text, unit);
    if (!lines.length) {
      setHint("No line here has a size in it.");
      return;
    }
    setRows(lines.map(toRow));
    setEditing(null);
    setHint(null);
  }

  function finishEdit() {
    if (!editing || !rows) return;
    const [next] = read(editing.text, unit);
    setRows(
      rows.flatMap((row) => {
        if (row.id !== editing.id) return [row];
        // Emptied the line: take it off the list.
        if (!next) return [];
        return [toRow({ ...next, line: row.line.line }, row.id)];
      }),
    );
    setEditing(null);
  }

  function add() {
    if (!rows) return;
    const parts = rows.flatMap((row) => (row.include && row.line.part ? [row.line.part] : []));
    if (!parts.length) return;
    const extra = onAdd(parts);
    const leftOut = rows.length - parts.length;
    const done = `Added ${plural(parts.length, "line")}.${leftOut ? ` ${leftOut} left out.` : ""}`;
    setRows(null);
    setText("");
    setHint(extra.length ? [done, ...extra].join(" ") : `${done} Next: set stock, then Sequence.`);
  }

  if (rows) {
    const ready = rows.filter((r) => r.include && r.line.part).length;
    const toCheck = rows.filter((r) => r.line.part && r.line.unsure && !r.include).length;
    const unread = rows.filter((r) => !r.line.part).length;
    return (
      <section aria-label="Check the pasted lines">
        <h2 className="text-sm font-medium text-muted">Check these lines</h2>
        <p className="mt-1 text-base">
          {plural(rows.length, "line")} read.
          {toCheck ? ` ${toCheck} to check.` : ""}
          {unread ? ` ${unread} could not be read.` : ""}
          {" Nothing is added until you tap Add."}
        </p>
        <ul className="mt-3 flex flex-col gap-2">
          {rows.map((row) => {
            const { line } = row;
            if (editing?.id === row.id) {
              return (
                <li key={row.id} className="flex items-center gap-2">
                  <input
                    autoFocus
                    aria-label={`Line ${line.line}`}
                    value={editing.text}
                    spellCheck={false}
                    autoCapitalize="off"
                    autoCorrect="off"
                    onChange={(e) => setEditing({ id: row.id, text: e.target.value })}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") finishEdit();
                    }}
                    className={cn(FIELD, "min-w-0 flex-1")}
                  />
                  <Button type="button" onClick={finishEdit}>
                    Done
                  </Button>
                </li>
              );
            }
            const shown = line.part ? describe(line.part, fmt) : null;
            const waiting = line.part != null && line.unsure && !row.include;
            return (
              <li
                key={row.id}
                className={cn(
                  "flex items-stretch gap-1 rounded-lg",
                  row.include ? "bg-surface shadow-[var(--shadow-border)]" : "bg-surface-2",
                  waiting && "outline-2 outline-accent",
                  !line.part && "outline-2 outline-danger",
                )}
              >
                <button
                  type="button"
                  disabled={!line.part}
                  aria-pressed={row.include}
                  aria-label={
                    line.part ? `Line ${line.line}: ${row.include ? "leave out" : "add"}` : undefined
                  }
                  onClick={() =>
                    setRows(rows.map((r) => (r.id === row.id ? { ...r, include: !r.include } : r)))
                  }
                  className="flex min-h-14 min-w-0 flex-1 items-center gap-3 rounded-lg px-2 py-2 text-left"
                >
                  <span
                    className={cn(
                      "flex size-11 shrink-0 items-center justify-center rounded-md text-lg font-semibold",
                      row.include
                        ? "bg-ok text-bg"
                        : line.part
                          ? "bg-bg text-faint shadow-[var(--shadow-border)]"
                          : "bg-danger text-danger-fg",
                    )}
                  >
                    {row.include ? <Check className="size-5" strokeWidth={2.5} /> : line.part ? "" : "!"}
                  </span>
                  <span className="min-w-0 flex-1">
                    {line.part && shown ? (
                      <>
                        <span className={cn("block text-base font-medium tabular", !row.include && "text-muted")}>
                          {line.part.qty} × {shown.size}
                        </span>
                        <span className="block truncate text-sm text-muted">{shown.note}</span>
                        {line.unsure ? (
                          <span className={cn("block text-sm", waiting ? "text-fg" : "text-muted")}>
                            {waiting
                              ? "Marked not sure. Check it against your list, then tick it."
                              : "Was marked not sure."}
                          </span>
                        ) : null}
                      </>
                    ) : (
                      <>
                        <span className="block break-words text-base font-medium">{line.raw}</span>
                        <span className="block text-sm text-danger">
                          Left out: {line.error} Tap the pencil to fix it.
                        </span>
                      </>
                    )}
                  </span>
                </button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={`Edit line ${line.line}`}
                  className="my-auto mr-1 shrink-0"
                  onClick={() => setEditing({ id: row.id, text: line.raw })}
                >
                  <Pencil className="size-4" strokeWidth={2.25} />
                </Button>
              </li>
            );
          })}
        </ul>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <Button
            type="button"
            variant="secondary"
            onClick={() => {
              setRows(null);
              setEditing(null);
            }}
          >
            Back
          </Button>
          <Button type="button" onClick={add} disabled={ready === 0 || editing != null}>
            Add {plural(ready, "line")}
          </Button>
        </div>
      </section>
    );
  }

  return (
    <section>
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-sm font-medium text-muted">Paste list</h2>
        <Button
          type="button"
          variant="secondary"
          aria-expanded={photoOpen}
          onClick={() => setPhotoOpen((v) => !v)}
          className="pl-3 pr-3.5"
        >
          <Camera className="size-4" strokeWidth={2.25} />
          From a photo
        </Button>
      </div>

      {photoOpen ? (
        <div className="mt-2 rounded-lg bg-surface px-3 py-3 shadow-[var(--shadow-border)]">
          <p className="text-base font-medium">Let your AI app read the list</p>
          <ol className="mt-2 flex list-decimal flex-col gap-1 pl-5 text-base">
            <li>Tap Copy prompt.</li>
            <li>
              Open your AI app (ChatGPT, Gemini, Copilot, Claude or another), add a photo of your
              list, and paste the prompt.
            </li>
            <li>Copy its answer, come back here, and paste it in the box below.</li>
          </ol>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <Button type="button" onClick={copyPrompt}>
              Copy prompt
            </Button>
            <Button
              type="button"
              variant="secondary"
              aria-expanded={promptShown}
              onClick={() => setPromptShown((v) => !v)}
            >
              {promptShown ? "Hide prompt" : "See prompt"}
            </Button>
          </div>
          {promptShown ? (
            <textarea
              readOnly
              aria-label="The prompt for your AI app"
              value={prompt}
              rows={8}
              onFocus={(e) => e.currentTarget.select()}
              className={cn(FIELD, "mt-2 resize-y bg-bg text-sm")}
            />
          ) : null}
          <p className="mt-3 text-sm text-muted">
            The photo goes to the AI app you choose, not to OneSixteenth. That step needs a signal.
            An AI can misread a number, so you check every line before it is added.
          </p>
        </div>
      ) : null}

      <textarea
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          setHint(null);
        }}
        rows={4}
        spellCheck={false}
        aria-label="Paste list"
        placeholder={placeholder}
        className={cn(FIELD, "mt-2 resize-y")}
      />
      <p className="mt-2 min-h-5 text-sm text-muted" role="status">
        {hint ?? form}
      </p>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <Button type="button" variant="secondary" onClick={pasteFromClipboard}>
          Paste
        </Button>
        <Button type="button" variant="secondary" onClick={review} disabled={!text.trim()}>
          Review lines
        </Button>
      </div>
    </section>
  );
}
