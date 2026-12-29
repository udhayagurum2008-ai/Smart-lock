export interface ChecklistItem {
  id: string;
  section: string;
  title: string;
  expected: string;
}

export interface PlatformLimitation {
  topic: string;
  severity: 'Android OS Rule' | 'OEM Behavior' | 'Security Note';
  detail: string;
  mitigation: string;
}

export const REAL_PHONE_CHECKLIST: ChecklistItem[] = [
  {
    id: 'pin-create',
    section: '1. Multi-Mode Auth & PBKDF2 Storage',
    title: 'Create PIN, Password, or 3×3 Pattern with mismatch check',
    expected: 'Confirming a different secret triggers shake + feedback and clears confirmation without saving.',
  },
  {
    id: 'pin-hash',
    section: '1. Multi-Mode Auth & PBKDF2 Storage',
    title: 'Verify no plaintext secrets in DataStore',
    expected: 'Inspecting safelock_prefs.preferences_pb confirms only salted PBKDF2-SHA256 hashes exist; allowBackup="false" & API 31+ data_extraction_rules block cloud backups.',
  },
  {
    id: 'flag-secure',
    section: '1. Multi-Mode Auth & PBKDF2 Storage',
    title: 'Confirm FLAG_SECURE on setup, Lock & Settings screens',
    expected: 'Screenshots are blocked and Android Recents masks sensitive previews.',
  },
  {
    id: 'perms-live',
    section: '2. Permissions & Revocation',
    title: 'Grant Usage, Overlay, Notifications, Battery, Accessibility & Device Admin',
    expected: 'Returning from Android Settings refreshes checkmarks on ON_RESUME; Accessibility & Device Admin show clear offline disclosures.',
  },
  {
    id: 'perms-revoke',
    section: '2. Permissions & Revocation',
    title: 'Revoke Usage Access while protection is ON',
    expected: 'Opening SafeLock displays the missing-permission warning card with a Fix button.',
  },
  {
    id: 'web-block-instagram',
    section: '3. Offline Website Blocking',
    title: 'Lock Instagram and open instagram.com in Chrome or Google Search',
    expected: 'SafeLock AccessibilityService detects the URL bar offline, presses BACK, and launches SafeLock Website Guard lock screen.',
  },
  {
    id: 'web-block-keywords',
    section: '3. Offline Website Blocking',
    title: 'Enable optional search-keyword blocking',
    expected: 'Searching "instagram" in Google Search triggers Website Guard while unrelated searches like "wikipedia.org" open freely.',
  },
  {
    id: 'uninstall-only-guard',
    section: '4. Uninstall-Only Protection',
    title: 'Verify installing & updating apps is NEVER blocked',
    expected: 'Play Store / Package Installer install & update flows proceed freely with zero SafeLock interruption.',
  },
  {
    id: 'uninstall-bio-pin',
    section: '4. Uninstall-Only Protection',
    title: 'Attempt to uninstall any app',
    expected: 'Uninstall Guard prompts Fingerprint/Biometric FIRST and always keeps PIN/Password/Pattern fallback available. Device Admin blocks direct SafeLock deletion.',
  },
  {
    id: 'lockout-monotonic',
    section: '5. Lockout & Biometric Edge Cases',
    title: 'Enter 5 wrong credentials & test advancing system clock',
    expected: '30-second lockout uses monotonic SystemClock.elapsedRealtime() so wall-clock jumps cannot bypass cooldown.',
  },
  {
    id: 'face-unlock',
    section: '5. Lockout & Biometric Edge Cases',
    title: 'Enable Fingerprint + optional Face Unlock fallback',
    expected: 'Single BiometricPrompt appears cleanly; toggling weak Class 2 face mode allows 2D face cameras where available.',
  },
  {
    id: 'recovery-2q',
    section: '6. Emergency Recovery & 6 Relock Timers',
    title: 'Use Forgot PIN / Password / Pattern with 2 security questions',
    expected: 'Answering both recovery questions unlocks emergency reset so you can create a new PIN, Password, or Pattern immediately.',
  },
  {
    id: 'relock-6-modes',
    section: '6. Emergency Recovery & 6 Relock Timers',
    title: 'Test all 6 relock timers & Reboot',
    expected: 'Immediate, 30s, 1m, 5m, 15m, and Screen-Off policies behave accurately, and BOOT_COMPLETED restarts AppLockService cleanly.',
  },
];

export const ANDROID_PLATFORM_LIMITATIONS: PlatformLimitation[] = [
  {
    topic: 'Offline Website Blocking & Account ID Limits',
    severity: 'Android OS Rule',
    detail: 'Without a local VPN or root/MITM certificate (which weakens TLS security), Android cannot read encrypted HTTPS page bodies or detect which specific Instagram ID/account is logged in.',
    mitigation: 'SafeLock stays 100% offline with zero INTERNET permission and inspects browser URL/search bars via AccessibilityService to block domains like instagram.com, m.instagram.com, and instagr.am (plus optional plain search keywords).',
  },
  {
    topic: 'Face Unlock Classes (Class 3 vs Class 2)',
    severity: 'OEM Behavior',
    detail: 'Many Android phones expose Fingerprint as BIOMETRIC_STRONG (Class 3) but Face Unlock as BIOMETRIC_WEAK (Class 2). Requiring BIOMETRIC_STRONG alone hides Face Unlock on those phones.',
    mitigation: 'SafeLock defaults to BIOMETRIC_STRONG and provides an explicit opt-in toggle to allow BIOMETRIC_WEAK fallback when Face Unlock is enabled.',
  },
  {
    topic: 'Uninstall-Only Guard vs Safe Mode / ADB',
    severity: 'Security Note',
    detail: 'AccessibilityService + DeviceAdminReceiver block normal launcher, Settings, and Package Installer uninstall screens while leaving Install/Update completely untouched. However, Android Safe Mode or ADB can bypass user-space lockers.',
    mitigation: 'SafeLock protects itself with Device Admin (no wipe policy) and requires Fingerprint or PIN/Password/Pattern before allowing any uninstall confirmation.',
  },
  {
    topic: 'Background Activity Launch (Android 10+)',
    severity: 'Android OS Rule',
    detail: 'Android blocks background services from calling startActivity() unless SYSTEM_ALERT_WINDOW ("Display over other apps") is granted.',
    mitigation: 'SafeLock checks Settings.canDrawOverlays() before launching MainActivity and catches ForegroundServiceStartNotAllowedException / SecurityException safely.',
  },
  {
    topic: 'Android 14+ specialUse Foreground Service Review',
    severity: 'Android OS Rule',
    detail: 'Publishing FOREGROUND_SERVICE_SPECIAL_USE to Google Play requires declaring PROPERTY_SPECIAL_USE_FGS_SUBTYPE and explaining the privacy utility in Play Console.',
    mitigation: 'AndroidManifest.xml includes the required subtype property; local builds & sideloaded APKs work immediately.',
  },
  {
    topic: 'Data Extraction Rules (API 31+)',
    severity: 'Android OS Rule',
    detail: 'android:allowBackup="false" alone is ignored for device-to-device transfers on Android 12+ unless data_extraction_rules.xml is also configured.',
    mitigation: 'SafeLock pairs allowBackup="false" with res/xml/data_extraction_rules.xml so PBKDF2 hashes never leave the device.',
  },
];
