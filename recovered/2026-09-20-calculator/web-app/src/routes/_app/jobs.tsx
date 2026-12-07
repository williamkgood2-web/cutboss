import { useEffect } from "react";
import { createFileRoute, useLocation } from "@tanstack/react-router";
import { JobsSettings } from "@/components/jobs-settings";

export const Route = createFileRoute("/_app/jobs")({
  component: SettingsPage,
  head: () => ({ meta: [{ title: "CutBoss" }] }),
});

function SettingsPage() {
  const location = useLocation();

  useEffect(() => {
    const raw = String(location.hash ?? "").replace(/^#/, "");
    const id = raw === "settings" ? "settings" : null;
    if (!id) return;
    const t = window.setTimeout(() => {
      const el = document.getElementById(id);
      const scroller = el?.closest("main");
      if (!el || !(scroller instanceof HTMLElement)) return;
      const elRect = el.getBoundingClientRect();
      const box = scroller.getBoundingClientRect();
      scroller.scrollTo({ top: scroller.scrollTop + (elRect.top - box.top) - 8, behavior: "smooth" });
    }, 80);
    return () => window.clearTimeout(t);
  }, [location.hash]);

  return (
    <div id="settings" className="flex flex-col gap-8 pb-4">
      <JobsSettings />
    </div>
  );
}
