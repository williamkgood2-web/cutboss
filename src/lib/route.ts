import { useSyncExternalStore } from "react";

/** Screens are switched by the address hash, so the app works from any folder and offline. */
export const HREF = {
  calc: "#/",
  sticks: "#/sticks",
  sheets: "#/sheets",
  run: "#/run",
  jobs: "#/jobs",
  settings: "#/settings",
} as const;

export type RouteName = keyof typeof HREF;
export type Route = RouteName | "not-found";

function read(): Route {
  const path = window.location.hash.replace(/^#\/?/, "").split(/[?#]/)[0] ?? "";
  if (path === "") return "calc";
  return path in HREF ? (path as RouteName) : "not-found";
}

function subscribe(onChange: () => void) {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
}

export function useRoute(): Route {
  return useSyncExternalStore(subscribe, read, () => "calc" as Route);
}

/** Switch screens from code (a button that sends a length to Sticks, for example). */
export function go(route: RouteName): void {
  window.location.hash = HREF[route].slice(1);
}
