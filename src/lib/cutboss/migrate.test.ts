import assert from "node:assert/strict";
import { test } from "node:test";
import { migratePersisted, migrateSettings } from "./migrate.ts";

test("migrateSettings keeps calc fields and drops Sequence keys", () => {
  const s = migrateSettings({
    precision: 8,
    unitDisplay: "mm",
    theme: "light",
    haptics: false,
    sticksSequence: "by-room",
    sheetsSequence: "by-rip-width",
    leftoverKeepStickTicks: 256,
    pro: true,
    sticksFreeUsed: true,
  });
  assert.equal(s.precision, 8);
  assert.equal(s.unitDisplay, "mm");
  assert.equal(s.theme, "light");
  assert.equal(s.haptics, false);
  assert.equal("pro" in s, false);
  assert.equal("sticksSequence" in s, false);
});

test("migratePersisted drops jobs and keeps calc tape", () => {
  const out = migratePersisted(
    {
      settings: { precision: 16, theme: "dark" },
      jobs: [{ id: "job-1", name: "Hall" }],
      activeJobId: "job-1",
      calcMemoryIn: 42,
      calcTape: [{ expr: "2+2", resultIn: 4 }],
    },
    5,
  );
  assert.equal(out.calcMemoryIn, 42);
  assert.equal(out.calcTape.length, 1);
  assert.equal(out.settings.precision, 16);
  assert.equal("jobs" in out, false);
});

test("haptics default ON when missing", () => {
  const s = migrateSettings({ precision: 16 });
  assert.equal(s.haptics, true);
});
