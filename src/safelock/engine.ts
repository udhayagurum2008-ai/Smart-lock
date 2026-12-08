import { hashSecretPbkdf2, normalizeSecurityAnswer } from './crypto';

export type RelockTiming = 'IMMEDIATELY' | 'AFTER_1_MINUTE' | 'AFTER_SCREEN_OFF';
export type AppThemeMode = 'SYSTEM' | 'LIGHT' | 'DARK';
export type BiometricHardwareState = 'AVAILABLE' | 'NONE_ENROLLED' | 'NO_HARDWARE';
export type AppFilter = 'ALL' | 'LOCKED';

export type SafeLockDestination =
  | 'WELCOME'
  | 'PIN_SETUP'
  | 'PERMISSIONS'
  | 'SELF_LOCK'
  | 'HOME'
  | 'SETTINGS';

export type SimulatedAppIconKey =
  | 'messages'
  | 'photos'
  | 'bank'
  | 'mail'
  | 'notes'
  | 'calendar'
  | 'camera'
  | 'wallet'
  | 'drive'
  | 'contacts'
  | 'browser'
  | 'calculator';

export interface SimulatedApp {
  packageName: string;
  label: string;
  category: string;
  accentBg: string;
  accentText: string;
  iconKey: SimulatedAppIconKey;
}

export interface PermissionState {
  usageAccess: boolean;
  overlay: boolean;
  notifications: boolean;
  batteryOptimizationIgnored: boolean;
}

export interface PersistedSafeLockData {
  onboardingCompleted: boolean;
  pinHash: string;
  pinSalt: string;
  pinLength: number;
  securityQuestion: string;
  answerHash: string;
  answerSalt: string;
  fingerprintEnabled: boolean;
  protectionEnabled: boolean;
  lockedPackages: string[];
  relockTiming: RelockTiming;
  themeMode: AppThemeMode;
  failedAttempts: number;
  lockoutUntilMs: number;
  permissions: PermissionState;
  biometricHardware: BiometricHardwareState;
  installedApps: SimulatedApp[];
}

export interface LockSessionState {
  unlockedTimestamps: Record<string, number>;
  lastObservedPackage: string | null;
}

export const SAFELOCK_PACKAGE_NAME = 'com.safelock.app';
export const MAX_FAILED_ATTEMPTS = 5;
export const LOCKOUT_DURATION_MS = 30_000;
export const ONE_MINUTE_MS = 60_000;
export const STORAGE_KEY = 'safelock_android_simulator_v1';

export const SECURITY_QUESTIONS = [
  'What was the name of your first pet?',
  'What city were you born in?',
  'What is your favorite childhood book?',
  'What was the model of your first car?',
];

export const DEFAULT_INSTALLED_APPS: SimulatedApp[] = [
  {
    packageName: 'com.google.android.apps.messaging',
    label: 'Messages',
    category: 'Communication',
    accentBg: '#1D4ED8',
    accentText: '#FFFFFF',
    iconKey: 'messages',
  },
  {
    packageName: 'com.google.android.apps.photos',
    label: 'Photos',
    category: 'Media',
    accentBg: '#0F766E',
    accentText: '#FFFFFF',
    iconKey: 'photos',
  },
  {
    packageName: 'com.vaultbank.mobile',
    label: 'Vault Bank',
    category: 'Finance',
    accentBg: '#1E3A8A',
    accentText: '#FFFFFF',
    iconKey: 'bank',
  },
  {
    packageName: 'com.google.android.gm',
    label: 'Mail',
    category: 'Communication',
    accentBg: '#B91C1C',
    accentText: '#FFFFFF',
    iconKey: 'mail',
  },
  {
    packageName: 'com.android.keepnotes',
    label: 'Private Notes',
    category: 'Productivity',
    accentBg: '#B45309',
    accentText: '#FFFFFF',
    iconKey: 'notes',
  },
  {
    packageName: 'com.google.android.calendar',
    label: 'Calendar',
    category: 'Productivity',
    accentBg: '#2563EB',
    accentText: '#FFFFFF',
    iconKey: 'calendar',
  },
  {
    packageName: 'com.android.camera2',
    label: 'Camera',
    category: 'Media',
    accentBg: '#334155',
    accentText: '#FFFFFF',
    iconKey: 'camera',
  },
  {
    packageName: 'com.google.android.apps.walletnfcrel',
    label: 'Wallet',
    category: 'Finance',
    accentBg: '#047857',
    accentText: '#FFFFFF',
    iconKey: 'wallet',
  },
  {
    packageName: 'com.google.android.apps.docs',
    label: 'Cloud Drive',
    category: 'Files',
    accentBg: '#0369A1',
    accentText: '#FFFFFF',
    iconKey: 'drive',
  },
  {
    packageName: 'com.android.contacts',
    label: 'Contacts',
    category: 'Communication',
    accentBg: '#4338CA',
    accentText: '#FFFFFF',
    iconKey: 'contacts',
  },
];

export const EXTRA_INSTALLABLE_APPS: SimulatedApp[] = [
  {
    packageName: 'org.mozilla.firefox',
    label: 'Private Browser',
    category: 'Utilities',
    accentBg: '#C2410C',
    accentText: '#FFFFFF',
    iconKey: 'browser',
  },
  {
    packageName: 'com.android.calculator2',
    label: 'Calculator',
    category: 'Utilities',
    accentBg: '#475569',
    accentText: '#FFFFFF',
    iconKey: 'calculator',
  },
];

export function createInitialPersistedState(): PersistedSafeLockData {
  return {
    onboardingCompleted: false,
    pinHash: '',
    pinSalt: '',
    pinLength: 4,
    securityQuestion: SECURITY_QUESTIONS[0],
    answerHash: '',
    answerSalt: '',
    fingerprintEnabled: false,
    protectionEnabled: false,
    lockedPackages: [],
    relockTiming: 'IMMEDIATELY',
    themeMode: 'LIGHT',
    failedAttempts: 0,
    lockoutUntilMs: 0,
    permissions: {
      usageAccess: false,
      overlay: false,
      notifications: false,
      batteryOptimizationIgnored: false,
    },
    biometricHardware: 'AVAILABLE',
    installedApps: [...DEFAULT_INSTALLED_APPS],
  };
}

export async function createConfiguredDemoState(): Promise<PersistedSafeLockData> {
  const pinHash = await hashSecretPbkdf2('1234');
  const answerHash = await hashSecretPbkdf2(normalizeSecurityAnswer('Buddy'));
  return {
    onboardingCompleted: true,
    pinHash: pinHash.hashBase64,
    pinSalt: pinHash.saltBase64,
    pinLength: 4,
    securityQuestion: SECURITY_QUESTIONS[0],
    answerHash: answerHash.hashBase64,
    answerSalt: answerHash.saltBase64,
    fingerprintEnabled: true,
    protectionEnabled: true,
    lockedPackages: [
      'com.google.android.apps.messaging',
      'com.vaultbank.mobile',
      'com.google.android.apps.photos',
    ],
    relockTiming: 'IMMEDIATELY',
    themeMode: 'LIGHT',
    failedAttempts: 0,
    lockoutUntilMs: 0,
    permissions: {
      usageAccess: true,
      overlay: true,
      notifications: true,
      batteryOptimizationIgnored: true,
    },
    biometricHardware: 'AVAILABLE',
    installedApps: [...DEFAULT_INSTALLED_APPS],
  };
}

export function hasRequiredPermissions(perms: PermissionState): boolean {
  return perms.usageAccess && perms.overlay && perms.notifications;
}

export function getLockoutRemainingSeconds(lockoutUntilMs: number, nowMs: number): number {
  const diff = lockoutUntilMs - nowMs;
  if (diff <= 0) return 0;
  return Math.ceil(diff / 1000);
}

export function applyFailedAttempt(
  failedAttempts: number,
  nowMs: number
): { failedAttempts: number; lockoutUntilMs: number; triggeredLockout: boolean } {
  const next = failedAttempts + 1;
  if (next >= MAX_FAILED_ATTEMPTS) {
    return {
      failedAttempts: 0,
      lockoutUntilMs: nowMs + LOCKOUT_DURATION_MS,
      triggeredLockout: true,
    };
  }
  return {
    failedAttempts: next,
    lockoutUntilMs: 0,
    triggeredLockout: false,
  };
}

export function shouldTriggerLockScreen(params: {
  foregroundPackage: string;
  protectionEnabled: boolean;
  permissions: PermissionState;
  lockedPackages: string[];
  relockTiming: RelockTiming;
  session: LockSessionState;
  nowMs: number;
}): { shouldLock: boolean; nextSession: LockSessionState } {
  const {
    foregroundPackage,
    protectionEnabled,
    permissions,
    lockedPackages,
    relockTiming,
    session,
    nowMs,
  } = params;

  // Never trigger AppLockService on SafeLock itself to avoid lock loops
  if (foregroundPackage === SAFELOCK_PACKAGE_NAME) {
    return { shouldLock: false, nextSession: session };
  }

  const nextUnlocked = { ...session.unlockedTimestamps };

  // When switching away from a previously foregrounded app under IMMEDIATELY relock
  if (
    relockTiming === 'IMMEDIATELY' &&
    session.lastObservedPackage &&
    session.lastObservedPackage !== foregroundPackage
  ) {
    delete nextUnlocked[session.lastObservedPackage];
  }

  const nextSession: LockSessionState = {
    unlockedTimestamps: nextUnlocked,
    lastObservedPackage: foregroundPackage,
  };

  if (!protectionEnabled || !permissions.usageAccess || !permissions.overlay) {
    return { shouldLock: false, nextSession };
  }

  if (!lockedPackages.includes(foregroundPackage)) {
    return { shouldLock: false, nextSession };
  }

  const unlockedAt = nextUnlocked[foregroundPackage];
  if (unlockedAt !== undefined) {
    if (relockTiming === 'IMMEDIATELY' || relockTiming === 'AFTER_SCREEN_OFF') {
      return { shouldLock: false, nextSession };
    }
    if (relockTiming === 'AFTER_1_MINUTE') {
      if (nowMs - unlockedAt < ONE_MINUTE_MS) {
        return { shouldLock: false, nextSession };
      }
      delete nextUnlocked[foregroundPackage];
    }
  }

  return { shouldLock: true, nextSession };
}

export function markAppUnlocked(
  session: LockSessionState,
  packageName: string,
  nowMs: number
): LockSessionState {
  return {
    unlockedTimestamps: {
      ...session.unlockedTimestamps,
      [packageName]: nowMs,
    },
    lastObservedPackage: packageName,
  };
}

export function clearSessionOnScreenOff(): LockSessionState {
  return {
    unlockedTimestamps: {},
    lastObservedPackage: null,
  };
}

export function validatePinFormat(pin: string): string | null {
  if (!/^\d+$/.test(pin)) return 'PIN must contain digits only.';
  if (pin.length < 4 || pin.length > 6) return 'PIN must be 4 to 6 digits.';
  return null;
}

export function isFlagSecureScreen(
  lockTargetPackage: string | null,
  destination: SafeLockDestination
): boolean {
  return (
    lockTargetPackage !== null ||
    destination === 'PIN_SETUP' ||
    destination === 'SELF_LOCK' ||
    destination === 'SETTINGS'
  );
}

export function serializePersistedState(data: PersistedSafeLockData): string {
  return JSON.stringify(data);
}

export function deserializePersistedState(raw: string | null): PersistedSafeLockData | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<PersistedSafeLockData>;
    const defaults = createInitialPersistedState();
    return {
      ...defaults,
      ...parsed,
      permissions: {
        ...defaults.permissions,
        ...(parsed.permissions ?? {}),
      },
      lockedPackages: Array.isArray(parsed.lockedPackages) ? parsed.lockedPackages : [],
      installedApps:
        Array.isArray(parsed.installedApps) && parsed.installedApps.length > 0
          ? parsed.installedApps
          : defaults.installedApps,
    };
  } catch {
    return null;
  }
}
