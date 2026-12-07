import { Button } from "@/components/ui/button";

export function QtyStepper({
  value,
  onChange,
  min = 0,
  ariaLabel = "qty",
}: {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  ariaLabel?: string;
}) {
  return (
    <div className="flex items-center gap-1">
      <Button
        type="button"
        variant="secondary"
        size="icon"
        aria-label={`Decrease ${ariaLabel}`}
        onClick={() => onChange(Math.max(min, value - 1))}
      >
        −
      </Button>
      <span className="min-w-8 text-center text-base font-medium tabular">{value}</span>
      <Button
        type="button"
        variant="secondary"
        size="icon"
        aria-label={`Increase ${ariaLabel}`}
        onClick={() => onChange(value + 1)}
      >
        +
      </Button>
    </div>
  );
}
