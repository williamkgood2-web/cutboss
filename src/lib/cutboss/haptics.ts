/**
 * CutBoss haptic pulses via Vibration API.
 * Graceful no-op when unsupported (desktop / many iOS Safari), reduce-motion,
 * or Settings → Haptics Off. Never throws.
 */

import { useCutBoss } from "./store.ts";

/** Light tap — digits, ops, units, fractions, fn keys. */
export const HAPTIC_LIGHT_MS = 12;

/** Slightly stronger — equals, clear, error paths. */
export const HAPTIC_STRONG_MS = 28;

/** Preference: ON by default when key missing. */
export function isHapticsEnabled(): boolean {
  try {
    const v = useCutBoss.getState().settings?.haptics;
    return v !== false;
  } catch {
    return true;
  }
}

function canVibrate(): boolean {
  try {
    if (!isHapticsEnabled()) return false;
    if (typeof navigator === "undefined") return false;
    if (typeof navigator.vibrate !== "function") return false;
    if (typeof window !== "undefined" && typeof window.matchMedia === "function") {
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        return false;
      }
    }
    return true;
  } catch {
    return false;
  }
}

function pulse(ms: number): void {
  try {
    if (!canVibrate()) return;
    navigator.vibrate(ms);
  } catch {
    // never throw — Vibration API can reject on some platforms
  }
}

export function hapticLight(): void {
  pulse(HAPTIC_LIGHT_MS);
}

export function hapticStrong(): void {
  pulse(HAPTIC_STRONG_MS);
}
