# Recovered source: OneSixteenth (formerly CutBoss)

Saved 2026-12-06 from Will's Google Drive. Nothing in this folder is deployed.
The live site is still served from `docs/` on `main`.

## What's here

| Folder | Drive file it came from | What it is |
|--------|-------------------------|------------|
| `2026-09-14-full-app/` | `cutboss-calc-pemdas-stable-display-2026-09-14-build.zip` | Full app source: calculator, the Sticks and Sheets optimizers ("Sequence"), offcut vault, jobs, unlock screen |
| `2026-09-20-calculator/` | `onesixteenth-play-prep-2026-09-20.zip` | Calculator-only source (Sequence was removed on 2026-09-18) plus the Google Play prep pack: Capacitor Android project, listing text, icons, screenshots |

Which folder is newest for what:

- **Optimizer** (`src/lib/optimize`, the sticks and sheets routes and components): only in the Sept 14 folder.
- **Calculator** (calc engine, keypad, haptics, negative display, FT-IN work): the newest copy is in the Sept 20 folder under `web-app/src`.
- **Neither folder has the fixes from 2026-12-03.** Those were patched into the built files (see `/patch` and the root README) and still have to be made in source.

## Left out on purpose

- `node_modules`
- `AGENTS.md`, `.grok/`, `.project_id`, `.node_modules.lock`, `*.log`: Grok Build platform files, not app source
- Generated Android copies that the Android project's own `.gitignore` excludes: `android/app/src/main/assets/`, `android/app/src/main/res/xml/config.xml` and `android/capacitor-cordova-android-plugins/`. Running `npx cap sync android` recreates them from `web-app/www/`, which is saved here.

Everything else matches the Drive archives file for file.

## Tests (run 2026-12-06 on Node 22, dependencies not installed)

- Sept 14 folder, calculator and optimizer tests: 133 of 134 pass.
- Sept 20 folder, calculator tests: 119 of 120 pass.

The one failure in each is `store.test.ts`, which needs the `zustand` package. It is a missing dependency in the test run, not a math failure.

```
node --experimental-strip-types --test src/lib/cutboss/*.test.ts src/lib/optimize/*.test.ts
```

## Still in Drive, not saved here

- `grok-workspace-09-18.zip` (17 MB): the full app as of Sept 18, just before Sequence was removed. It is newer than the Sept 14 folder, but too large to pull through the Drive connector.
- `cutboss-calc-only-2026-09-18...19` zips (about 15 MB each).
- `cutboss-patched-2026-09-11` through `-09-12-v18`, the Sept 13 zips, haptics (Sept 15) and negative-display (Sept 16).
- "CutBoss stress test, Dig QA memo (2026-09-11)" (Google Doc).

## Decisions so far (Will, 2026-12-06)

- The app is named **OneSixteenth**.
- **Support 32nds.** Today the Precision setting already offers 4ths, 8ths, 16ths and 32nds for the readout, but the keypad's fraction keys stop at sixteenths and the cut list stores lengths in sixteenths (`TICKS_PER_INCH = 16`).
- **Keypad look:** more dimension on the wood keys, and adjacent keys of the same species grain-matched.
- **Key species follow a common calculator's color grouping** (confirmed against the live build):
  - Ebony: digits, decimal point, fraction keys, unselected unit tabs
  - Purpleheart: operators (÷ × − + and the fraction slash), plus TAPE, CONV, M+, MR, MC and BACK
  - Maple: CLR
  - Cherry: =, FT, IN and the selected unit tab

### Keypad notes for the rebuild

- Each key shows a slice of one image per species (`background-size: 400% 400%`, positioned by column and row). The digit block and the fraction block reuse the same slices, and the top rows use scattered positions, so grain does not carry across neighbors today.
- The four wood images are 256 x 256 px. On a phone they are stretched roughly four times, which is a large part of why the keys look soft and flat. Grain matching needs larger source images.
- Keys have one thin drop shadow and no bevel or pressed depth.

## Proposed, not decided

- Bring the Sticks and Sheets optimizer back into the app.
- Remove the Grok template parts (sign-in, database, server, multiplayer) so the app runs offline with nothing behind it.
- Add a cabinet run and filler tool.
