# Dig proposed patches — CutBoss (2026-09-11)

Alfred / Grok Build may apply / redeploy. Live site still https://cutboss.grok.me until redeploy.
**Do not deploy from this zip alone without Will feeding Grok Build.**

## Will feedback addressed (must-fix)

1. **Cut list UX after upload** — guided next step + primary CTA
2. **Units** (clarified 2026-09-11):
   - Default = **inches** (`settings.unitDisplay` default `in-frac` in `src/lib/cutboss/defaults.ts`)
   - **Respect deliberate Jobs → Settings changes** (e.g. mm)
   - Calc DisplayModeBar toggles are **session-local only** — they no longer call `patchSettings({ unitDisplay })`, so flipping units on Calc cannot sticky-overwrite settings for the next visit
3. **Calc fractional keypad size order** — `1/16, 1/8, 3/16, 1/4, 5/16, 3/8, 7/16, 1/2, …` (not scrambled by denominator groups)

## Medium fixes (Dig QA follow-up)

4. **Sequence → Unlock** — free-limit messaging at paywall (toast + Jobs `#unlock` banner); hash scroll so redirect is not a dead end
5. **Unknown route 404** — app chrome + “Back to Calc” (not bare “Not Found”)
6. **Empty Sequence** — guard + empty-state “Add parts first” instead of Yield 0% / Buy None

## Will requirements (2026-09-11 evening) — implemented in tree, not redeployed

7. **Delete job** — visible “Delete job” / “Delete & start fresh”; `window.confirm` before delete; last job replaces via `deleteJob` → `makeDefaultJob()` (no no-op)
8. **Hamburger menu** — `AppMenu` in shell header: bars open slide-down drawer (Calc / Jobs / Sticks / Sheets + Settings expand with `JobsSettings` + link to `/jobs#settings`); CutBoss title stays link to Calc
9. **Sequencing practice**
   - Default `sheetsSequence` = **`by-rip-width`** (rip-then-crosscut)
   - Sticks stay **`by-room`**; firstFit prefers bins that already hold the same `pairKey`; `clusterPairs` retained; practice comments in `optimize/sticks.ts` + `sheets.ts`
   - MODE_HINT / modeHint shop language (grain, flips, handling)
10. **Sheets UX** — “Sheet maps” diagrams lead; step lists follow (by-rip and by-sheet)
11. **Next-cut mode** — `next-cut-mode.tsx` toggle on Sticks/Sheets when `lastSequence` exists; Done — next advances via `patchSequenceCut` / `patchSequenceSheetCut`
12. **Grain UI** — parts: Horizontal / Vertical / Either (maps to with-sheet / across / dont-care); stock + material setup: 4×8 glyph (`GrainFourByEightIcon`) for grainAlong length|width

## Files changed (evening batch)

| File | Change |
| --- | --- |
| `src/lib/cutboss/store.ts` | `deleteJob` replaces last job with `makeDefaultJob()` |
| `src/lib/cutboss/defaults.ts` | `sheetsSequence: "by-rip-width"` |
| `src/lib/cutboss/migrate.ts` | invalid sheet mode fallback → `by-rip-width` |
| `src/lib/cutboss/labels.ts` | GRAIN_SHORT Horizontal / Vertical / Either |
| `src/lib/optimize/sticks.ts` | practice comments; firstFit pairKey bias |
| `src/lib/optimize/sheets.ts` | practice comments (rip-then-crosscut default) |
| `src/routes/_app/jobs.tsx` | confirm + visible Delete labels; `#settings` scroll |
| `src/components/app-menu.tsx` | **New** — hamburger drawer + settings |
| `src/components/app-shell.tsx` | uses `AppMenu` |
| `src/components/brand-mark.tsx` | bars helper; menu owned by AppMenu |
| `src/components/sheet-plan.tsx` | Sheet maps section before procedure steps |
| `src/components/next-cut-mode.tsx` | **New** — next incomplete cut card |
| `src/routes/_app/sticks.tsx` | shop MODE hints; NextCutMode wired |
| `src/routes/_app/sheets.tsx` | shop MODE_HINT; NextCutMode; stock grainAlong |
| `src/components/sheet-parts-editor.tsx` | Horizontal / Vertical / Either chips |
| `src/components/sheet-stock-chips.tsx` | 4×8 grain toggle |
| `src/components/grain-four-by-eight-icon.tsx` | **New** |
| `src/components/material-setup.tsx` | sheet grain H/V with 4×8 icon |
| `src/components/jobs-settings.tsx` | rip-then-crosscut label + hint |
| `src/components/not-found.tsx` | (already) AppShell + Back to Calc |

## Earlier files (morning batch)

| File | Change |
| --- | --- |
| `src/routes/_app/index.tsx` | Calc unit initializes from `settings.unitDisplay`; resyncs when settings change; local toggles do not persist |
| `src/components/calc-keypad.tsx` | `onUnitChange` instead of `patchSettings({ unitDisplay })`; `FRACTIONS` in ascending size order |
| `src/components/next-step-banner.tsx` | **New** — “Next step” banner + Sequence CTA |
| `src/lib/cutboss/license.ts` | Clearer gate copy; gate notice sessionStorage helpers |
| `src/components/unlock-panel.tsx` | Free-limit callout when arriving from Sequence |
| `src/components/stick-plan.tsx` / `sheet-plan.tsx` | Empty-plan EmptyPanel |
| `src/router.tsx` | `defaultNotFoundComponent: AppNotFound` |

## Notes

- Jobs → Settings owns durable `settings.unitDisplay` (print + paste parse unit + Calc starting unit).
- Calc keypad unit bar is ephemeral for the current Calc visit.
- Existing persisted `sheetsSequence: "by-sheet"` is kept; **new** installs / missing value default to rip-then-crosscut.
- Do **not** redeploy from Dig alone — Will feeds Grok Build.
- No outbound / no deploy from this pass.

## Calc texture restyle (2026-09-11 late) — implemented, not redeployed

Will ask: job-site calculator look — **smooth low-profile hardwood keys** (ebony / purpleheart / cherry) on a **gunmetal / brushed nearly-black metal** body; shop contrast; not chunky accounting calc.

### What changed

| File | Change |
| --- | --- |
| `src/styles.css` | Scoped `.cb-calc` tokens + brushed gunmetal body; CSS-only wood grain for `.cb-calc-key` (ebony), `.cb-calc-key-fn` (purpleheart), `.cb-calc-key-accent` (cherry); DisplayModeBar chip overrides; pressed/focus; `.cb-calc-display` recess; `.cb-calc-overlay` for tape |
| `src/components/calc-keypad.tsx` | Root `cb-calc` chrome; recessed display; wood face classes on all keys (numbers ebony, ops/fn purpleheart, =/FT/IN/→LIST/MR-active cherry) |
| `src/components/ui/button.tsx` | `keypad` / `keypadAccent` variants use wood face classes + low-profile `rounded-[0.4rem]` |
| `src/components/display-mode-bar.tsx` | Visible `focus-visible` ring (metal-scoped styles still apply under `.cb-calc`) |
| `src/components/calc-tape.tsx` | Overlay uses `.cb-calc-overlay` so tape stays readable on metal |

### Class names Dig can screenshot

- Wrapper / body: `.cb-calc`
- Display bezel: `.cb-calc-display`
- Ebony number/fraction keys: `.cb-calc-key` (also on `Button` `variant="keypad"`)
- Purpleheart fn/ops: `.cb-calc-key-fn`
- Cherry accents: `.cb-calc-key-accent` (also on `Button` `variant="keypadAccent"`)
- Tape: `.cb-calc-overlay`

### Verify

1. Open Calc route — metal panel around display + keypad; wood keys with subtle grain (no image assets).
2. Press keys — inset/darken pressed state; keyboard focus shows warm outline (`--cb-calc-focus`).
3. DisplayModeBar selected = cherry, unselected = ebony; labels still readable.
4. TAPE overlay remains solid dark (not washed into metal).
5. Sticks / Sheets / Jobs unchanged (styles scoped under `.cb-calc` or keypad-only variants).
6. `npx tsc --noEmit` clean.

**No redeploy** from Dig — Will feeds Grok Build.

## Zip for Grok Build

`/workspace/cutboss/cutboss-patched-2026-09-11.zip` — package.json at zip root (contents of `/workspace/cutboss/src/`). Rebuild zip after this evening batch if shipping.

## Crosscut-first sheets sequence (2026-09-11 late)

Will: do not blindly force rip-first — sometimes safer to **crosscut/blank before ripping** on a contractor table saw.

13. **`SheetsSequence` + `"crosscut-first"`**
    - Type: `"by-sheet" | "by-rip-width" | "crosscut-first"`
    - **Default unchanged:** `by-rip-width` (panel-saw / production rip-then-crosscut)
    - `migrate.ts` accepts `crosscut-first`; invalid → `by-rip-width`
    - ChipGroup (Sheets + Jobs settings): Rip then crosscut | Crosscut first | By sheet
    - MODE_HINT: when alone on contractor TS, full 4×8, weak/no outfeed — blank then rip
    - Packer: `crosscut-first` uses **by-sheet fill** (one sheet at a time); nest remains **guillotine rip-strips**. Honesty comments in `optimize/sheets.ts` — not a full stage-1 crosscut re-packer; procedure/next-cut/share-text order blanking (crosscuts) before rip checkboxes
    - Research: `/workspace/cutboss-qa/crosscut-first-research.md`

### Files (this pass)

| File | Change |
| --- | --- |
| `src/lib/cutboss/types.ts` | `crosscut-first` on `SheetsSequence` |
| `src/lib/cutboss/migrate.ts` | accept + fallback |
| `src/lib/optimize/sheets.ts` | pack fill + honesty comments + ripNote |
| `src/routes/_app/sheets.tsx` | Chip + MODE_HINT |
| `src/components/jobs-settings.tsx` | Chip + hint |
| `src/components/sheet-plan.tsx` | procedure order for crosscut-first |
| `src/components/next-cut-mode.tsx` | next incomplete prefers cuts before rip |
| `src/lib/cutboss/share-text.ts` | print order matches |
| `cutboss-qa/crosscut-first-research.md` | Dig memo (outside src) |

## Addendum 2026-09-12 — stick length QA + paste harden (Dig executor)

Live QA (`11-sticks-nextcut.png`): Sequence showed **head 12"** / **leg ~24-1/2"** on Job Sep 11 with yield 19% / leftover 155-1/2" (math matches those wrong cut lengths). OCR confirmed real on-screen strings, not a vision misread.

### Root cause (source)

**Not reproducible** as `81.5 → 24.5` / `32.25 → 12` in the paste(`N @ length`) → store ticks → `sequenceSticks` → `formatTicksCompact` path. Dig probe + new regression: ticks stay 1304/516 and cuts keep 81.5 / 32.25.

Fragile footguns found and hardened (likely contributed to live wrong lengths / future footguns):

1. **Paste without `@`:** `"2 81 1/2 leg"` previously ate leading `2` as the length (label got the remnant). Under **`decimal-ft`**, that became **24"** (qty×12); `"1 32 1/4 head"` → **12"**. Matches the live head-at-12" class of failure.
2. **`decimal-ft` bare number vs mixed fraction:** `"81.5"` → 978" (`quantityToInches`×12) while `"81 1/2"` stayed 81.5" (spaceMix). Unmarked bare values **> 16** now treat as **inches**; `6.75` / `8` / `16` still feet. Marked `6.75'` unchanged.

Live Job Sep 11 + 24.5/12 labels also consistent with **wrong/old job parts** after active-job flip (Sheets↔Sticks bottom nav does **not** call `setActiveJob`; Jobs card Sticks/Sheets **do** by design).

### Fixes

| File | Change |
| --- | --- |
| `src/lib/cutboss/parse-length.ts` | decimal-ft unmarked bare `> 16` → inches |
| `src/lib/cutboss/paste-parts.ts` | `splitQtyPrefix`: `qty length label` without `@` when whole-line only ate qty |
| `src/lib/cutboss/parse-length.test.ts` | decimal-ft harden + LengthEdit round-trip + no-@ paste |
| `src/lib/optimize/sticks.test.ts` | regression: paste 81.5/32.25 → sequence cuts never 24.5/12 |
| `src/components/app-menu.tsx` | portal backdrop + explicit **Close**; Dismiss/Close no longer trapped under header stacking |

### MEDIUM

- **App menu Close/Dismiss:** fixed (portal + Close button). Escape still works.
- **activeJobId Sheets↔Sticks flip:** no route-driven setter found; not changed. Jobs list Sticks/Sheets buttons still `setActiveJob` before navigate (intentional).

### Proof

- `npx tsx --test src/lib/cutboss/parse-length.test.ts src/lib/optimize/sticks.test.ts` — green (incl. regression).
- `npx tsc --noEmit` — clean.
- No redeploy.


## Addendum 2026-09-12 — sequencer grain labels + nest invalidate (Dig executor)

Will YES via Alfred. Source-only; **no redeploy**. Memo: `/home/box/floors/ventures/drafts/cutboss-sequencer-grain-nest-2026-09-12.md`. Proofs: `/workspace/cutboss-qa/sequencer-play-2026-09-12/`.

### BUG 1 — Grain vertical backwards (Will wins)

**Root cause:** UI mapped Horizontal↔`grainAlong:"length"` (96″) and Vertical↔`width` (48″). Will: **Vertical = long/96″ edge**, **Horizontal = short/48″ edge**. Part chips had the same inversion (`with-sheet`→Horizontal).

**Fix:** Remap labels only (optimizer axis semantics unchanged):

| Control | Value | Will label |
| --- | --- | --- |
| Sheet grainAlong | `length` | Vertical |
| Sheet grainAlong | `width` | Horizontal |
| Part grain | `with-sheet` | Vertical |
| Part grain | `across` | Horizontal |
| Part grain | `dont-care` | Either |

### BUG 2 — Sheet size → nest unchanged

**Root cause:** Nest UI is `lastSequence` only. `setSheetStockQty` already nulled `lastSequence`, but `patchSheetMaterial` could change packing fields (incl. `stockSheets` / `grainDefault`) without clearing, so a stale plan could remain.

**Fix:** `patchSheetMaterial` auto-nulls `lastSequence` when packing-affecting keys change; `setSheetStockQty` still nulls; tests assert clear. User sees Next step / Sequence again, then nest uses new stock.

### BUG 3 — Grain direction → nest unchanged

**Root cause:** Same stale-`lastSequence` class. Stock chips / material `onGrainAlong` already passed `lastSequence:null`; part `patchSheetPart` already cleared; **`grainDefault` did not**. Hardening covers grainAlong/grainDefault even if a caller forgets.

**Fix:** Invalidate on grainAlong + grainDefault + part grain; re-Sequence applies current grain via optimizer (`orients` already keyed on `grainAlong`).

### Files

| File | Change |
| --- | --- |
| `src/lib/cutboss/labels.ts` | Will H/V mapping; `SHEET_GRAIN_ALONG_*` |
| `src/lib/cutboss/labels.test.ts` | **New** mapping tests |
| `src/components/grain-four-by-eight-icon.tsx` | Comment + `alongLongEdge` |
| `src/components/material-setup.tsx` | Vertical=96″ / Horizontal=48″ copy + chips |
| `src/components/sheet-stock-chips.tsx` | Titles via `SHEET_GRAIN_ALONG_TITLE` |
| `src/components/sheet-parts-editor.tsx` | Part help text aligned |
| `src/lib/cutboss/store.ts` | `patchSheetMaterial` packing invalidate |
| `src/lib/cutboss/store.test.ts` | stock qty / grain clear tests |
| `src/routes/_app/sheets.tsx` | Meta copy; grainDefault clears seq |
| `src/lib/cutboss/types.ts` | grainAlong Will comment |
| `src/lib/optimize/sheets.ts` | Grain comment |
| `src/lib/optimize/sheets.test.ts` | grainAlong / stock / part grain / orients |
| `scripts/sequencer-grain-nest-play.ts` | **New** local proof runner |

### Proof

- `npx tsc --noEmit` — clean
- `npx tsx --test src/lib/cutboss/labels.test.ts src/lib/cutboss/store.test.ts src/lib/optimize/sheets.test.ts` — green
- `npx tsx scripts/sequencer-grain-nest-play.ts` — diffs all true → `cutboss-qa/sequencer-play-2026-09-12/`
- Live Sequence UI: free-tier may block; local optimizer + source proofs preferred

**No redeploy.**


## Addendum 2026-09-12 — Calc wood grain photo tiles (Dig executor)

Will YES via Alfred. Source-only; **no redeploy**. Memo: `/home/box/floors/ventures/drafts/cutboss-calc-wood-grain-2026-09-12.md`. Proofs: `/workspace/cutboss-qa/calc-wood-grain-2026-09-12/`.

### Change

Replace CSS-only ebony/purpleheart/cherry washes on `.cb-calc*` keys with **compressed wood-grain WebP tiles** + darken overlays. **CLR** gets exclusive **maple** class (`.cb-calc-key-clr`) — light grain, dark text — so it pops vs dark keys. Other secondary keys stay purpleheart; numbers ebony; accents cherry. Unit chips under Calc also use ebony/cherry tiles.

### Files

| File | Change |
| --- | --- |
| `public/calc-wood/ebony.webp` | New ~3.2KB grain tile |
| `public/calc-wood/purpleheart.webp` | New ~4.1KB |
| `public/calc-wood/cherry.webp` | New ~6.4KB |
| `public/calc-wood/maple.webp` | New ~4.9KB (CLR only) |
| `src/styles.css` | Tile backgrounds + overlays; `.cb-calc-key-clr` |
| `src/components/calc-keypad.tsx` | `wood: "maple"` → `cb-calc-key-clr` for CLR |

### Proof

- `npx tsc --noEmit` — clean
- Local Vite + Chrome headless after shots in `cutboss-qa/calc-wood-grain-2026-09-12/`
- CLR maple exclusive confirmed visually + in source (`wood: "maple"` once)

**No redeploy.**

## Addendum 2026-09-12 — Calc wood grain REAL photographic CC0/PD (Dig executor)

Will YES via Alfred. Replaces procedural Pillow tiles Will rejected. Source-only; **no redeploy, no commit**. Memo: `/home/box/floors/ventures/drafts/cutboss-calc-wood-grain-2026-09-12.md`. Proofs: `cutboss-qa/calc-wood-grain-2026-09-12/04-real-search-*.png`.

### Sources

| Tile | License | Source |
| --- | --- | --- |
| maple.webp | CC0 | Poly Haven white_maple_veneer |
| ebony.webp | CC0 | Poly Haven black_oak_veneer (near-black grade) |
| purpleheart.webp | Public domain | Wikimedia Amarant_001.jpg |
| cherry.webp | CC0 | Poly Haven lacquered_cherry_wood (lifted) |

### Change

- Replace `public/calc-wood/*.webp` with photographic crops (~8–24KB each; total ~68KB)
- Ease `.cb-calc*` darken overlays in `styles.css` so pores/figure remain visible
- Paths unchanged; CLR remains sole maple face

### Proof

- `npx tsc --noEmit` — clean
- Local Vite + Playwright Chrome screenshots `04-real-search-*`

**No redeploy.**


## Addendum 2026-09-12 — Calc decimal modes + single-unit display (Dig executor)

Will YES via Alfred. Source-only; **no redeploy, no commit**. Memo: `/home/box/floors/ventures/drafts/cutboss-calc-decimal-display-2026-09-12.md`. Proofs: `/workspace/cutboss-qa/calc-decimal-2026-09-12/`.

### Root cause

1. **Fraction lock in IN DEC** — `formatDecimalIn` used `roundToPrecision(..., settings.precision)` (1/16″) then rendered as decimal.
2. **Dual readout** — `calc-keypad` showed `formatSecondary` glance under the big number.
3. **Unit switch** — already converted inches; free-decimal fix makes converted decimal strings correct.

### Files

| File | Change |
| --- | --- |
| `src/lib/cutboss/format.ts` | Free decimal IN/FT/MM formatters (no sixteenth snap) |
| `src/components/calc-keypad.tsx` | Remove secondary dual-unit glance; error-only subline |
| `src/lib/cutboss/format.test.ts` | Free-decimal + single-unit tests |
| `src/lib/cutboss/calc-engine.test.ts` | Entry past 4 places + unit-switch proof |

### Proof

- `npx tsc --noEmit` — clean
- `npx tsx --test src/lib/cutboss/format.test.ts src/lib/cutboss/calc-engine.test.ts` — 34 pass
- Local Vite + Playwright: `cutboss-qa/calc-decimal-2026-09-12/02-in-dec-1.2345.png` etc.

**No redeploy.**


## Addendum 2026-09-12 — Calc phone-style expression primary (Dig executor)

Will YES via Alfred. Source-only; **no redeploy, no commit**. Memo: `/home/box/floors/ventures/drafts/cutboss-calc-expression-display-2026-09-12.md`. Proofs: `/workspace/cutboss-qa/calc-expression-display-2026-09-12/`.

### Root cause

Expression lived on muted `topLine`; big face showed lone operand/result — opposite of phone-calc.

### Files

| File | Change |
| --- | --- |
| `src/lib/cutboss/calc-engine.ts` | `primaryDisplay` — running expr while building; result after `=` |
| `src/components/calc-keypad.tsx` | Big = `primaryDisplay`; drop secondary preview `topLine`; keep `M` + error |
| `src/lib/cutboss/calc-engine.test.ts` | Mid-expr + post-equals primary assertions |

### Proof

- `npx tsc --noEmit` — clean
- `npx tsx --test src/lib/cutboss/calc-engine.test.ts` — 25 pass
- Local Vite + Playwright: mid `6.25"+3.25`, post-`=` `9.5"`

**No redeploy.**


## Addendum 2026-09-12 — Calc classic repeat-equals (Dig executor)

Will YES via Alfred. Source-only; **no redeploy, no commit**. Memo: `/home/box/floors/ventures/drafts/cutboss-calc-repeat-equals-2026-09-12.md`. Proofs: `/workspace/cutboss-qa/calc-repeat-equals-2026-09-12/`.

### Root cause

`onEquals` treated missing second entry as RHS `0` and cleared `op` with no stored last operand — so `7 + =` stayed 7 and further `=` could not repeat.

### Files

| File | Change |
| --- | --- |
| `src/lib/cutboss/calc-engine.ts` | `lastOp`/`lastRhs`; pending-unary on `op` then `=`; consecutive `=` re-applies |
| `src/lib/cutboss/calc-engine.test.ts` | `7 + = = =` → 14/21/28; `5 × = =` → 25/125; `7 + 3 = =` → 13 |

### Proof

- `npx tsc --noEmit` — clean
- `npx tsx --test src/lib/cutboss/calc-engine.test.ts` — 28 pass
- Local Vite + Playwright: face `14"` / `21"` / `28"` / `25"`

**No redeploy.**


## Addendum 2026-09-12 — Calc FT-IN Construction-Master ÷ units (Dig executor)

Will YES via Alfred (scope expanded: FT-IN tagging for + − × ÷; length÷length → unitless). Source-only; **no redeploy, no commit**. Memo: `/home/box/floors/ventures/drafts/cutboss-calc-divide-units-2026-09-12.md`. Proof: `/workspace/cutboss-qa/calc-divide-units-2026-09-12/proof.txt`.

### Root cause

`mulDivScalar` already did bare=scalar / FT-IN-chunk=length for ×÷ math, but equals always stored/formatted via `formatConv` as inches — so `6' ÷ 2' =` showed `3"` instead of unitless `3`.

### Files

| File | Change |
| --- | --- |
| `src/lib/cutboss/format.ts` | `formatUnitless` |
| `src/lib/cutboss/calc-engine.ts` | `resultUnitless`; length÷length → unitless display; clear on CLR / +/−/× / new entry |
| `src/components/calc-tape.tsx` | Unitless tape results |
| `src/lib/cutboss/calc-engine.test.ts` | FT-IN ÷/×/± cases |

### Proof

- `npx tsc --noEmit` — clean
- `npx tsx --test src/lib/cutboss/calc-engine.test.ts` — 35 pass
- Before: `6 FT ÷ 2 FT =` → `3"`; after → `3`. `10'6" ÷ 15"` → `8.4` unitless; `÷ 15` stays length.

**No redeploy.**

## Calc batch-100 engine fixes (2026-09-12) — Dig, not redeployed

Will YES via Alfred. Source-only. Batch harness found 3 failures → 2 root bugs fixed → **500/500 green**.

### Bugs

1. **Chained ± flushed on ×÷ key** — `onOperator` used the *newly pressed* op to decide `mulDivScalar` vs `liveInches`. So `100 + 50 − 25 ×` in MM subtracted raw `25` (not 25 mm); same footgun in FT DEC (`0.5` as inches).
2. **Pending-unary ×÷ in MM / FT DEC** — `5 × =` multiplied inches×inches instead of the display scalar (`5`), so MM showed ~0.98 mm instead of 25 mm; repeat-equals compounded the error.

### Patch

| File | Change |
| --- | --- |
| `src/lib/cutboss/calc-engine.ts` | `inchesToQuantity`; chain flush keys off `s.op`; pending-unary `×÷` RHS = display-unit scalar; tape RHS scalar |
| `src/lib/cutboss/calc-engine.test.ts` | 4 regressions (mm/FT DEC chain + unary ×) |
| `scripts/calc-batch-100.ts` | New ~100×5 reproducible batch |

### Proof

- Artifacts: `/workspace/cutboss-qa/calc-batch-100-2026-09-12/`
- Memo: `/home/box/floors/ventures/drafts/cutboss-calc-batch-100-2026-09-12.md`
- `npx tsx scripts/calc-batch-100.ts` — 500/500
- `npx tsx --test src/lib/cutboss/calc-engine.test.ts` — 39 pass
- `npx tsc --noEmit` — clean

**No redeploy.**


## Addendum 2026-09-12 — Calc FT-IN bare RHS display (Dig executor)

Will YES via Alfred. Source-only; **no redeploy, no commit**. Memo: `/home/box/floors/ventures/drafts/cutboss-calc-ftin-bare-display-2026-09-12.md`. Proofs: `/workspace/cutboss-qa/calc-ftin-bare-display-2026-09-12/`.

### Root cause

Unit-chip change (`IN`→`FT-IN`) committed bare ×÷ pending via `shownInches`→`formatConv` as a length chunk (`15` → `1' 3"`), so primary/tape replayed FT-IN instead of plain digits.

### Files

| File | Change |
| --- | --- |
| `src/lib/cutboss/calc-engine.ts` | `applyUnitDisplayChange` (bare ×÷ stays digits); `primaryDisplay` spaces around op |
| `src/components/calc-keypad.tsx` | Unit effect → `applyUnitDisplayChange` |
| `src/lib/cutboss/calc-engine.test.ts` | Mid `÷ 15` / `× 2`; post-`=` length; chip-switch bare RHS |

### Proof

- `npx tsc --noEmit` — clean
- `npx tsx --test src/lib/cutboss/calc-engine.test.ts` — 44 pass
- `npx tsx scripts/calc-batch-100.ts` — 500/500
- Local Vite + Playwright: face `15' 5" ÷ 15` / `1' 5/16"` / `6' 0" × 2`

**No redeploy.**

## Addendum 2026-09-12 — Calc FT-IN readout format (Dig executor)

Will YES via Alfred. Source-only; **no redeploy, no commit**. Memo: `/home/box/floors/ventures/drafts/cutboss-calc-ftin-format-2026-09-12.md`. Proofs: `/workspace/cutboss-qa/calc-ftin-format-2026-09-12/`.

### Root cause

`formatFtInFrac` painted `F'\u00a0…"` (space, omit zero inches, trailing inch mark) so `15'5" ÷ 15` showed `1' 5/16"` instead of Will’s `1'-0⁵/16`.

### Files

| File | Change |
| --- | --- |
| `src/lib/cutboss/format.ts` | Dash FT-IN `F'-I` / `F'-0ⁿ/d` + superscript numerators; compact kerf via `formatInFrac` |
| `src/lib/cutboss/parse-length.ts` | Parse dash + superscript for LengthEdit round-trip |
| `src/lib/cutboss/format.test.ts` / `calc-engine.test.ts` / `parse-length.test.ts` | Expected strings |

### Proof

- `npx tsc --noEmit` — clean
- format + parse + calc-engine tests — pass
- `npx tsx scripts/calc-batch-100.ts` — 500/500
- Local Vite + Playwright: face `1'-0⁵/16` after `15 FT 5 IN ÷ 15 =`

**No redeploy.**


## Addendum 2026-09-12 — Calc FT-IN fraction glyphs (Dig executor)

Will YES via Alfred. Source-only; **no redeploy, no commit**. Memo: `/home/box/floors/ventures/drafts/cutboss-calc-fraction-glyphs-2026-09-12.md`. Proofs: `/workspace/cutboss-qa/calc-fraction-glyphs-2026-09-12/`.

### Root cause

`formatFtInFrac` painted superscript numerator + ASCII `/` + normal-size denominator (`⁵/16`) — half-baked vs Will’s vulgar / small-both ask.

### Files

| File | Change |
| --- | --- |
| `src/lib/cutboss/format.ts` | Vulgar `¼½¾⅛⅜⅝⅞` + else `ⁿ⁄ₘ` (U+2044 super⁄sub); `formatFracGlyph` / `toSubDigits` |
| `src/lib/cutboss/parse-length.ts` | Round-trip vulgar + super⁄sub; legacy `ⁿ/d` still parses |
| tests | format / parse-length / calc-engine expected strings |

### Proof

- `npx tsc --noEmit` — clean
- format + parse + calc-engine — pass
- `npx tsx scripts/calc-batch-100.ts` — 500/500
- Local Vite + Playwright: face `1'-0⁵⁄₁₆`, `6'-9½`, `0'-8⅜`

**No redeploy.**


## Addendum 2026-09-12 — Dig polish (desktop / settings / fraction / unlock)

Will YES via Alfred. Source-only; **no redeploy, no commit**. Memo: `/home/box/floors/ventures/drafts/cutboss-dig-polish-2026-09-12.md`. Proofs: `/workspace/cutboss-qa/dig-polish-2026-09-12/`.

### Scope

Must-ship polish only. **Do not** hunt job delete (Alfred overturned Studio FAIL; live delete PASSes). Optional `deleteJob` store unit tests added.

### Files

| File | Change |
| --- | --- |
| `src/components/app-shell.tsx` | `.cb-app-stage` + `max-w-2xl` `.cb-app-frame`; host-clearance header |
| `src/styles.css` | Stage field; `.cb-app-shell-header` pad under host pill; `.cb-calc-readout` weight/size |
| `src/components/app-menu.tsx` | Single drawer scroll; compact settings; Jobs `#settings` CTA |
| `src/components/jobs-settings.tsx` | `compact` prop (precision/units/theme only in menu) |
| `src/components/calc-keypad.tsx` | `cb-calc-readout` class on primary face |
| `src/components/unlock-panel.tsx` | Post-free + restore messaging; monetization kept |
| `src/lib/cutboss/store.test.ts` | `deleteJob` non-last / last→fresh / active-among-many |

### Host chrome

Pill is platform-injected — **not** CSS-hidden (AGENTS.md). In-app only: top pad + z-index so CutBoss header clears it. Removing Remix / “Created with Grok” is a project branding setting.

### Proof

- `npx tsc --noEmit` — clean
- `npx tsx scripts/calc-batch-100.ts` — **500/500**
- `npx tsx --test src/lib/cutboss/store.test.ts` — 11 pass
- Local Vite + Playwright: frame width 672; settings `nestedActiveScroll=0`; face `1'-0⁵⁄₁₆` @ font-weight 700
- Zip: `/workspace/cutboss-patched-2026-09-12-v16.zip`

**No redeploy.**


## Addendum 2026-09-12 — Dig desktop frame harden + settings verify

Will YES via Alfred. Source-only; **no redeploy, no commit**. Memo: `/home/box/floors/ventures/drafts/cutboss-dig-desktop-settings-2026-09-12.md`. Proofs: `/workspace/cutboss-qa/dig-desktop-settings-2026-09-12/`.

### Why

Alfred r2: Dig polish stage gutters still ≈ `--cb-bg` — redeploy of prior CSS would not clear Studio “framed product” bar. Settings nest already fixed in source; verify only.

### Files

| File | Change |
| --- | --- |
| `src/components/app-shell.tsx` | `max-w-3xl` frame; drop `bg-bg` (panel bg from CSS `--cb-surface`) |
| `src/styles.css` | `--cb-stage-void` darker floor + vignette; frame surface + hairline + elevation `@media (min-width: 48rem)`; light-mode counterparts |
| `src/components/app-menu.tsx` | **no edit** — confirmed single drawer scroll, no nested `max-h` |

### Untouched

Calc math, delete, unlock monetization, fraction format.

### Proof

- `npx tsc --noEmit` — clean
- `npx tsx scripts/calc-batch-100.ts` — **500/500**
- Local Vite 1440×900: frame **768px**; gutter pixel `[5,4,4]` ≠ panel; `stageBg` ≠ `frameBg`; settings `nestedActiveScroll=0`
- Zip: `/workspace/cutboss-patched-2026-09-12-v17.zip`

**No redeploy.**

## Addendum 2026-09-12 — Calc FT-IN fraction vertical clip

Will YES via Alfred. Source-only; **no redeploy, no commit**. Memo: `/home/box/floors/ventures/drafts/cutboss-calc-fraction-clip-2026-09-12.md`. Proofs: `/workspace/cutboss-qa/calc-fraction-clip-2026-09-12/`.

### Why

Live `1'-0⁵⁄₁₆` clipped subscript **₁₆** at bottom of calc display. Root: `leading-none` + `truncate`/`overflow:hidden` + `line-height: 1.05` too tight for Unicode super⁄sub.

### Files

| File | Change |
| --- | --- |
| `src/styles.css` | `.cb-calc-readout` lh **1.35** + padding-block; `overflow: visible`. `.cb-calc-readout-x` wrapper for `overflow-x: auto` only |
| `src/components/calc-keypad.tsx` | Drop `truncate` + `leading-none`; wrap readout; display pad `pt-3 pb-3` |

Format strings unchanged (`F'-0ⁿ⁄ₘ` / vulgar).

### Proof

- `npx tsc --noEmit` — clean
- Local Vite + Playwright: face `1'-0⁵⁄₁₆`; lhRatio 1.35; readout overflow visible
- Mid-display crop: `/workspace/cutboss-qa/calc-fraction-clip-2026-09-12/01-mid-display-1ft-0-5-16-crop.png`

**No redeploy.**

## 2026-09-13 layout+frac (Dig via Alfred)
- Menu → BottomNav; no top header/job name; keypad formatFracGlyph
