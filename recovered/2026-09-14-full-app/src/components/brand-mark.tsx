/** Three-bar mark — menu trigger lives in AppMenu; title links to Calc. */
export function BrandBars({ className }: { className?: string }) {
  return (
    <span className={className ?? "flex h-5 w-3 flex-col justify-center gap-1"} aria-hidden="true">
      <span className="block h-px w-3 bg-fg" />
      <span className="block h-px w-2 bg-fg" />
      <span className="block h-px w-3 bg-fg" />
    </span>
  );
}

/** @deprecated Prefer AppMenu in the shell header. */
export function BrandMark() {
  return null;
}
