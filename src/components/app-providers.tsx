import { useEffect, type ReactNode } from "react";
import { Toaster } from "sonner";
import { useCutBoss } from "@/lib/cutboss/store";

function applyTheme(theme: "dark" | "light") {
  const root = document.documentElement;
  if (theme === "light") root.classList.remove("dark");
  else root.classList.add("dark");
  const color =
    theme === "light"
      ? getComputedStyle(root).getPropertyValue("--cb-bg").trim() || "#efe8db"
      : "#0b0b0b";
  let meta = document.querySelector('meta[name="theme-color"]');
  if (!meta) {
    meta = document.createElement("meta");
    meta.setAttribute("name", "theme-color");
    document.head.appendChild(meta);
  }
  meta.setAttribute("content", color);
}

export function AppProviders({ children }: { children: ReactNode }) {
  const theme = useCutBoss((s) => s.settings.theme);
  const hydrated = useCutBoss((s) => s.hydrated);

  // Load saved settings, memory and tape from this device.
  useEffect(() => {
    void useCutBoss.persist.rehydrate();
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    applyTheme(theme);
  }, [theme, hydrated]);

  // Offline: the service worker keeps a copy of the app on the device.
  useEffect(() => {
    if (!import.meta.env.PROD) return;
    if (!("serviceWorker" in navigator)) return;
    void navigator.serviceWorker.register("./sw.js").catch(() => {
      /* best effort: the app still works online without it */
    });
  }, []);

  return (
    <>
      {children}
      <Toaster
        theme={theme === "light" ? "light" : "dark"}
        position="top-center"
        toastOptions={{
          className: "font-sans text-base bg-surface text-fg shadow-[var(--shadow-border)]",
        }}
      />
    </>
  );
}
