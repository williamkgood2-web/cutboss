# CutBoss (OneSixteenth) — fixed copy

Shop math calculator — feet-inches, fractions, and tape — with the bugs from the original
Grok build (https://cutboss.grok.me) fixed.

**Live:** https://williamkgood2-web.github.io/cutboss/

**Preview of the rebuild:** https://williamkgood2-web.github.io/cutboss/next/
(the `rebuild` branch at 9b79030, built with `npm run build` and copied into `docs/next/`).
It is a separate copy: the live app above is unchanged. Both read the same saved settings,
memory and tape on a device. To take the preview down, delete `docs/next/`.

## Layout

- `docs/` — the site GitHub Pages serves (built for the `/cutboss/` address)
- `docs/next/` — preview build of the rebuild branch; not produced by `patch.mjs`
- `patch/` — `patch.mjs` plus the original Grok build files it starts from
- `server.mjs` — local preview that behaves like GitHub Pages

## Run it locally

Double-click **Start CutBoss.cmd** (needs Node.js), or run `node server.mjs`,
then open http://localhost:5179/cutboss/

## What was fixed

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

## How this copy was made

Grok only serves the built app, not its source, so `patch/patch.mjs` applies the fixes to the built
files saved in `patch/original/` and writes the result into `docs/`. It also re-points every path to
`/cutboss/` (GitHub Pages project address) and adds `.nojekyll`, `404.html` and a `/jobs` redirect.
Re-run with (the last argument is the web path; use `""` to host at a site root):

```
node patch/patch.mjs patch/original docs /cutboss
```

In Git Bash, prefix with `MSYS_NO_PATHCONV=1` so `/cutboss` isn't turned into a Windows path.

To publish a change: commit and push to `main` — GitHub Pages redeploys `docs/` in about a minute.

---

## Prompt to paste into Grok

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
