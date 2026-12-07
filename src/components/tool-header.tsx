import { ListOrdered } from "lucide-react";
import { InlineEdit } from "@/components/inline-edit";
import { Button } from "@/components/ui/button";

export function ToolHeader({
  jobName,
  materialName,
  materialMeta,
  onRenameJob,
  onRenameMaterial,
  onSequence,
  sequenceLabel = "Sequence",
}: {
  jobName: string;
  materialName: string;
  materialMeta: string;
  onRenameJob: (name: string) => void;
  onRenameMaterial: (name: string) => void;
  onSequence?: () => void;
  sequenceLabel?: string;
}) {
  return (
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0 flex-1">
        <InlineEdit
          value={jobName}
          onCommit={onRenameJob}
          ariaLabel="job name"
          className="block w-full text-lg font-semibold leading-tight"
        />
        <InlineEdit
          value={materialName}
          onCommit={onRenameMaterial}
          ariaLabel="material name"
          className="block w-full text-base leading-tight text-fg"
        />
        <p className="mt-0.5 px-1 text-sm text-muted">{materialMeta}</p>
      </div>
      {onSequence ? (
        <Button
          type="button"
          size="lg"
          onClick={onSequence}
          className="shrink-0 pl-4 pr-3.5"
        >
          <span>{sequenceLabel}</span>
          <ListOrdered className="size-5" strokeWidth={2} />
        </Button>
      ) : null}
    </div>
  );
}
