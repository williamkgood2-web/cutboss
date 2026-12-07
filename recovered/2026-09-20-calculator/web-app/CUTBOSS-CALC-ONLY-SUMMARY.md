# CutBoss calc-only strip (2026-09-18)

Sequence / sticks+sheets cut-list nesting removed. App is carpentry calculator only.
Full Sequence backup remains at `/workspace/grok-workspace-09-18.zip` (untouched).

## Routes left

| Path | Role |
|------|------|
| `/` (`/_app/`) | Calc home — keypad, tape, units/fractions |
| `/jobs` (`/_app/jobs`) | Settings (precision, units, theme, haptics, backup) |

Bottom nav: **Menu · Calc · Settings**. No Sticks/Sheets entry points.

## Major deletions

### Routes
- `src/routes/_app/sticks.tsx`
- `src/routes/_app/sheets.tsx`

### Optimizer
- `src/lib/optimize/` (entire directory: sticks/sheets packers + tests)

### Sequence UI components
- stick-*: `stick-parts-editor`, `stick-paste`, `stick-plan`, `stick-stock-chips`
- sheet-*: `sheet-parts-editor`, `sheet-paste`, `sheet-plan`, `sheet-stock-chips`
- `next-cut-mode`, `next-step-banner`, `part-list`, `save-offcuts`, `share-actions`
- `material-bar`, `material-setup`, `stock-rack`, `add-offcut`, `vault-list`
- `calc-send` (→ LIST to Sequence), `unlock-panel` (Sequence paywall)
- Related: `qty-stepper`, `length-edit`, `inline-edit`, `tool-header`, `brand-mark`, `confirm-dialog`
- `src/lib/share.ts`

### CutBoss Sequence libs
- `license.ts` (+ test) — sequenceGate / free unlock
- `leftover`, `paste-parts`, `progress`, `select`, `share-text`, `labels`, `ids` (+ tests)

### Scripts (Sequence-only)
- `scripts/run-mock-job.ts`
- `scripts/sequencer-grain-nest-play.ts`

## Simplified (kept for calc)

- **Store / types / defaults / migrate / backup** — calc settings + `calcMemoryIn` / `calcTape` only (persist v6). Legacy Sequence fields dropped on migrate; old backups still import calc fields.
- **Jobs page** → settings-only (`JobsSettings` without Sequence/leftover/unlock chips).
- **Calc keypad** — removed → LIST / CalcSend.
- **Nav / menu** — Calc + Settings; tagline “Carpentry calculator”.
- **Meta** — root / manifest / `site.json` description updated.
- **`package.json` test** — dropped `src/lib/optimize/*.test.ts`; uses `tsx --test` (Node 20) + shell globs.
- Restored generic `empty-panel` for 404 chrome.

## How verified

```bash
cd /workspace/grok-workspace-09-18
npm install          # deps (+ tsx for TS tests)
npm run typecheck    # tsc --noEmit → exit 0
npm test             # scripts/*.test.mjs + cutboss/app-data/auth tests → exit 0
```

Also confirmed: no `/sticks` or `/sheets` in `routeTree.gen.ts` / bottom-nav / app-menu; `src/lib/optimize` absent; zip backup untouched.

## Leftover risk / orphans

- **`/jobs` path name** still says “jobs” in the URL; UI label is Settings. Harmless.
- **`format.test.ts`** still has tests named “stock sticks” / “sheet presets” — formatting helpers only, not Sequence UI.
- **`inferGroup` / `consumeLength`** remain in `parse-length` (used by calc parse tests); no paste UI.
- **`cutboss-qa/`** Sequence QA artifacts left in place (optional).
- **Scaffold note:** `grok-pwa-plugin.test.mjs` now isolates inject helpers from this app’s `public/og.jpg` + `site.json` so OG unit tests pass when run from the project root.
