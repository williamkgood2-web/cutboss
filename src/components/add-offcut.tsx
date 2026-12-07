import { useMemo, useState } from "react";
import { ChipGroup } from "@/components/chip-group";
import { LengthEdit } from "@/components/length-edit";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useActiveJob, useCutBoss } from "@/lib/cutboss/store";

export function AddOffcutForm({
  gated,
  onNeedUnlock,
  onAdded,
}: {
  gated: boolean;
  onNeedUnlock: () => void;
  onAdded: () => void;
}) {
  const job = useActiveJob();
  const addManualOffcut = useCutBoss((s) => s.addManualOffcut);
  const names = useMemo(() => {
    const set = new Set<string>();
    for (const m of job.stickMaterials) set.add(m.name);
    for (const m of job.sheetMaterials) set.add(m.name);
    return [...set];
  }, [job.sheetMaterials, job.stickMaterials]);

  const [type, setType] = useState<"stick" | "sheet">("stick");
  const [name, setName] = useState(job.stickMaterials[0]?.name ?? "");
  const [lengthTicks, setLengthTicks] = useState(0);
  const [widthTicks, setWidthTicks] = useState(0);
  const [note, setNote] = useState("");

  function submit() {
    if (gated) {
      onNeedUnlock();
      return;
    }
    if (type === "stick") {
      if (lengthTicks <= 0) return;
      addManualOffcut({ type, materialName: name, lengthTicks, note });
    } else {
      if (widthTicks <= 0 || lengthTicks <= 0) return;
      addManualOffcut({ type, materialName: name, widthTicks, lengthTicks, note });
    }
    setLengthTicks(0);
    setWidthTicks(0);
    setNote("");
    onAdded();
  }

  return (
    <form
      className="flex flex-col gap-3 rounded-lg bg-surface px-3 py-3 shadow-[var(--shadow-border)]"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <ChipGroup<"stick" | "sheet">
        label="Kind"
        value={type}
        onChange={(next) => {
          setType(next);
          if (next === "stick") setName(job.stickMaterials[0]?.name ?? name);
          else setName(job.sheetMaterials[0]?.name ?? name);
        }}
        columns={2}
        options={[
          { value: "stick", label: "Stick" },
          { value: "sheet", label: "Sheet" },
        ]}
      />
      <label className="text-sm font-medium text-muted" htmlFor="off-mat">
        Material
      </label>
      <Input
        id="off-mat"
        list="off-mat-list"
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="Material"
      />
      <datalist id="off-mat-list">
        {names.map((n) => (
          <option key={n} value={n} />
        ))}
      </datalist>
      {type === "sheet" ? (
        <div className="flex items-center gap-2">
          <LengthEdit
            ticks={widthTicks}
            emptyLabel="Width"
            ariaLabel="offcut width"
            onCommit={setWidthTicks}
          />
          <span className="text-sm text-muted">×</span>
          <LengthEdit
            ticks={lengthTicks}
            emptyLabel="Length"
            ariaLabel="offcut length"
            onCommit={setLengthTicks}
          />
        </div>
      ) : (
        <LengthEdit
          ticks={lengthTicks}
          emptyLabel="Length"
          ariaLabel="offcut length"
          onCommit={setLengthTicks}
        />
      )}
      <Input
        value={note}
        onChange={(e) => setNote(e.target.value)}
        placeholder="Note (optional)"
        aria-label="offcut note"
      />
      <Button type="submit">Add leftover</Button>
    </form>
  );
}
