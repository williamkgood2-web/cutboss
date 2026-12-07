import { Link } from "@tanstack/react-router";
import { AppShell } from "@/components/app-shell";
import { EmptyPanel } from "@/components/empty-panel";
import { Button } from "@/components/ui/button";

/** Unknown routes — keep app chrome so `/nope` is not a dead end (Dig QA 2026-09-11). */
export function AppNotFound() {
  return (
    <AppShell>
      <EmptyPanel
        title="Not found"
        body="That page isn’t in CutBoss. Use the nav below, or jump back to Calc."
        action={
          <Button asChild size="lg" className="w-full">
            <Link to="/">Back to Calc</Link>
          </Button>
        }
      />
    </AppShell>
  );
}
