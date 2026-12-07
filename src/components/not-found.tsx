import { EmptyPanel } from "@/components/empty-panel";
import { Button } from "@/components/ui/button";
import { HREF } from "@/lib/route";

/** Unknown address. The bottom bar is still there, so this is never a dead end. */
export function AppNotFound() {
  return (
    <EmptyPanel
      title="Not found"
      body="That page isn’t in OneSixteenth. Use the bar below, or jump back to Calc."
      action={
        <Button asChild size="lg" className="w-full">
          <a href={HREF.calc} className="no-underline">
            Back to Calc
          </a>
        </Button>
      }
    />
  );
}
