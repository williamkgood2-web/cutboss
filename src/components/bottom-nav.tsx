import { Calculator, Columns3, FolderOpen, Ruler, Square } from "lucide-react";
import { AppMenu } from "@/components/app-menu";
import { HREF, useRoute } from "@/lib/route";
import { cn } from "@/lib/utils";

const ITEMS = [
  { route: "calc", href: HREF.calc, label: "Calc", icon: Calculator },
  { route: "sticks", href: HREF.sticks, label: "Sticks", icon: Ruler },
  { route: "sheets", href: HREF.sheets, label: "Sheets", icon: Square },
  { route: "run", href: HREF.run, label: "Run", icon: Columns3 },
  { route: "jobs", href: HREF.jobs, label: "Jobs", icon: FolderOpen },
] as const;

/** Menu plus the five work screens. Settings lives in the menu. */
export function BottomNav() {
  const route = useRoute();

  return (
    <nav aria-label="Main" className="safe-bottom shrink-0 border-t border-border bg-bg">
      <ul className="grid grid-cols-6">
        <li className="min-w-0">
          <AppMenu />
        </li>
        {ITEMS.map((item) => {
          const active = item.route === route;
          const Icon = item.icon;
          return (
            <li key={item.route} className="min-w-0">
              <a
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative flex min-h-14 flex-col items-center justify-center gap-0.5 px-1 text-xs font-medium tracking-wide no-underline",
                  "transition-colors duration-[var(--motion-quick)] ease-[var(--ease-out)]",
                  active ? "text-fg" : "text-muted",
                )}
              >
                {active ? (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-3 top-0 h-0.5 rounded-full bg-accent"
                  />
                ) : null}
                <Icon className="size-5" strokeWidth={active ? 2.25 : 1.75} aria-hidden="true" />
                <span>{item.label}</span>
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
