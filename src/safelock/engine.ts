import { hashSecretPbkdf2, normalizeSecurityAnswer } from './crypto';

export type AuthMethod = 'PIN' | 'PASSWORD' | 'PATTERN';

export type RelockTiming =
  | 'IMMEDIATELY'
  | 'AFTER_30_SECONDS'
  | 'AFTER_1_MINUTE'
  | 'AFTER_5_MINUTES'
  | 'AFTER_15_MINUTES'
  | 'AFTER_SCREEN_OFF';

export type AppThemeMode = 'SYSTEM' | 'LIGHT' | 'DARK';
export type BiometricHardwareState = 'AVAILABLE' | 'NONE_ENROLLED' | 'NO_HARDWARE';
export type AppFilter = 'ALL' | 'LOCKED';
export type LockContextKind = 'APP' | 'SELF' | 'WEBSITE' | 'UNINSTALL';
export type PackageActionKind = 'INSTALL' | 'UPDATE' | 'UNINSTALL' | 'DELETE' | 'APP_INFO_OTHER';

export type SafeLockDestination =
  | 'WELCOME'
  | 'PIN_SETUP'
  | 'PERMISSIONS'
  | 'SELF_LOCK'
  | 'HOME'
  | 'SETTINGS';

export type SimulatedAppIconKey =
  | 'instagram'
  | 'chrome'
  | 'google'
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
  accessibility: boolean;
  deviceAdmin: boolean;
}

export interface SecurityQuestionEntry {
  question: string;
  answerHash: string;
  answerSalt: string;
}

export interface PersistedSafeLockData {
  onboardingCompleted: boolean;
  authMethod: AuthMethod;
  pinHash: string;
  pinSalt: string;
  pinLength: number;
  securityQuestion: string;
  answerHash: string;
  answerSalt: string;
  secondaryQuestion: string;
  secondaryAnswerHash: string;
  secondaryAnswerSalt: string;
  fingerprintEnabled: boolean;
  faceUnlockEnabled: boolean;
  allowWeakFaceBiometric: boolean;
  protectionEnabled: boolean;
  websiteBlockingEnabled: boolean;
  blockSearchKeywords: boolean;
  customBlockedDomains: string[];
  uninstallProtectionEnabled: boolean;
  lockedPackages: string[];
  relockTiming: RelockTiming;
  themeMode: AppThemeMode;
  failedAttempts: number;
  lockoutUntilMs: number;
  lockoutUntilElapsedMs: number;
  permissions: PermissionState;
  biometricHardware: BiometricHardwareState;
  installedApps: SimulatedApp[];
}

export interface LockSessionState {
  unlockedTimestamps: Record<string, number>;
  unlockedDomains: Record<string, number>;
  uninstallGraceUntilMs: number;
  lastObservedPackage: string | null;
}

export const SAFELOCK_PACKAGE_NAME = 'com.safelock.app';
export const MAX_FAILED_ATTEMPTS = 5;
export const LOCKOUT_DURATION_MS = 30_000;
export const THIRTY_SECONDS_MS = 30_000;
export const ONE_MINUTE_MS = 60_000;
export const FIVE_MINUTES_MS = 5 * 60_000;
export const FIFTEEN_MINUTES_MS = 15 * 60_000;
export const UNINSTALL_GRACE_MS = 30_000;
export const STORAGE_KEY = 'safelock_android_simulator_v2';
export const LEGACY_STORAGE_KEY = 'safelock_android_simulator_v1';

export const RELOCK_TIMING_OPTIONS: Array<{ value: RelockTiming; label: string; shortLabel: string }> = [
  { value: 'IMMEDIATELY', label: 'Immediately on exit', shortLabel: 'Instant' },
  { value: 'AFTER_30_SECONDS', label: 'After 30 seconds', shortLabel: '30 sec' },
  { value: 'AFTER_1_MINUTE', label: 'After 1 minute', shortLabel: '1 min' },
  { value: 'AFTER_5_MINUTES', label: 'After 5 minutes', shortLabel: '5 min' },
  { value: 'AFTER_15_MINUTES', label: 'After 15 minutes', shortLabel: '15 min' },
  { value: 'AFTER_SCREEN_OFF', label: 'Until screen turns off', shortLabel: 'Screen off' },
];

export const SECURITY_QUESTIONS = [
  'What was your old school name?',
  "What is your best friend's name?",
  'What was the name of your first pet?',
  'What city were you born in?',
  'What is your favorite childhood book?',
  'What was the model of your first car?',
];

export const BROWSER_PACKAGES = new Set<string>([
  'com.android.chrome',
  'org.mozilla.firefox',
  'com.microsoft.emmx',
  'com.sec.android.app.sbrowser',
  'com.brave.browser',
  'com.opera.browser',
  'com.duckduckgo.mobile.android',
  'com.google.android.googlequicksearchbox',
]);

export const APP_DOMAIN_MAP: Record<string, { domains: string[]; keywords: string[] }> = {
  'com.instagram.android': {
    domains: ['instagram.com', 'instagr.am'],
    keywords: ['instagram'],
  },
  'com.facebook.katana': {
    domains: ['facebook.com', 'fb.com', 'm.facebook.com'],
    keywords: ['facebook'],
  },
  'com.google.android.youtube': {
    domains: ['youtube.com', 'youtu.be', 'm.youtube.com'],
    keywords: ['youtube'],
  },
  'com.twitter.android': {
    domains: ['x.com', 'twitter.com', 'mobile.twitter.com'],
    keywords: ['twitter'],
  },
  'com.reddit.frontpage': {
    domains: ['reddit.com', 'old.reddit.com'],
    keywords: ['reddit'],
  },
  'com.zhiliaoapp.musically': {
    domains: ['tiktok.com'],
    keywords: ['tiktok'],
  },
  'com.snapchat.android': {
    domains: ['snapchat.com', 'web.snapchat.com'],
    keywords: ['snapchat'],
  },
  'com.whatsapp': {
    domains: ['web.whatsapp.com', 'whatsapp.com'],
    keywords: ['whatsapp'],
  },
  'org.telegram.messenger': {
    domains: ['web.telegram.org', 't.me', 'telegram.org'],
    keywords: ['telegram'],
  },
  'com.vaultbank.mobile': {
    domains: ['vaultbank.mobile', 'vaultbank.com'],
    keywords: ['vaultbank'],
  },
  'com.google.android.gm': {
    domains: ['mail.google.com', 'gmail.com'],
    keywords: ['gmail'],
  },
  'com.google.android.apps.photos': {
    domains: ['photos.google.com'],
    keywords: ['google photos'],
  },
  'com.google.android.apps.docs': {
    domains: ['drive.google.com', 'docs.google.com'],
    keywords: ['google drive'],
  },
};

export const DEFAULT_INSTALLED_APPS: SimulatedApp[] = [
  {
    packageName: 'com.instagram.android',
    label: 'Instagram',
    category: 'Social',
    accentBg: '#E1306C',
    accentText: '#FFFFFF',
    iconKey: 'instagram',
  },
  {
    packageName: 'com.android.chrome',
    label: 'Chrome',
    category: 'Browser',
    accentBg: '#0284C7',
    accentText: '#FFFFFF',
    iconKey: 'chrome',
  },
  {
    packageName: 'com.google.android.googlequicksearchbox',
    label: 'Google Search',
    category: 'Browser',
    accentBg: '#1D4ED8',
    accentText: '#FFFFFF',
    iconKey: 'google',
  },
  {
    packageName: 'com.vaultbank.mobile',
    label: 'Vault Bank',
    category: 'Finance',
    accentBg: '#0F172A',
    accentText: '#38BDF8',
    iconKey: 'bank',
  },
  {
    packageName: 'com.google.android.apps.messaging',
    label: 'Messages',
    category: 'Communication',
    accentBg: '#2563EB',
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
    accentBg: '#4F46E5',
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

export function getMonotonicNowMs(): number {
  if (typeof performance !== 'undefined' && typeof performance.now === 'function') {
    return performance.now();
  }
  return Date.now();
}

export function getRelockDurationMs(timing: RelockTiming): number | null {
  switch (timing) {
    case 'IMMEDIATELY':
      return 0;
    case 'AFTER_30_SECONDS':
      return THIRTY_SECONDS_MS;
    case 'AFTER_1_MINUTE':
      return ONE_MINUTE_MS;
    case 'AFTER_5_MINUTES':
      return FIVE_MINUTES_MS;
    case 'AFTER_15_MINUTES':
      return FIFTEEN_MINUTES_MS;
    case 'AFTER_SCREEN_OFF':
      return null;
  }
}

export function createInitialPersistedState(): PersistedSafeLockData {
  return {
    onboardingCompleted: false,
    authMethod: 'PIN',
    pinHash: '',
    pinSalt: '',
    pinLength: 4,
    securityQuestion: SECURITY_QUESTIONS[0],
    answerHash: '',
    answerSalt: '',
    secondaryQuestion: SECURITY_QUESTIONS[1],
    secondaryAnswerHash: '',
    secondaryAnswerSalt: '',
    fingerprintEnabled: false,
    faceUnlockEnabled: false,
    allowWeakFaceBiometric: true,
    protectionEnabled: false,
    websiteBlockingEnabled: true,
    blockSearchKeywords: false,
    customBlockedDomains: [],
    uninstallProtectionEnabled: true,
    lockedPackages: [],
    relockTiming: 'IMMEDIATELY',
    themeMode: 'DARK',
    failedAttempts: 0,
    lockoutUntilMs: 0,
    lockoutUntilElapsedMs: 0,
    permissions: {
      usageAccess: false,
      overlay: false,
      notifications: false,
      batteryOptimizationIgnored: false,
      accessibility: false,
      deviceAdmin: false,
    },
    biometricHardware: 'AVAILABLE',
    installedApps: [...DEFAULT_INSTALLED_APPS],
  };
}

export async function createConfiguredDemoState(): Promise<PersistedSafeLockData> {
  const [pinHash, q1Hash, q2Hash] = await Promise.all([
    hashSecretPbkdf2('1234'),
    hashSecretPbkdf2(normalizeSecurityAnswer('St Marys')),
    hashSecretPbkdf2(normalizeSecurityAnswer('Arun')),
  ]);
  return {
    onboardingCompleted: true,
    authMethod: 'PIN',
    pinHash: pinHash.hashBase64,
    pinSalt: pinHash.saltBase64,
    pinLength: 4,
    securityQuestion: SECURITY_QUESTIONS[0],
    answerHash: q1Hash.hashBase64,
    answerSalt: q1Hash.saltBase64,
    secondaryQuestion: SECURITY_QUESTIONS[1],
    secondaryAnswerHash: q2Hash.hashBase64,
    secondaryAnswerSalt: q2Hash.saltBase64,
    fingerprintEnabled: true,
    faceUnlockEnabled: true,
    allowWeakFaceBiometric: true,
    protectionEnabled: true,
    websiteBlockingEnabled: true,
    blockSearchKeywords: false,
    customBlockedDomains: [],
    uninstallProtectionEnabled: true,
    lockedPackages: [
      'com.instagram.android',
      'com.vaultbank.mobile',
      'com.google.android.apps.photos',
    ],
    relockTiming: 'IMMEDIATELY',
    themeMode: 'DARK',
    failedAttempts: 0,
    lockoutUntilMs: 0,
    lockoutUntilElapsedMs: 0,
    permissions: {
      usageAccess: true,
      overlay: true,
      notifications: true,
      batteryOptimizationIgnored: true,
      accessibility: true,
      deviceAdmin: true,
    },
    biometricHardware: 'AVAILABLE',
    installedApps: [...DEFAULT_INSTALLED_APPS],
  };
}

export function hasRequiredPermissions(perms: PermissionState): boolean {
  return perms.usageAccess && perms.overlay && perms.notifications;
}

export function getLockoutRemainingSeconds(
  lockoutUntilMs: number,
  nowMs: number,
  lockoutUntilElapsedMs = 0,
  elapsedNowMs = 0
): number {
  const epochDiff = lockoutUntilMs - nowMs;
  const monoDiff = lockoutUntilElapsedMs > 0 ? lockoutUntilElapsedMs - elapsedNowMs : 0;
  // Use the stricter remaining window so advancing wall clock cannot bypass an active lockout.
  const diff = Math.max(epochDiff, monoDiff);
  if (diff <= 0) return 0;
  return Math.ceil(diff / 1000);
}

export function applyFailedAttempt(
  failedAttempts: number,
  nowMs: number,
  elapsedNowMs = 0
): {
  failedAttempts: number;
  lockoutUntilMs: number;
  lockoutUntilElapsedMs: number;
  triggeredLockout: boolean;
} {
  const next = failedAttempts + 1;
  if (next >= MAX_FAILED_ATTEMPTS) {
    return {
      failedAttempts: 0,
      lockoutUntilMs: nowMs + LOCKOUT_DURATION_MS,
      lockoutUntilElapsedMs: elapsedNowMs > 0 ? elapsedNowMs + LOCKOUT_DURATION_MS : 0,
      triggeredLockout: true,
    };
  }
  return {
    failedAttempts: next,
    lockoutUntilMs: 0,
    lockoutUntilElapsedMs: 0,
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

  if (foregroundPackage === SAFELOCK_PACKAGE_NAME) {
    return { shouldLock: false, nextSession: session };
  }

  const nextUnlocked = { ...session.unlockedTimestamps };

  if (
    relockTiming === 'IMMEDIATELY' &&
    session.lastObservedPackage &&
    session.lastObservedPackage !== foregroundPackage
  ) {
    delete nextUnlocked[session.lastObservedPackage];
  }

  const nextSession: LockSessionState = {
    ...session,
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
    const durationMs = getRelockDurationMs(relockTiming);
    if (relockTiming === 'IMMEDIATELY' || durationMs === null) {
      return { shouldLock: false, nextSession };
    }
    if (nowMs - unlockedAt < durationMs) {
      return { shouldLock: false, nextSession };
    }
    delete nextUnlocked[foregroundPackage];
  }

  return { shouldLock: true, nextSession };
}

export function normalizeDomain(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/^www\./, '')
    .split('/')[0]
    .split('?')[0]
    .split('#')[0]
    .split(':')[0]
    .replace(/\.+$/, '');
}

export function getBlockedDomainsForState(
  lockedPackages: string[],
  customBlockedDomains: string[] = []
): string[] {
  const domains = new Set<string>();
  for (const pkg of lockedPackages) {
    const entry = APP_DOMAIN_MAP[pkg];
    if (entry) {
      for (const d of entry.domains) domains.add(normalizeDomain(d));
    }
  }
  for (const custom of customBlockedDomains) {
    const cleaned = normalizeDomain(custom);
    if (cleaned.includes('.') && cleaned.length >= 4) domains.add(cleaned);
  }
  return Array.from(domains);
}

export function matchBlockedWebsite(params: {
  input: string;
  lockedPackages: string[];
  customBlockedDomains?: string[];
  websiteBlockingEnabled: boolean;
  blockSearchKeywords: boolean;
  unlockedDomains?: Record<string, number>;
  relockTiming: RelockTiming;
  nowMs: number;
}): { blocked: boolean; matchedDomain: string | null; reason: 'DOMAIN' | 'KEYWORD' | null } {
  const {
    input,
    lockedPackages,
    customBlockedDomains = [],
    websiteBlockingEnabled,
    blockSearchKeywords,
    unlockedDomains = {},
    relockTiming,
    nowMs,
  } = params;

  if (!websiteBlockingEnabled) {
    return { blocked: false, matchedDomain: null, reason: null };
  }

  const trimmed = input.trim().toLowerCase();
  if (!trimmed) {
    return { blocked: false, matchedDomain: null, reason: null };
  }

  const domains = getBlockedDomainsForState(lockedPackages, customBlockedDomains);

  const isTemporarilyUnlocked = (domain: string): boolean => {
    const unlockedAt = unlockedDomains[domain];
    if (unlockedAt === undefined) return false;
    const durationMs = getRelockDurationMs(relockTiming);
    if (relockTiming === 'IMMEDIATELY') return nowMs - unlockedAt < THIRTY_SECONDS_MS;
    if (durationMs === null) return true;
    return nowMs - unlockedAt < durationMs;
  };

  // Extract hostname or embedded domain inside URL / search query (e.g. "m.instagram.com/myid")
  const normalizedHost = normalizeDomain(trimmed);
  for (const domain of domains) {
    const hostMatch =
      normalizedHost === domain ||
      normalizedHost.endsWith(`.${domain}`) ||
      trimmed.includes(`//${domain}`) ||
      trimmed.includes(`.${domain}/`) ||
      trimmed.includes(` ${domain}`) ||
      trimmed.includes(`=${domain}`) ||
      new RegExp(`(^|[^a-z0-9-])${domain.replace(/\./g, '\\.')}([^a-z0-9-]|$)`).test(trimmed);

    if (hostMatch) {
      if (isTemporarilyUnlocked(domain)) {
        return { blocked: false, matchedDomain: null, reason: null };
      }
      return { blocked: true, matchedDomain: domain, reason: 'DOMAIN' };
    }
  }

  // Optional search keyword blocking (e.g. typing "instagram" in Google Search)
  if (blockSearchKeywords) {
    for (const pkg of lockedPackages) {
      const entry = APP_DOMAIN_MAP[pkg];
      if (!entry) continue;
      for (const kw of entry.keywords) {
        const kwRegex = new RegExp(`(^|[^a-z0-9])${kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^a-z0-9]|$)`, 'i');
        if (kwRegex.test(trimmed)) {
          const primaryDomain = normalizeDomain(entry.domains[0] ?? kw);
          if (isTemporarilyUnlocked(primaryDomain)) {
            return { blocked: false, matchedDomain: null, reason: null };
          }
          return { blocked: true, matchedDomain: primaryDomain, reason: 'KEYWORD' };
        }
      }
    }
  }

  return { blocked: false, matchedDomain: null, reason: null };
}

/**
 * Explicitly enforces the user rule:
 * - INSTALL and UPDATE are NEVER blocked.
 * - Only UNINSTALL / DELETE actions require authentication.
 */
export function shouldBlockPackageAction(params: {
  action: PackageActionKind;
  uninstallProtectionEnabled: boolean;
  protectionEnabled: boolean;
  uninstallGraceUntilMs: number;
  nowMs: number;
}): boolean {
  const { action, uninstallProtectionEnabled, protectionEnabled, uninstallGraceUntilMs, nowMs } = params;
  if (action === 'INSTALL' || action === 'UPDATE' || action === 'APP_INFO_OTHER') {
    return false;
  }
  if (!protectionEnabled || !uninstallProtectionEnabled) {
    return false;
  }
  if (uninstallGraceUntilMs > nowMs) {
    return false;
  }
  return true;
}

export function markAppUnlocked(
  session: LockSessionState,
  packageName: string,
  nowMs: number
): LockSessionState {
  return {
    ...session,
    unlockedTimestamps: {
      ...session.unlockedTimestamps,
      [packageName]: nowMs,
    },
    lastObservedPackage: packageName,
  };
}

export function markDomainUnlocked(
  session: LockSessionState,
  domain: string,
  nowMs: number
): LockSessionState {
  return {
    ...session,
    unlockedDomains: {
      ...session.unlockedDomains,
      [normalizeDomain(domain)]: nowMs,
    },
  };
}

export function grantUninstallGrace(
  session: LockSessionState,
  nowMs: number
): LockSessionState {
  return {
    ...session,
    uninstallGraceUntilMs: nowMs + UNINSTALL_GRACE_MS,
  };
}

export function clearSessionOnScreenOff(): LockSessionState {
  return {
    unlockedTimestamps: {},
    unlockedDomains: {},
    uninstallGraceUntilMs: 0,
    lastObservedPackage: null,
  };
}

export function validatePinFormat(pin: string): string | null {
  if (!/^\d+$/.test(pin)) return 'PIN must contain digits only.';
  if (pin.length < 4 || pin.length > 6) return 'PIN must be 4 to 6 digits.';
  return null;
}

export function validatePasswordFormat(password: string): string | null {
  if (password.trim().length < 4) return 'Password must be at least 4 characters.';
  if (password.length > 64) return 'Password must be 64 characters or fewer.';
  return null;
}

export function validatePatternFormat(nodes: number[]): string | null {
  if (!Array.isArray(nodes) || nodes.length < 4) {
    return 'Connect at least 4 dots for your pattern.';
  }
  const unique = new Set(nodes);
  if (unique.size !== nodes.length) {
    return 'Pattern dots cannot repeat.';
  }
  if (nodes.some((n) => !Number.isInteger(n) || n < 0 || n > 8)) {
    return 'Pattern contains invalid dots.';
  }
  return null;
}

export function validateCredentialByMethod(method: AuthMethod, secret: string): string | null {
  if (method === 'PIN') return validatePinFormat(secret);
  if (method === 'PASSWORD') return validatePasswordFormat(secret);
  const parts = secret
    .split('-')
    .filter(Boolean)
    .map((x) => Number(x));
  return validatePatternFormat(parts);
}

export function serializePattern(nodes: number[]): string {
  return nodes.join('-');
}

export function getAuthMethodLabel(method: AuthMethod): string {
  if (method === 'PASSWORD') return 'Password';
  if (method === 'PATTERN') return 'Pattern';
  return 'PIN';
}

export function isFlagSecureScreen(
  lockTargetPackage: string | null,
  destination: SafeLockDestination,
  extraLockActive = false
): boolean {
  return (
    lockTargetPackage !== null ||
    extraLockActive ||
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
      authMethod:
        parsed.authMethod === 'PASSWORD' || parsed.authMethod === 'PATTERN'
          ? parsed.authMethod
          : 'PIN',
      permissions: {
        ...defaults.permissions,
        ...(parsed.permissions ?? {}),
      },
      lockedPackages: Array.isArray(parsed.lockedPackages) ? parsed.lockedPackages : [],
      customBlockedDomains: Array.isArray(parsed.customBlockedDomains)
        ? parsed.customBlockedDomains
        : [],
      installedApps:
        Array.isArray(parsed.installedApps) && parsed.installedApps.length > 0
          ? parsed.installedApps
          : defaults.installedApps,
      // Elapsed monotonic timestamps belong to a single runtime session; discard stale values on reload.
      lockoutUntilElapsedMs: 0,
    };
  } catch {
    return null;
  }
}
