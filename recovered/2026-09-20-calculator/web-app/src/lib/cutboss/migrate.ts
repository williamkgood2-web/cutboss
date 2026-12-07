import { DEFAULT_SETTINGS } from "./defaults.ts";
import type { Precision, Settings, ThemeMode, UnitDisplay } from "./types.ts";

export interface PersistSlice {
  settings: Settings;
  calcMemoryIn: number;
  calcTape: unknown[];
}

function num(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function asPrecision(value: unknown, fallback: Precision): Precision {
  return value === 4 || value === 8 || value === 16 || value === 32 ? value : fallback;
}

function asUnit(value: unknown, fallback: UnitDisplay): UnitDisplay {
  return value === "in-frac" ||
    value === "ft-in-frac" ||
    value === "decimal-in" ||
    value === "decimal-ft" ||
    value === "mm"
    ? value
    : fallback;
}

function asTheme(value: unknown, fallback: ThemeMode): ThemeMode {
  return value === "light" || value === "dark" ? value : fallback;
}

/** Accepts calc-only settings; ignores legacy Sequence fields. */
export function migrateSettings(raw: unknown): Settings {
  const r = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  return {
    precision: asPrecision(r.precision, DEFAULT_SETTINGS.precision),
    unitDisplay: asUnit(r.unitDisplay, DEFAULT_SETTINGS.unitDisplay),
    theme: asTheme(r.theme, DEFAULT_SETTINGS.theme),
    haptics: r.haptics === false ? false : true,
  };
}

export function normalizeSlice(slice: PersistSlice): PersistSlice {
  return {
    settings: migrateSettings(slice.settings),
    calcMemoryIn: num(slice.calcMemoryIn, 0),
    calcTape: Array.isArray(slice.calcTape) ? slice.calcTape : [],
  };
}

/**
 * Zustand persist migrate. Drops jobs / Sequence state; keeps calc settings + tape.
 * fromVersion is unused — any prior envelope becomes calc-only.
 */
export function migratePersisted(persisted: unknown, _fromVersion: number): PersistSlice {
  const body =
    persisted && typeof persisted === "object"
      ? (persisted as Record<string, unknown>)
      : {};
  return normalizeSlice({
    settings: migrateSettings(body.settings ?? DEFAULT_SETTINGS),
    calcMemoryIn: num(body.calcMemoryIn, 0),
    calcTape: Array.isArray(body.calcTape) ? body.calcTape : [],
  });
}
