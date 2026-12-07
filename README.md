# OneSixteenth

Shop math for trim and cabinet work: a feet-inch-fraction calculator with a tape, cut lists
that plan your cuts (Sticks for lineal stock, Sheets for sheet goods) with a vault for
leftovers, and a cabinet run and filler tool. Runs in the browser, works offline, and keeps
everything on the device. No account, no server.

**Live:** https://williamkgood2-web.github.io/cutboss/

The live site is built from the source in this repo. It replaced the patched copy of the
Grok build on 2026-12-06 (see History at the end).

## Run it

Needs Node.js 22 or newer.

```
npm install
npm run dev        # work on it, with live reload
npm test           # calculator, cut list and optimizer tests
npm run build      # writes the finished site to dist/
npm run build:pages  # writes the site GitHub Pages serves, to docs/
npm run preview    # open the built site locally
```

## Publish a change

GitHub Pages serves the `docs/` folder on `main`.

1. Make the change in `src/` and run `npm test`.
2. Run `npm run build:pages`. It rebuilds `docs/` from scratch.
3. Commit the source and `docs/` together and get them onto `main`. The site updates in
   about a minute. A phone that already has the app picks up the new version on its next
   visit with a signal.

## What's where

- `src/lib/cutboss/`: the calculator math, formatting, jobs, saved data, and their tests
- `src/lib/optimize/`: the Sticks and Sheets cut planners and their tests
- `src/lib/run/`: the cabinet run and filler math, its tests, and the working run's saved state
- `src/pages/`: the Sticks, Sheets, Run and Jobs screens
- `src/components/paste-box.tsx`: the Paste box on Sticks and Sheets, with "From a photo" and
  the review step. `src/lib/cutboss/paste-parts.ts` reads the lines
- `src/components/`: everything the screens are built from. `calc-keypad.tsx` is the calculator
- `src/lib/route.ts`: the six screens and their addresses (`#/`, `#/sticks`, `#/sheets`,
  `#/run`, `#/jobs`, `#/settings`)
- `src/lib/wood.ts` and the "Hardwood keys" section of `src/styles.css`: the keypad look
- `src/assets/wood/`: the four wood boards the keys are cut from (1440 x 2752)
- `design/wood/`: full-size masters of the boards (2160 x 4128)
- `tools/wood/`: the Python scripts that draw the boards
- `public/sw.js`: keeps a copy of the app on the device so it opens with no signal. The build
  (`vite.config.ts`) lists every built file in it, so the whole app is saved on the first visit
- `docs/`: the built site that GitHub Pages serves. Written by `npm run build:pages`; do not
  edit it by hand
- `legacy/patch/`: how the first GitHub copy was made (see History). Retired
- `server.mjs`, `Start CutBoss.cmd`: serve `docs/` locally at the same address GitHub uses
  (http://localhost:5179/cutboss/)

## The keypad

Each species is one board the size of the whole keypad, and every key shows the part of its
board that sits under it. Grain runs through neighboring keys, and the gaps swallow it like a
saw kerf. Species follow a common calculator's color grouping: ebony for numbers, purpleheart
for operators and functions, cherry for the keys that commit (=, FT, IN), maple for CLR.

The boards are drawn by `tools/wood/gen_wood2.py`, not photographed. To swap in photos of real
boards, replace the four files in `src/assets/wood/` with images of the same proportions
(360 : 688, grain running left to right).

## The cut list

Sticks, Sheets, the offcut vault and Jobs come from the 2026-09-14 source (see the
`source-recovery` branch), moved onto plain code: no sign-in, database, server or router
library. The planners give the same plans as the September code at default settings; that was
checked by running one job through both.

What changed on the way in:

- **Lengths are stored in 64ths** (`TICKS_PER_INCH` in `src/lib/cutboss/units.ts`), so a 32nd,
  and half of one, is exact. They were sixteenths. Data and backups saved before store
  version 7 are multiplied by 4 on the way in (`scaleLegacyTicks` in `migrate.ts`).
- **A stored length never prints rounded.** A 13/32 part shows as 13/32 even with Settings on
  1/16 (`exactPrecision` in `format.ts`).
- **The Sheets planner no longer rounds a part coarser than 1/32.** It used to tidy sizes onto
  the Precision setting, which could move a part by 1/8 or 1/4.
- **32nds are typed with the "/" key**, the Construction Master way: 5, IN, 13, /, 32.
- **"→ LIST" is back on the calculator.** It sends the length on screen to the active job. It
  refuses an area, a volume or a plain number.
- **The unlock offer opens where you are standing**, as a sheet over Sticks, Sheets or Jobs,
  with "Not now" to go back to the cut list untouched. It used to send you to another page.
- **Saved data has its own key** (`onesixteenth` in localStorage). The old calculator-only app
  on the same site uses `cutboss`; this app reads that once to carry settings, memory and tape
  over, and never writes to it, so the two cannot damage each other's data.

Not connected yet:

- **Payment.** The "$19.99 lifetime" button sets the unlock on the device and charges
  nothing. A checkout has to be connected before this is sold.

### Truck first

Sticks and Sheets use what is on the truck before they buy (2026-12-07). The counts you set
under "On the truck" are real stock, not just a discount on the buy list.

- **A new stick or sheet comes off the truck whenever one there fits the part.** One is bought
  only when the truck has nothing left that fits. Vault leftovers still go first.
- **Each stick and sheet in the plan says "on truck" or "buy".** The plan lists what to pull
  under "From the truck", and the shared text carries the same lines.
- **By room** still gives each room its own sticks. Before it buys, it uses the room left on a
  truck stick an earlier room started, and says "rooms mixed on stick N".
- **Sheets** picks, between ripping the long way and the short way, the one that buys fewer
  sheets.
- **With nothing on the truck, plans are the same as before.** That was checked by running
  10,500 random jobs through the old and new planners.
- **Truck counts do not go down after you cut.** Set them by hand, as before.
- A plan saved before this date opens as it was, with no "on truck" or "buy" labels. Sequence
  again to get them. Nothing in the saved data changed shape; the label is one optional field
  (`fromTruck`), so the store version did not move.

The code is `truckFree`, `pickTruckLength` and `preferTruck` in `src/lib/optimize/sticks.ts`,
`pickStock` and `preferTruck` in `src/lib/optimize/sheets.ts`, and `src/lib/cutboss/truck.ts`
for the labels.

### From a photo

The app does not read photos itself. "From a photo", next to "Paste list" on Sticks and Sheets,
hands the user a prompt to give to their own AI app (ChatGPT, Gemini, Copilot, Claude or
another) along with a photo of their list. The AI types the list out in the form the Paste box
reads, and the user pastes the answer back (2026-12-07).

- **The app still sends nothing anywhere.** The photo goes to whichever AI app the user chose.
  There is no server, key or cost on our side. That one step needs a signal.
- **The prompt** is in `src/lib/cutboss/photo-prompt.ts`, one for Sticks and one for Sheets. It
  asks for one part per line, sizes copied as written with their unit mark, and a `?` on any
  line where the AI is not sure of a number. Its example lines are read by the real paste reader
  in `photo-prompt.test.ts`, so the prompt and the reader cannot drift apart unnoticed.
- **Every paste is reviewed before it is added**, typed ones too. Each line is shown as the app
  understood it. A line marked `?` is left unticked until the user ticks it. A line the app
  could not read is shown in red with the reason and left out. Any line can be fixed in place
  with the pencil. Nothing reaches the cut list until "Add".
- **The reader ignores what an AI wraps around its answer:** an opening sentence, code-block
  marks, bullets, list numbers, bold marks (`unwrapPastedLine` in `paste-parts.ts`).
- **Counts written other ways are read:** `(2) 81 1/2 leg`, `2 pcs 81 1/2 leg`, and
  `2 legs @ 6'-9 1/2"`. That last one used to come in, without warning, as a single 2" part.
- A line with no number in it (a heading, a room name on its own) is skipped.

Not checked yet: the prompt has been tested against the reader, not against a real AI app with
a real photo. See "Still to do".

Worth checking on a real job:

- **Truck first can cost an extra stick.** With two 8-footers on the truck it uses them, even
  where one bought 16-footer would be tidier. In 6,000 random Sticks jobs with truck stock the
  new planner bought less lumber than the old one in 56%, the same in 42%, and more in 2%
  (never by more than one 8-footer).

## Cabinet run and filler

The Run screen has two halves.

- **Run:** wall width minus boxes and appliance openings gives what is left, split across the
  number of fillers you set. The split lands on the fraction chosen in Settings, so every
  width is one you can set a saw to: 3 1/16" across two fillers is 1 9/16" and 1 1/2", and
  they always add up to the leftover exactly. Boxes wider than the wall are called out with
  how much they are over.
- **Scribe a filler:** enter the gap from the box to the wall at the top, middle and bottom
  (middle is optional) and how much to leave on for scribing. It gives the rip width (widest
  gap plus the allowance), how far the wall runs out, and what comes off at each height.

It is a first version, built from a description and not yet checked against a real install.
It is free (no unlock). The working run is kept on the device under its own key
(`onesixteenth-run`) and is not tied to a job yet. There is no standards check (maximum
filler width, for example).

## The calculator

- Calculator, tape, memory, unit modes, settings and backup, carried over from the newest
  source (2026-09-20) with every tie to the Grok template removed
- New keypad: grain-matched boards, key depth, press travel
- Offline support, and one build that runs from any folder
- Escape closes Tape, the menu's second "Settings" is "Quick settings", Settings lives at
  `#/settings`, and errors show in the top line of the display without moving the keys
- All of the 2026-12-03 fixes are now in source with tests (they used to exist only as
  patches to the built files): CLR after an error starts over; units follow the math
  (in × in = sq in, sq in ÷ in = in, in ÷ in = a plain number, cu in / cu ft, mm² / m²);
  CONV says what it is showing and outlines that unit's tab; a second fraction key replaces
  the first; "≈" marks a result rounded to the chosen fraction; the finished problem stays
  in the top line after "="
- On the IN tab the readout shows what you type while you type it (2026-12-07). It used to
  show a running total that counted a half-typed fraction as whole inches: 3, FT, 3, IN, 3, /,
  16 read 39", 42", 39", 42", then 39-3/16". It now reads 39", 39" 3, 39" 3/, 39" 3/16, the
  way the FT-IN tab always has. The answers were never wrong and have not changed
  (`formatInOperand` in `calc-engine.ts`)
- One change from the December patch: metric volumes switch from cm³ to m³ at 0.1 m³, not
  0.001 m³. The old switch point rounded 1234 cm³ to 0.0012 m³.

## Still to do

- Connect a checkout to the unlock. Until then the "$19.99 lifetime" button unlocks with no
  charge.
- Check the cabinet run and filler tool against a real install.
- Try "From a photo" on a real handwritten list and a real printout, in two or three AI apps.
  If an app answers in a form the review step flags, adjust the prompt in `photo-prompt.ts`.
- Photograph real boards for the keys (drop-in replacement, see The keypad).

---

# History: the patched copy (retired)

Until 2026-12-06 the live site was a patched copy of the built files from the original Grok
app (https://cutboss.grok.me), because Grok only served the built app and not its source.
The source was later recovered from Drive (branch `source-recovery`) and the app was rebuilt
from it, which is what this repo now holds.

## What the patches fixed

These fixes are all in the source now, with tests.

| # | Problem | Fix |
|---|---------|-----|
| 1 | After "Can't divide by zero", CLR left the old `5 ÷` waiting, so the next answer was wrong | CLR after an error wipes the whole calculation |
| 2 | 10" × 5" showed **50"** | Units are tracked: in × in = **sq in**, ft × ft = **sq ft**, mm → mm²/m², three lengths = cubic. Area ÷ length = length, length ÷ length = plain number, length × number = length |
| 3 | CONV changed the readout but the unit tabs still showed the old unit | The unit being viewed gets an outline on the tabs, and the display says "Viewing MM · any key returns to FT-IN" |
| 4 | Tapping 5, ⅜, ⅝ silently added up to 6 | A second fraction replaces the first (5⅝). Digits after a fraction are ignored. BACK removes the fraction and returns to 5 |
| 5 | Rounded fractions looked exact (5 ÷ 3 showed 1 11/16") | Rounded results show **≈** in the display and the tape |
| – | Error text was tiny and pushed the keypad down | Error now sits in the top line of the display, larger, no layout shift |
| – | Escape didn't close Tape | It does now |
| – | You couldn't see the problem after pressing = | The top line shows the last problem, e.g. `8'-5⅜ + 2'-2⅞ =` |
| – | Menu listed "Settings" twice | The expandable one is now "Quick settings" |
| – | Settings page lived at `/jobs` | Now `/settings` (old `/jobs` links redirect) |

## How the patched copy was made

Grok only serves the built app, not its source, so `legacy/patch/patch.mjs` applies the fixes to the built
files saved in `legacy/patch/original/` and writes the result into `docs/`. It also re-points every path to
`/cutboss/` (GitHub Pages project address) and adds `.nojekyll`, `404.html` and a `/jobs` redirect.

Do not run it against `docs/` any more: it would write the old app over the live one.

## Prompt that was written for Grok

> Please fix these bugs in the calculator. Don't add new features.
>
> 1. After an error (like "Can't divide by zero"), pressing CLR must reset the whole calculation, including any pending operator and earlier terms. Right now 5 ÷ 0 =, CLR, 3 = gives 1 11/16 (it still divides by 5).
> 2. Track units through calculations. Length × length is an area: show sq in in IN / IN DEC, sq ft in FT-IN / FT DEC, mm² (or m² when large) in MM. Three lengths multiplied is a volume (cu in / cu ft / cm³ or m³). Area ÷ length = length. Length ÷ length = plain number. Length × or ÷ a plain number stays a length. Store the unit type on tape entries too, and when a non-length tape entry is recalled, bring it back as a plain number.
> 3. When CONV is showing a different unit than the selected unit tab, outline that unit's tab (keep the selected tab filled) and show "Viewing <unit> · any key returns to <selected unit>" in the top line of the display.
> 4. Fraction keys: if a fraction was just added to the typed number, another fraction key replaces it instead of adding (5, ⅜, ⅝ → 5⅝, not 6). After a fraction, ignore digit and decimal-point keys. BACK right after a fraction removes only the fraction.
> 5. When a fractional result is rounded to the precision setting, prefix it with "≈" in the display and in the tape.
> 6. Move the error message into the top line of the display (right side, text-sm, semibold, red) so it doesn't push the keypad down. Change the message to "Can't divide by zero. Press CLR to start over."
> 7. Pressing Escape closes the Tape panel.
> 8. After =, show the finished problem (e.g. `8'-5⅜ + 2'-2⅞ =`) faintly in the top line of the display.
> 9. In the menu, rename the expandable "Settings" button to "Quick settings" so Settings isn't listed twice.
> 10. Rename the Settings route from /jobs to /settings and redirect /jobs to /settings.
