# Building the OneSixteenth AAB / APK

This Forge environment had **no JDK and no Android SDK**, so release binaries were **not** produced here. Use a Mac/Linux/Windows machine or CI with the tooling below.

## Requirements
- **Node.js 20.x** (Capacitor **6** is pinned for Node 20; Capacitor 8+ needs Node 22+)
- **JDK 17** (Temurin/OpenJDK 17 recommended)
- **Android SDK** with:
  - Android SDK Platform 34+ (match `compileSdk` in `android/`)
  - Android SDK Build-Tools
  - Android SDK Command-line Tools
- Set `ANDROID_HOME` (or `ANDROID_SDK_ROOT`)

## One-time: Play upload keystore

```bash
keytool -genkey -v -keystore onesixteenth-upload.jks -keyalg RSA -keysize 2048 -validity 10000 -alias onesixteenth
```

Configure signing in `android/app` (e.g. `keystore.properties` **not** committed, or Gradle Play signing). Keep the keystore backup offline — losing it blocks updates.

## Build commands

```bash
cd web-app
npm ci
npm run build:capacitor      # offline SPA → www/
npx cap sync android
cd android
./gradlew bundleRelease      # → app/build/outputs/bundle/release/app-release.aab
# or
./gradlew assembleRelease    # APK for sideload smoke tests
```

## Verify package id

```bash
grep applicationId app/build.gradle
# applicationId "com.onesixteenth.app"
```

## CI sketch

1. Cache `npm ci` + Android SDK
2. `npm run build:capacitor && npx cap sync android`
3. `./gradlew bundleRelease` with secrets for keystore
4. Upload AAB to Play Internal testing via `gradle-play-publisher` or Console UI

## Do not
- Fake a successful release build without SDK
- Commit keystores or `google-services` secrets into this pack
- Point `capacitor.config` `server.url` at cutboss.grok.me for the paid offline APK
