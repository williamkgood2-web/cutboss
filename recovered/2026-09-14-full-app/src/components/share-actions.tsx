import { Printer, Share2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { openPrintWindow, shareOrCopy } from "@/lib/share";

export function ShareActions({
  title,
  text,
  printHtml,
  canPrint,
  onNeedUnlock,
}: {
  title: string;
  text: string;
  printHtml: string;
  canPrint: boolean;
  onNeedUnlock: () => void;
}) {
  if (!text) return null;
  return (
    <div className="grid grid-cols-2 gap-2">
      <Button
        type="button"
        variant="secondary"
        onClick={async () => {
          const result = await shareOrCopy(title, text);
          if (result === "copied") toast("Copied the cut list.");
          else if (result === "shared") toast("Shared.");
        }}
      >
        <Share2 className="size-4" strokeWidth={2.25} />
        Share
      </Button>
      <Button
        type="button"
        variant="secondary"
        onClick={() => {
          if (!canPrint) {
            onNeedUnlock();
            return;
          }
          openPrintWindow(printHtml);
        }}
      >
        <Printer className="size-4" strokeWidth={2.25} />
        Print
      </Button>
    </div>
  );
}
