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
    section: '1. PIN Setup & PBKDF2 Storage',
    title: 'Create a 4–6 digit PIN with mismatch rejection',
    expected: 'Entering a mismatched confirmation PIN triggers shake + vibration and clears confirmation without saving.',
  },
  {
    id: 'pin-hash',
    section: '1. PIN Setup & PBKDF2 Storage',
    title: 'Verify no plaintext secrets in DataStore',
    expected: 'Inspecting safelock_prefs.preferences_pb confirms only Base64 PBKDF2 hashes + 16-byte salts exist; android:allowBackup="false" blocks adb backup.',
  },
  {
    id: 'flag-secure',
    section: '1. PIN Setup & PBKDF2 Storage',
    title: 'Confirm FLAG_SECURE on PIN and Lock screens',
    expected: 'System screenshot is blocked and Android Recents shows a blank/black preview on PinSetup, LockScreen, and Settings.',
  },
  {
    id: 'perms-live',
    section: '2. Permissions & Revocation',
    title: 'Grant all 4 permissions and verify live checkmarks',
    expected: 'Returning from Usage Access, Overlay, Notifications, and Battery settings immediately ticks each item on ON_RESUME.',
  },
  {
    id: 'perms-revoke',
    section: '2. Permissions & Revocation',
    title: 'Revoke Usage Access while protection is ON',
    expected: 'Opening SafeLock displays the missing-permission warning card with a working Fix button.',
  },
  {
    id: 'applist-query',
    section: '3. App List & Package Changes',
    title: 'Verify launchable apps list excludes SafeLock',
    expected: 'Only user-launchable apps appear via <queries> MAIN/LAUNCHER; SafeLock itself is excluded and search + All/Locked filters update instantly.',
  },
  {
    id: 'applist-install',
    section: '3. App List & Package Changes',
    title: 'Install or uninstall an app while SafeLock is open',
    expected: 'PackageChangeReceiver refreshes the list automatically and prunes uninstalled apps from lockedPackages.',
  },
  {
    id: 'service-lock',
    section: '4. Locking Service & Lock Mode',
    title: 'Launch a locked app from Android launcher',
    expected: 'Within ~300ms, MainActivity opens in Lock Mode showing that app icon and name. Persistent "Protection active" notification stays visible.',
  },
  {
    id: 'service-back-isolation',
    section: '4. Locking Service & Lock Mode',
    title: 'Press Back and rotate screen on Lock Mode',
    expected: 'Back goes directly to the phone home screen (never Home or Settings). Rotating portrait/landscape keeps the app locked.',
  },
  {
    id: 'service-self-lock',
    section: '4. Locking Service & Lock Mode',
    title: 'Open SafeLock directly after backgrounding it',
    expected: 'Opening SafeLock requires PIN or fingerprint authentication without causing any lock loop.',
  },
  {
    id: 'service-lockout-persist',
    section: '4. Locking Service & Lock Mode',
    title: 'Enter 5 wrong PINs, force-close/restart app',
    expected: '30-second countdown starts after the 5th failure and continues seamlessly after killing and reopening the app.',
  },
  {
    id: 'bio-auto-single',
    section: '5. Fingerprint & Hardware Edge Cases',
    title: 'Open locked app with fingerprint enabled',
    expected: 'Single BiometricPrompt (BIOMETRIC_STRONG + "Use PIN") appears automatically once window is focused; tapping fingerprint icon retries.',
  },
  {
    id: 'bio-pin-gate',
    section: '5. Fingerprint & Hardware Edge Cases',
    title: 'Toggle fingerprint in Settings',
    expected: 'Changing fingerprint on/off requires entering the current PIN. Removing all device fingerprints switches Settings to an Enroll button.',
  },
  {
    id: 'settings-relock-reboot',
    section: '6. Relock Policies, Forgot PIN & Reboot',
    title: 'Test Immediately, 1-Minute, Screen-Off relock & Reboot',
    expected: 'Relock timing behaves accurately, Forgot PIN resets via security answer, and rebooting restarts AppLockService automatically.',
  },
];

export const ANDROID_PLATFORM_LIMITATIONS: PlatformLimitation[] = [
  {
    topic: 'Background Activity Launch (Android 10+)',
    severity: 'Android OS Rule',
    detail: 'Android blocks background services from calling startActivity() unless the app holds SYSTEM_ALERT_WINDOW ("Display over other apps").',
    mitigation: 'SafeLock checks Settings.canDrawOverlays() during onboarding and shows a Fix warning if revoked so AppLockService can always launch LockScreen.',
  },
  {
    topic: 'UsageStatsManager Polling Latency (~300ms)',
    severity: 'Android OS Rule',
    detail: 'Android provides no push callback for third-party app launches without an AccessibilityService. UsageStatsManager.queryEvents must be polled while the screen is interactive.',
    mitigation: 'AppLockService polls every 300ms strictly while PowerManager.isInteractive is true and stops immediately on ACTION_SCREEN_OFF to keep battery usage minimal.',
  },
  {
    topic: 'Android 14+ specialUse Foreground Service Review',
    severity: 'Android OS Rule',
    detail: 'Publishing a FOREGROUND_SERVICE_SPECIAL_USE app to Google Play requires declaring PROPERTY_SPECIAL_USE_FGS_SUBTYPE in AndroidManifest.xml and explaining the user-facing privacy utility in Play Console.',
    mitigation: 'Manifest includes the required <property> tag and exact subtype justification; sideloading or local ADB install works immediately with zero extra steps.',
  },
  {
    topic: 'OEM Aggressive Battery Killers (Xiaomi, Samsung, OnePlus, Oppo)',
    severity: 'OEM Behavior',
    detail: 'Some manufacturer ROMs kill foreground services or block BOOT_COMPLETED receivers unless Auto-Start / Unrestricted battery is granted.',
    mitigation: 'PermissionsScreen requests ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS. On MIUI/ColorOS/OneUI, also enable "Unrestricted" battery in App Info.',
  },
  {
    topic: 'Uninstall & Force-Stop Protection',
    severity: 'Security Note',
    detail: 'Without Device Administrator or Accessibility permissions, any user can still open Android System Settings to force-stop or uninstall SafeLock.',
    mitigation: 'Users can lock the Android "Settings" app inside SafeLock for stronger protection while keeping SafeLock free of invasive Accessibility permissions.',
  },
  {
    topic: 'Direct Boot Before First Unlock',
    severity: 'Android OS Rule',
    detail: 'DataStore resides in Credential Encrypted storage, which Android unlocks only after the user enters their phone lock screen PIN/pattern once after reboot.',
    mitigation: 'BootReceiver listens to ACTION_BOOT_COMPLETED (fired right after first unlock) and immediately resumes AppLockService if protection was enabled.',
  },
];
