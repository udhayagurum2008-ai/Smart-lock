# SafeLock Vault

100% offline Android App Locker (`com.safelock.app`, Kotlin + Jetpack Compose + Material 3) paired with an interactive React/TypeScript device simulator.

## Key Features
- **Multi-mode Unlock:** Fingerprint, optional Face Unlock (with Class 2 `BIOMETRIC_WEAK` fallback toggle), plus user-created **4–6 digit PIN**, **alphanumeric Password**, or **3×3 Pattern** (all salted PBKDF2-HMAC-SHA256 hashes).
- **Offline Website Blocking for Locked Apps:** Lock an app like **Instagram** and block `instagram.com`, `m.instagram.com`, `instagr.am`, and custom domains inside Chrome, Google Search, Firefox, Edge, Brave, Samsung Internet, Opera, and DuckDuckGo via `AccessibilityService` URL-bar inspection (opt-in plain search keyword blocking available).
- **Uninstall-Only Protection:** Deleting apps prompts **Fingerprint / Biometric first** with **PIN / Password / Pattern fallback always available**. **Installing and updating apps is NEVER blocked.** Includes a minimal `DeviceAdminReceiver` to guard SafeLock itself from unauthenticated removal.
- **2-Question Emergency Recovery:** Prominent **Forgot PIN / Password / Pattern?** flow requiring two salted recovery answers (defaulting to old school name and best friend's name) to immediately create a new lock credential.
- **6 Relock Timing Policies:** Immediately on exit, After 30 seconds, After 1 minute, After 5 minutes, After 15 minutes, and Until screen turns off.
- **Hardened Security:** `FLAG_SECURE` on sensitive screens, `android:allowBackup="false"`, API 31+ `data_extraction_rules.xml`, and monotonic lockout (`SystemClock.elapsedRealtime()` / `performance.now()`) immune to wall-clock jumps.

## Privacy & Platform Notes
- **Zero `INTERNET` permission** — SafeLock never phones home, contains no trackers/ads, and performs no VPN/TLS packet interception.
- **Honest limit:** Without a local VPN or TLS interception, Android cannot read encrypted HTTPS page bodies or detect which specific Instagram ID/account is logged in. Website blocking matches URL/search bars offline.

## Local Development

### Web Simulator
```bash
npm ci
npm run lint
npm run sync:check
npm test
npm run build
```

After editing files inside `android-project/`, keep the ZIP exporter bundle in sync:
```bash
npm run sync:android
```

### Native Android Build (`android-project/`)
```bash
cd android-project
./gradlew testDebugUnitTest lintDebug assembleDebug assembleRelease
```

Downloadable Debug APK and unsigned R8 Release APK artifacts are built automatically by GitHub Actions (`.github/workflows/ci-and-apk.yml`).
