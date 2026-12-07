import { jobPrintHtml, jobShareText } from "@/lib/cutboss/share-text.ts";
import type { Job } from "@/lib/cutboss/types.ts";

export { jobShareText as shareJobText } from "@/lib/cutboss/share-text.ts";

export async function shareOrCopy(title: string, text: string): Promise<"shared" | "copied" | "cancel"> {
  if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
    try {
      await navigator.share({ title, text });
      return "shared";
    } catch (err) {
      const name = err instanceof Error ? err.name : "";
      if (name === "AbortError") return "cancel";
    }
  }
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return "copied";
  }
  return "cancel";
}

export function openPrintWindow(html: string): void {
  if (typeof window === "undefined") return;
  const w = window.open("", "_blank", "noopener,noreferrer");
  if (!w) return;
  w.document.open();
  w.document.write(html);
  w.document.close();
  w.focus();
  w.onload = () => {
    try {
      w.print();
    } catch {
      /* print UI is best-effort */
    }
  };
}

export async function shareJobPdf(job: Job): Promise<void> {
  openPrintWindow(jobPrintHtml(job));
}

export { jobPrintHtml, jobShareText };
