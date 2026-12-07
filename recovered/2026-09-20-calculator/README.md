# OneSixteenth — Google Play prep pack

Prepared for Will Good’s Play Console account. **$3.99 one-time paid** carpentry calculator (calc-only; Sequence removed).

## What’s in this folder

| Path | Purpose |
|------|---------|
| `web-app/` | Capacitor 6 + Android project wrapping the calc SPA |
| `web-app/android/` | Generated Android platform (`applicationId` = `com.onesixteenth.app`) |
| `web-app/www/` | Bundled **offline** SPA (not cutboss.grok.me) |
| `resources/` | Lumber-bar master icons + splash |
| `store-assets/screenshots/` | Phone screenshots + captions |
| `PRIVACY.md` | Short privacy policy for Play |
| `PLAY-LISTING.md` | Title, descriptions, category, rating notes |
| `PLAY-CHECKLIST.md` | Step-by-step after Console is open |
| `web-app/ANDROID-BUILD.md` | Exact commands to produce AAB/APK |

Source calc app copied from `/workspace/grok-workspace-09-18` (OneSixteenth / cutboss.grok.me). Original workspace left mostly untouched.

## Offline shell

Capacitor loads `www/` inside the WebView (`androidScheme: https`).  
`server.url` is **not** set — the paid APK does not depend on grok.me assetlinks.

Rebuild web assets:

```bash
cd web-app
npm run build:capacitor   # vite build + capture SSR index → www/
npx cap sync android
```

## Icons

Lumber-bar (three gold bars on dark) from `public/favicon.svg`, rasterized to `resources/icon.png` and applied via `@capacitor/assets` into Android mipmaps/splashes.

## applicationId

**`com.onesixteenth.app`** — unchanged from the suggested ID.

## What was / was not built on this box

| Item | Status |
|------|--------|
| Capacitor project + `android/` | ✅ Generated |
| Offline `www/` SPA staged | ✅ Built & synced |
| Lumber-bar Android icons | ✅ Generated |
| Release **AAB/APK** | ❌ Not built — no JDK / Android SDK on this box |
| Play Console login / spend | ❌ Out of scope |

## Zip

Sibling archive: `/workspace/onesixteenth-play-prep-YYYY-MM-DD.zip`  
(excludes `node_modules`; includes `package-lock.json`).

After unzip on a build machine: `cd web-app && npm ci` then follow `ANDROID-BUILD.md`.
