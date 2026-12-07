import { cn } from "@/lib/utils";
import type { SheetGrainAlong } from "@/lib/cutboss/types.ts";

/**
 * 4×8 sheet glyph with grain lines.
 * Will: Vertical = along 96″ (length); Horizontal = along 48″ (width).
 * Glyph is landscape; lines along the long axis = grainAlong "length".
 */
export function GrainFourByEightIcon({
  grainAlong,
  className,
}: {
  grainAlong: SheetGrainAlong;
  className?: string;
}) {
  const alongLongEdge = grainAlong === "length";
  return (
    <svg
      viewBox="0 0 48 32"
      width="48"
      height="32"
      className={cn("shrink-0 text-fg", className)}
      aria-hidden="true"
    >
      <rect
        x="1"
        y="1"
        width="46"
        height="30"
        rx="2"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        opacity="0.85"
      />
      {alongLongEdge
        ? [8, 16, 24].map((y) => (
            <line
              key={y}
              x1="6"
              y1={y}
              x2="42"
              y2={y}
              stroke="currentColor"
              strokeWidth="1.25"
              opacity="0.55"
            />
          ))
        : [12, 24, 36].map((x) => (
            <line
              key={x}
              x1={x}
              y1="5"
              x2={x}
              y2="27"
              stroke="currentColor"
              strokeWidth="1.25"
              opacity="0.55"
            />
          ))}
      <text
        x="24"
        y="18"
        textAnchor="middle"
        dominantBaseline="middle"
        fill="currentColor"
        fontSize="7"
        fontWeight="600"
        opacity="0.9"
      >
        4×8
      </text>
    </svg>
  );
}
