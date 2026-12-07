import { Link, useRouterState } from "@tanstack/react-router";
import { Calculator, FolderOpen, Ruler, Square } from "lucide-react";
import { AppMenu } from "@/components/app-menu";
import { cn } from "@/lib/utils";

const ITEMS = [
  { to: "/", label: "Calc", icon: Calculator, match: (p: string) => p === "/" },
  {
    to: "/sticks",
    label: "Sticks",
    icon: Ruler,
    match: (p: string) => p.startsWith("/sticks"),
  },
  {
    to: "/sheets",
    label: "Sheets",
    icon: Square,
    match: (p: string) => p.startsWith("/sheets"),
  },
  {
    to: "/jobs",
    label: "Jobs",
    icon: FolderOpen,
    match: (p: string) => p.startsWith("/jobs"),
  },
] as const;

export function BottomNav() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  return (
    <nav aria-label="Main" className="safe-bottom shrink-0 border-t border-border bg-bg">
      <ul className="grid grid-cols-5">
        <li className="min-w-0">
          <AppMenu />
        </li>
        {ITEMS.map((item) => {
          const active = item.match(pathname);
          const Icon = item.icon;
          return (
            <li key={item.to} className="min-w-0">
              <Link
                to={item.to}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative flex min-h-14 flex-col items-center justify-center gap-0.5 px-1 text-xs font-medium tracking-wide",
                  "transition-colors duration-[var(--motion-quick)] ease-[var(--ease-out)]",
                  active ? "text-fg" : "text-muted",
                )}
              >
                {active ? (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-6 top-0 h-0.5 rounded-full bg-accent"
                  />
                ) : null}
                <Icon className="size-5" strokeWidth={active ? 2.25 : 1.75} />
                <span>{item.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
