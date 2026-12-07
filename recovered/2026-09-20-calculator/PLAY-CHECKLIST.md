# Play Console checklist — OneSixteenth ($3.99)

Do this **after** the Google Play Console account is open and the one-time registration fee is paid. This pack does not log into Console or spend money.

## A. Create the app
1. Play Console → **Create app**
2. App name: **OneSixteenth**
3. Default language: English (US)
4. App or game: **App**
5. Free or paid: **Paid**
6. Declarations: accept Play policies / US export as applicable

## B. Package identity
- **applicationId / package name:** `com.onesixteenth.app`  
  (Must match the AAB you upload; already set in `web-app/android/`.)
- Do not change the ID after the first upload.

## C. Set price $3.99
1. Monetize → **Product setup** / Paid app pricing (UI labels vary)
2. Set base price **USD 3.99** (or Console equivalent for paid apps)
3. Choose countries / convert prices as desired
4. Confirm **one-time purchase**, not a subscription, for this launch

## D. Build & sign an AAB (on a machine with Android SDK)
From this pack (or after unzipping):

```bash
cd onesixteenth-play-prep/web-app   # or path after unzip
npm ci                             # Node 20+; Capacitor 6 pinned for Node 20
npm run build:capacitor            # stages offline SPA into www/
npx cap sync android
# Create a Play upload keystore (once), configure android/app signing
cd android
./gradlew bundleRelease
# Output: android/app/build/outputs/bundle/release/app-release.aab
```

See `web-app/ANDROID-BUILD.md` for JDK/SDK/signing details.  
**This Forge box has no Android SDK/JDK — no AAB was produced here.**

## E. Upload
1. Release → Production (or Internal testing first — recommended)
2. Create release → upload **AAB**
3. Release name / notes: e.g. `1.0 — Initial paid calculator`

## F. Store listing
1. Short description ≤80 chars — see `PLAY-LISTING.md`
2. Full description — see `PLAY-LISTING.md`
3. App icon — lumber-bar (already in Android resources; also `resources/icon-512.png`)
4. Feature graphic 1024×500 — create separately
5. Phone screenshots — `store-assets/screenshots/` (2–8 phone images)
6. Category: Tools

## G. Privacy policy URL
1. Host `PRIVACY.md` (or equivalent HTML) on a public HTTPS URL  
   Contact in policy: williamkgood2@gmail.com
2. Paste URL into App content → Privacy policy

## H. Content rating
1. App content → Content rating → IARC questionnaire
2. Answer as a **tools/calculator** app: no UGC social, no violence, etc. (see PLAY-LISTING.md notes)
3. Apply rating to the app

## I. Target audience / news / data safety
1. Target audience: not primarily children (or follow Console prompts)
2. News app: No
3. **Data safety** form: declare no collected user data for this local-calc build (align with PRIVACY.md). If you later add analytics, update both.

## J. Countries & distribution
1. Select countries for paid distribution
2. Device categories: Phones (tablets optional)
3. Complete **App access**, **Ads** (No ads), **Financial features** as applicable

## K. Final review
1. Internal testing track smoke-test install + purchase flow in license test accounts
2. Submit Production when checklist items show green in Console

## Optional but recommended before production
- [ ] Internal testing AAB
- [ ] License testers for paid unlock
- [ ] Fresh phone screenshots if QA PNGs fail dimension checks
- [ ] Feature graphic 1024×500
