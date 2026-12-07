import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function MaterialBar({
  items,
  activeId,
  onSelect,
  onAdd,
  addLabel = "Material",
}: {
  items: { id: string; name: string }[];
  activeId: string;
  onSelect: (id: string) => void;
  onAdd: () => void;
  addLabel?: string;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {items.map((item) => {
        const active = item.id === activeId;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onSelect(item.id)}
            aria-pressed={active}
            className={cn(
              "min-h-11 max-w-[70%] truncate rounded-md px-3 text-base font-medium",
              "transition-[transform,background-color,color] duration-[var(--motion-quick)] ease-[var(--ease-out)] active:scale-[0.96]",
              active ? "bg-accent text-accent-fg" : "bg-surface text-fg shadow-[var(--shadow-border)]",
            )}
          >
            {item.name}
          </button>
        );
      })}
      <Button type="button" variant="secondary" onClick={onAdd} className="pl-3 pr-3.5">
        <Plus className="size-4" strokeWidth={2.25} />
        {addLabel}
      </Button>
    </div>
  );
}
