import { cn } from "@/lib/utils";

/** Construction Master–style stacked fraction (num / bar / den). UI only. */
export function FracGlyph({
  num,
  den,
  className,
}: {
  num: number;
  den: number;
  className?: string;
}) {
  const n = Math.abs(Math.round(num));
  const d = Math.abs(Math.round(den));
  return (
    <span className={cn("cb-frac", className)} aria-label={`${n} over ${d}`}>
      <span className="cb-frac__num">{n}</span>
      <span className="cb-frac__bar" aria-hidden="true" />
      <span className="cb-frac__den">{d}</span>
    </span>
  );
}
