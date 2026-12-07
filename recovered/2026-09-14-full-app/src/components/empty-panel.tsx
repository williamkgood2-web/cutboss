import type { ReactNode } from "react";

export function EmptyPanel({
  title,
  body,
  action,
}: {
  title: string;
  body: string;
  action?: ReactNode;
}) {
  return (
    <div className="mt-6 rounded-xl bg-surface px-4 py-6 shadow-[var(--shadow-border)]">
      <h2 className="text-lg font-semibold leading-snug">{title}</h2>
      <p className="mt-2 text-base leading-normal text-muted">{body}</p>
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}
