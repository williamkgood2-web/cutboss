import { migrateSettings, normalizeSlice, type PersistSlice } from "./migrate.ts";
import { DEFAULT_SETTINGS } from "./defaults.ts";
import type { Job, Settings } from "./types.ts";

export interface BackupDoc {
  v: number;
  settings: Settings;
  jobs: Job[];
  activeJobId: string;
  calcMemoryIn: number;
  calcTape: unknown[];
}

export function serializeBackup(slice: PersistSlice): string {
  const doc: BackupDoc = {
    v: 5,
    settings: slice.settings,
    jobs: slice.jobs,
    activeJobId: slice.activeJobId,
    calcMemoryIn: slice.calcMemoryIn,
    calcTape: slice.calcTape,
  };
  return `${JSON.stringify(doc, null, 2)}\n`;
}

export function parseBackup(text: string): { ok: true; slice: PersistSlice } | { ok: false; error: string } {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, error: "That file is not JSON." };
  }
  if (!raw || typeof raw !== "object") return { ok: false, error: "Empty backup." };
  const r = raw as Record<string, unknown>;
  const body =
    r.state && typeof r.state === "object" && !Array.isArray(r.jobs)
      ? (r.state as Record<string, unknown>)
      : r;
  const jobs = body.jobs;
  if (!Array.isArray(jobs)) return { ok: false, error: "No jobs in that backup." };
  try {
    const slice = normalizeSlice({
      settings: migrateSettings(body.settings ?? DEFAULT_SETTINGS),
      jobs: jobs as Job[],
      activeJobId: typeof body.activeJobId === "string" ? body.activeJobId : "",
      calcMemoryIn: typeof body.calcMemoryIn === "number" ? body.calcMemoryIn : 0,
      calcTape: Array.isArray(body.calcTape) ? body.calcTape : [],
    });
    return { ok: true, slice };
  } catch {
    return { ok: false, error: "Could not read that backup." };
  }
}

export function backupFilename(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `cutboss-backup-${y}-${m}-${d}.json`;
}
