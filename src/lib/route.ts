import { useSyncExternalStore } from "react";

/** Two screens, switched by the address hash so the app works from any folder and offline. */
export type Route = "calc" | "settings" | "not-found";

export const HREF = { calc: "#/", settings: "#/settings" } as const;

function read(): Route {
  const path = window.location.hash.replace(/^#\/?/, "").split(/[?#]/)[0] ?? "";
  if (path === "") return "calc";
  if (path === "settings" || path === "jobs") return "settings"; // "jobs" was the old address
  return "not-found";
}

function subscribe(onChange: () => void) {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
}

export function useRoute(): Route {
  return useSyncExternalStore(subscribe, read, () => "calc" as Route);
}
