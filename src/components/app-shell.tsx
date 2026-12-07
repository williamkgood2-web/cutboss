import type { ReactNode } from "react";
import { BottomNav } from "@/components/bottom-nav";

/**
 * Desktop: intentional shop stage + elevated panel (max-w-3xl).
 * Phone: full-bleed. No top header; the menu lives in the bottom bar and
 * safe-area clearance is on main via .cb-app-main-top.
 */
export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="cb-app-stage min-h-dvh w-full text-fg">
      <div className="cb-app-frame mx-auto flex h-dvh w-full max-w-3xl flex-col">
        <main className="cb-app-main-top flex min-h-0 flex-1 flex-col overflow-y-auto px-4 sm:px-5">
          <div className="flex min-h-full flex-1 flex-col">{children}</div>
        </main>
        <BottomNav />
      </div>
    </div>
  );
}
