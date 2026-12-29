import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BatteryFull,
  ChevronLeft,
  Circle,
  Download,
  EyeOff,
  Lock,
  Shield,
  Square,
  WifiOff,
} from 'lucide-react';
import { ANDROID_PROJECT_FILES } from './androidProject';
import { AndroidSourceExplorer } from './components/AndroidSourceExplorer';
import { DeviceControlsPanel } from './components/DeviceControlsPanel';
import { PlatformNotesView } from './components/PlatformNotesView';
import { TestingChecklistView } from './components/TestingChecklistView';
import { PhoneLockScreen } from './components/phone/PhoneLockScreen';
import {
  AndroidLauncherScreen,
  OpenedTargetAppScreen,
  PhoneHomeScreen,
  PhoneSettingsScreen,
  SimulatedBrowserScreen,
} from './components/phone/PhoneMainScreens';
import {
  PhonePermissionsScreen,
  PhonePinSetupScreen,
  PhoneWelcomeScreen,
} from './components/phone/PhoneOnboardingScreens';
import {
  hashSecretPbkdf2,
  normalizeSecurityAnswer,
  verifySecretPbkdf2,
} from './safelock/crypto';
import {
  BROWSER_PACKAGES,
  EXTRA_INSTALLABLE_APPS,
  LEGACY_STORAGE_KEY,
  STORAGE_KEY,
  applyFailedAttempt,
  clearSessionOnScreenOff,
  createConfiguredDemoState,
  createInitialPersistedState,
  deserializePersistedState,
  getAuthMethodLabel,
  getLockoutRemainingSeconds,
  getMonotonicNowMs,
  grantUninstallGrace,
  hasRequiredPermissions,
  isFlagSecureScreen,
  markAppUnlocked,
  markDomainUnlocked,
  matchBlockedWebsite,
  normalizeDomain,
  serializePersistedState,
  shouldBlockPackageAction,
  shouldTriggerLockScreen,
  type AppFilter,
  type AuthMethod,
  type BiometricHardwareState,
  type LockContextKind,
  type LockSessionState,
  type PermissionState,
  type PersistedSafeLockData,
  type SafeLockDestination,
  type SimulatedApp,
} from './safelock/engine';
import { buildZipArchive } from './utils/zipBuilder';

type WorkspaceTab = 'DEMO' | 'SOURCE' | 'CHECKLIST' | 'NOTES';
type PhoneSurface = 'SAFELOCK' | 'LAUNCHER' | 'TARGET_APP' | 'BROWSER';

function loadInitialData(): PersistedSafeLockData {
  const current = deserializePersistedState(localStorage.getItem(STORAGE_KEY));
  if (current) return current;
  const legacy = deserializePersistedState(localStorage.getItem(LEGACY_STORAGE_KEY));
  if (legacy) return legacy;
  return createInitialPersistedState();
}

export default function App() {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('DEMO');
  const [data, setData] = useState<PersistedSafeLockData>(loadInitialData);

  const [destination, setDestination] = useState<SafeLockDestination>(() => {
    const saved = loadInitialData();
    if (!saved.pinHash) return 'WELCOME';
    if (!saved.onboardingCompleted) return 'PERMISSIONS';
    return 'SELF_LOCK';
  });

  const [phoneSurface, setPhoneSurface] = useState<PhoneSurface>('SAFELOCK');
  const [lockContext, setLockContext] = useState<LockContextKind>('SELF');
  const [lockTargetPackage, setLockTargetPackage] = useState<string | null>(null);
  const [blockedDomain, setBlockedDomain] = useState<string | null>(null);
  const [blockedReason, setBlockedReason] = useState<'DOMAIN' | 'KEYWORD' | null>(null);
  const [pendingUninstallApp, setPendingUninstallApp] = useState<SimulatedApp | null>(null);

  const [activeTargetApp, setActiveTargetApp] = useState<SimulatedApp | null>(null);
  const [activeBrowserApp, setActiveBrowserApp] = useState<SimulatedApp | null>(null);
  const [browserUrl, setBrowserUrl] = useState('https://wikipedia.org');
  const [launcherUninstallMode, setLauncherUninstallMode] = useState(false);

  const [lockSession, setLockSession] = useState<LockSessionState>(() =>
    clearSessionOnScreenOff()
  );

  const [searchQuery, setSearchQuery] = useState('');
  const [filter, setFilter] = useState<AppFilter>('ALL');
  const [isLoadingApps, setIsLoadingApps] = useState(false);
  const [isLandscape, setIsLandscape] = useState(false);
  const [screenOff, setScreenOff] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [elapsedNowMs, setElapsedNowMs] = useState(() => getMonotonicNowMs());
  const [lastEventMessage, setLastEventMessage] = useState(
    'Ready — create a PIN, Password, or Pattern, or load the pre-configured demo.'
  );

  // Support ?autostart=1 to jump directly into a pre-configured Home screen for instant testing
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      void createConfiguredDemoState().then((demo) => {
        setData(demo);
        setDestination('HOME');
        setPhoneSurface('SAFELOCK');
        setLockTargetPackage(null);
        setBlockedDomain(null);
        setBlockedReason(null);
        setPendingUninstallApp(null);
        setLastEventMessage(
          'Loaded pre-configured SafeLock vault (PIN: 1234 · Q1: St Marys · Q2: Arun).'
        );
      });
    }
  }, []);

  // Persist to localStorage so lockout & PBKDF2 hashes survive page reloads
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, serializePersistedState(data));
    } catch {
      // Ignore quota errors
    }
  }, [data]);

  // 500ms ticker for monotonic + wall-clock persistent 30-second lockout countdown
  useEffect(() => {
    if (data.lockoutUntilMs <= 0 && data.lockoutUntilElapsedMs <= 0) return;
    const id = window.setInterval(() => {
      const t = Date.now();
      const mono = getMonotonicNowMs();
      setNowMs(t);
      setElapsedNowMs(mono);
      const remaining = getLockoutRemainingSeconds(
        data.lockoutUntilMs,
        t,
        data.lockoutUntilElapsedMs,
        mono
      );
      if (remaining <= 0) {
        setData((prev) =>
          prev.lockoutUntilMs > 0 || prev.lockoutUntilElapsedMs > 0
            ? { ...prev, lockoutUntilMs: 0, lockoutUntilElapsedMs: 0, failedAttempts: 0 }
            : prev
        );
      }
    }, 500);
    return () => window.clearInterval(id);
  }, [data.lockoutUntilMs, data.lockoutUntilElapsedMs]);

  const lockoutRemainingSeconds = getLockoutRemainingSeconds(
    data.lockoutUntilMs,
    nowMs,
    data.lockoutUntilElapsedMs,
    elapsedNowMs
  );

  const phoneDark = useMemo(() => {
    if (data.themeMode === 'DARK') return true;
    if (data.themeMode === 'LIGHT') return false;
    return (
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-color-scheme: dark)').matches
    );
  }, [data.themeMode]);

  const extraLockActive = blockedDomain !== null || pendingUninstallApp !== null;
  const isFlagSecure =
    phoneSurface === 'SAFELOCK' &&
    isFlagSecureScreen(lockTargetPackage, destination, extraLockActive);

  const handleDownloadZip = useCallback(() => {
    const archive = buildZipArchive(
      ANDROID_PROJECT_FILES.map((file) => ({
        path: `SafeLock/${file.path}`,
        content: file.content,
      }))
    );
    const buffer = archive.buffer.slice(
      archive.byteOffset,
      archive.byteOffset + archive.byteLength
    ) as ArrayBuffer;
    const blob = new Blob([buffer], { type: 'application/zip' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'SafeLock-Android-Project.zip';
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setLastEventMessage(
      `Downloaded SafeLock-Android-Project.zip (${ANDROID_PROJECT_FILES.length} files).`
    );
  }, []);

  const handleCompleteOnboardingSetup = async (params: {
    authMethod: AuthMethod;
    secret: string;
    pinLength: number;
    question1: string;
    answer1: string;
    question2: string;
    answer2: string;
    enableFingerprint: boolean;
    enableFace: boolean;
  }) => {
    const [secretSalted, a1Salted, a2Salted] = await Promise.all([
      hashSecretPbkdf2(params.secret),
      hashSecretPbkdf2(normalizeSecurityAnswer(params.answer1)),
      hashSecretPbkdf2(normalizeSecurityAnswer(params.answer2)),
    ]);
    setData((prev) => ({
      ...prev,
      authMethod: params.authMethod,
      pinHash: secretSalted.hashBase64,
      pinSalt: secretSalted.saltBase64,
      pinLength: params.authMethod === 'PIN' ? params.pinLength : 4,
      securityQuestion: params.question1,
      answerHash: a1Salted.hashBase64,
      answerSalt: a1Salted.saltBase64,
      secondaryQuestion: params.question2,
      secondaryAnswerHash: a2Salted.hashBase64,
      secondaryAnswerSalt: a2Salted.saltBase64,
      fingerprintEnabled:
        params.enableFingerprint && prev.biometricHardware === 'AVAILABLE',
      faceUnlockEnabled: params.enableFace && prev.biometricHardware === 'AVAILABLE',
      failedAttempts: 0,
      lockoutUntilMs: 0,
      lockoutUntilElapsedMs: 0,
    }));
    setDestination('PERMISSIONS');
    setLastEventMessage(
      `${getAuthMethodLabel(params.authMethod)} & 2 recovery questions hashed with PBKDF2-SHA256.`
    );
  };

  const handleGrantPermission = (key: keyof PermissionState) => {
    setData((prev) => ({
      ...prev,
      permissions: { ...prev.permissions, [key]: true },
    }));
    setLastEventMessage(`Granted Android permission: ${key}.`);
  };

  const handleFinishPermissions = () => {
    const requiredOk = hasRequiredPermissions(data.permissions);
    setData((prev) => ({
      ...prev,
      onboardingCompleted: true,
      protectionEnabled: !prev.onboardingCompleted ? requiredOk : prev.protectionEnabled,
    }));
    setDestination('HOME');
    setLastEventMessage(
      requiredOk
        ? 'Onboarding complete — AppLockService, Website Guard & Uninstall Guard ready.'
        : 'Returned to SafeLock Home.'
    );
  };

  const handleVerifySecret = async (secret: string): Promise<boolean> => {
    const t = Date.now();
    const mono = getMonotonicNowMs();
    setNowMs(t);
    setElapsedNowMs(mono);
    if (
      getLockoutRemainingSeconds(data.lockoutUntilMs, t, data.lockoutUntilElapsedMs, mono) > 0
    ) {
      return false;
    }
    const matched = await verifySecretPbkdf2(secret, data.pinHash, data.pinSalt);
    if (matched) {
      setData((prev) => ({
        ...prev,
        failedAttempts: 0,
        lockoutUntilMs: 0,
        lockoutUntilElapsedMs: 0,
      }));
      return true;
    }
    const next = applyFailedAttempt(data.failedAttempts, t, mono);
    setData((prev) => ({
      ...prev,
      failedAttempts: next.failedAttempts,
      lockoutUntilMs: next.lockoutUntilMs,
      lockoutUntilElapsedMs: next.lockoutUntilElapsedMs,
    }));
    if (next.triggeredLockout) {
      setLastEventMessage('5 failed attempts — 30-second monotonic lockout active.');
    }
    return false;
  };

  const hasSecondaryQuestion = Boolean(
    data.secondaryAnswerHash && data.secondaryAnswerSalt
  );

  const handleVerifySecurityAnswers = async (
    answer1: string,
    answer2: string
  ): Promise<boolean> => {
    const t = Date.now();
    const mono = getMonotonicNowMs();
    setNowMs(t);
    setElapsedNowMs(mono);
    if (
      getLockoutRemainingSeconds(data.lockoutUntilMs, t, data.lockoutUntilElapsedMs, mono) > 0
    ) {
      return false;
    }
    const ok1 = await verifySecretPbkdf2(
      normalizeSecurityAnswer(answer1),
      data.answerHash,
      data.answerSalt
    );
    const ok2 = hasSecondaryQuestion
      ? await verifySecretPbkdf2(
          normalizeSecurityAnswer(answer2),
          data.secondaryAnswerHash,
          data.secondaryAnswerSalt
        )
      : true;

    if (ok1 && ok2) {
      setData((prev) => ({
        ...prev,
        failedAttempts: 0,
        lockoutUntilMs: 0,
        lockoutUntilElapsedMs: 0,
      }));
      setLastEventMessage('Emergency recovery answers verified.');
      return true;
    }
    const next = applyFailedAttempt(data.failedAttempts, t, mono);
    setData((prev) => ({
      ...prev,
      failedAttempts: next.failedAttempts,
      lockoutUntilMs: next.lockoutUntilMs,
      lockoutUntilElapsedMs: next.lockoutUntilElapsedMs,
    }));
    return false;
  };

  const handleUpdateCredential = async (newMethod: AuthMethod, newSecret: string) => {
    const salted = await hashSecretPbkdf2(newSecret);
    setData((prev) => ({
      ...prev,
      authMethod: newMethod,
      pinHash: salted.hashBase64,
      pinSalt: salted.saltBase64,
      pinLength: newMethod === 'PIN' ? newSecret.length : prev.pinLength,
      failedAttempts: 0,
      lockoutUntilMs: 0,
      lockoutUntilElapsedMs: 0,
    }));
    setLastEventMessage(
      `${getAuthMethodLabel(newMethod)} updated with a fresh 16-byte PBKDF2 salt.`
    );
  };

  const handleUpdateQuestions = async (
    q1: string,
    a1: string,
    q2: string,
    a2: string
  ) => {
    const [a1Salted, a2Salted] = await Promise.all([
      hashSecretPbkdf2(normalizeSecurityAnswer(a1)),
      hashSecretPbkdf2(normalizeSecurityAnswer(a2)),
    ]);
    setData((prev) => ({
      ...prev,
      securityQuestion: q1,
      answerHash: a1Salted.hashBase64,
      answerSalt: a1Salted.saltBase64,
      secondaryQuestion: q2,
      secondaryAnswerHash: a2Salted.hashBase64,
      secondaryAnswerSalt: a2Salted.saltBase64,
    }));
    setLastEventMessage('Both emergency recovery questions re-hashed.');
  };

  const clearLockOverlay = () => {
    setLockTargetPackage(null);
    setBlockedDomain(null);
    setBlockedReason(null);
    setPendingUninstallApp(null);
  };

  const openAppOrBrowserSurface = (app: SimulatedApp) => {
    if (BROWSER_PACKAGES.has(app.packageName)) {
      setActiveBrowserApp(app);
      setActiveTargetApp(app);
      setPhoneSurface('BROWSER');
    } else {
      setActiveTargetApp(app);
      setPhoneSurface('TARGET_APP');
    }
  };

  const handleLaunchAppFromLauncher = (app: SimulatedApp) => {
    const now = Date.now();
    const decision = shouldTriggerLockScreen({
      foregroundPackage: app.packageName,
      protectionEnabled: data.protectionEnabled,
      permissions: data.permissions,
      lockedPackages: data.lockedPackages,
      relockTiming: data.relockTiming,
      session: lockSession,
      nowMs: now,
    });
    setLockSession(decision.nextSession);

    if (decision.shouldLock) {
      clearLockOverlay();
      setLockContext('APP');
      setLockTargetPackage(app.packageName);
      setActiveTargetApp(app);
      setPhoneSurface('SAFELOCK');
      setLastEventMessage(
        `AppLockService detected ${app.label} — opened strict lock screen.`
      );
    } else {
      clearLockOverlay();
      openAppOrBrowserSurface(app);
      setLastEventMessage(`Opened ${app.label} without lock prompt.`);
    }
  };

  const handleBrowserNavigate = (input: string) => {
    const trimmed = input.trim();
    if (!trimmed) return;
    const now = Date.now();
    const check = matchBlockedWebsite({
      input: trimmed,
      lockedPackages: data.lockedPackages,
      customBlockedDomains: data.customBlockedDomains,
      websiteBlockingEnabled: data.protectionEnabled && data.websiteBlockingEnabled,
      blockSearchKeywords: data.blockSearchKeywords,
      unlockedDomains: lockSession.unlockedDomains,
      relockTiming: data.relockTiming,
      nowMs: now,
    });

    if (check.blocked && check.matchedDomain) {
      setBrowserUrl(trimmed);
      setLockContext('WEBSITE');
      setLockTargetPackage(null);
      setPendingUninstallApp(null);
      setBlockedDomain(check.matchedDomain);
      setBlockedReason(check.reason);
      setPhoneSurface('SAFELOCK');
      setLastEventMessage(
        check.reason === 'KEYWORD'
          ? `Blocked search "${trimmed}" matching locked app (${check.matchedDomain}).`
          : `AccessibilityService blocked ${check.matchedDomain} inside ${activeBrowserApp?.label ?? 'browser'}.`
      );
      return;
    }

    setBrowserUrl(trimmed);
    setPhoneSurface('BROWSER');
    setLastEventMessage(`Browser opened "${trimmed}" (allowed).`);
  };

  const completeUninstallRemoval = (app: SimulatedApp) => {
    setData((prev) => ({
      ...prev,
      installedApps: prev.installedApps.filter((a) => a.packageName !== app.packageName),
      lockedPackages: prev.lockedPackages.filter((pkg) => pkg !== app.packageName),
    }));
    setLauncherUninstallMode(false);
    setLastEventMessage(
      `ACTION_PACKAGE_REMOVED: ${app.label} uninstalled after authentication.`
    );
  };

  const handleRequestUninstallApp = (app: SimulatedApp) => {
    const now = Date.now();
    const mustBlock = shouldBlockPackageAction({
      action: 'UNINSTALL',
      uninstallProtectionEnabled: data.uninstallProtectionEnabled,
      protectionEnabled: data.protectionEnabled,
      uninstallGraceUntilMs: lockSession.uninstallGraceUntilMs,
      nowMs: now,
    });

    if (mustBlock) {
      clearLockOverlay();
      setLockContext('UNINSTALL');
      setPendingUninstallApp(app);
      setPhoneSurface('SAFELOCK');
      setLastEventMessage(
        `Uninstall Guard intercepted deletion of ${app.label} — Fingerprint or ${getAuthMethodLabel(data.authMethod)} required.`
      );
      return;
    }

    completeUninstallRemoval(app);
  };

  const handleOpenBrowserTest = () => {
    const chrome =
      data.installedApps.find((a) => a.packageName === 'com.android.chrome') ??
      data.installedApps.find((a) => BROWSER_PACKAGES.has(a.packageName)) ??
      data.installedApps[0];
    if (!chrome) return;
    setActiveBrowserApp(chrome);
    setBrowserUrl('https://wikipedia.org');
    clearLockOverlay();
    setPhoneSurface('BROWSER');
    setLastEventMessage(`Opened ${chrome.label} simulator — try instagram.com!`);
  };

  const handleOpenSafeLockFromLauncher = () => {
    clearLockOverlay();
    setActiveTargetApp(null);
    setPhoneSurface('SAFELOCK');
    setLauncherUninstallMode(false);
    if (data.pinHash && data.onboardingCompleted) {
      setLockContext('SELF');
      setDestination('SELF_LOCK');
      setLastEventMessage('Opening SafeLock vault requires authentication.');
    } else if (!data.pinHash) {
      setDestination('WELCOME');
    } else {
      setDestination('PERMISSIONS');
    }
  };

  const handleReturnToAndroidLauncher = () => {
    const now = Date.now();
    const updated = shouldTriggerLockScreen({
      foregroundPackage: 'com.android.launcher',
      protectionEnabled: data.protectionEnabled,
      permissions: data.permissions,
      lockedPackages: data.lockedPackages,
      relockTiming: data.relockTiming,
      session: lockSession,
      nowMs: now,
    });
    setLockSession(updated.nextSession);
    clearLockOverlay();
    setActiveTargetApp(null);
    setPhoneSurface('LAUNCHER');
    if (data.pinHash && data.onboardingCompleted) {
      setDestination('SELF_LOCK');
      setLockContext('SELF');
    }
    setLastEventMessage('Returned to Android Home launcher.');
  };

  const handlePhoneBackButton = () => {
    if (screenOff) return;
    if (
      phoneSurface === 'SAFELOCK' &&
      (lockTargetPackage !== null || extraLockActive || destination === 'SELF_LOCK')
    ) {
      handleReturnToAndroidLauncher();
      return;
    }
    if (phoneSurface === 'SAFELOCK' && destination === 'SETTINGS') {
      setDestination('HOME');
      return;
    }
    if (
      phoneSurface === 'SAFELOCK' &&
      destination === 'PERMISSIONS' &&
      data.onboardingCompleted
    ) {
      setDestination('HOME');
      return;
    }
    if (phoneSurface === 'TARGET_APP' || phoneSurface === 'BROWSER') {
      handleReturnToAndroidLauncher();
      return;
    }
    if (phoneSurface === 'SAFELOCK' && destination === 'HOME') {
      handleReturnToAndroidLauncher();
    }
  };

  const handleToggleProtection = (enabled: boolean) => {
    if (enabled && !hasRequiredPermissions(data.permissions)) {
      setDestination('PERMISSIONS');
      setLastEventMessage('Required permissions missing — opened Permissions screen.');
      return;
    }
    setData((prev) => ({ ...prev, protectionEnabled: enabled }));
    if (!enabled) {
      setLockSession(clearSessionOnScreenOff());
    }
    setLastEventMessage(
      enabled
        ? 'Protection active: App Lock, Website Guard & Uninstall Guard running.'
        : 'Protection paused and services stopped.'
    );
  };

  const handleToggleAppLocked = (pkg: string) => {
    setData((prev) => {
      const exists = prev.lockedPackages.includes(pkg);
      const lockedPackages = exists
        ? prev.lockedPackages.filter((p) => p !== pkg)
        : [...prev.lockedPackages, pkg];
      return { ...prev, lockedPackages };
    });
  };

  const handleLoadReadyDemo = async () => {
    const demo = await createConfiguredDemoState();
    setData(demo);
    setLockSession(clearSessionOnScreenOff());
    clearLockOverlay();
    setActiveTargetApp(null);
    setDestination('HOME');
    setPhoneSurface('SAFELOCK');
    setScreenOff(false);
    setLauncherUninstallMode(false);
    setLastEventMessage(
      'Loaded pre-configured SafeLock vault (PIN: 1234 · Q1: St Marys · Q2: Arun).'
    );
  };

  const handleResetFresh = () => {
    const fresh = createInitialPersistedState();
    setData(fresh);
    setLockSession(clearSessionOnScreenOff());
    clearLockOverlay();
    setActiveTargetApp(null);
    setDestination('WELCOME');
    setPhoneSurface('SAFELOCK');
    setScreenOff(false);
    setLauncherUninstallMode(false);
    setLastEventMessage('Cleared storage and reset to Welcome onboarding.');
  };

  const handleSimulateScreenOffCycle = () => {
    if (!screenOff) {
      setScreenOff(true);
      setLockSession(clearSessionOnScreenOff());
      setLastEventMessage(
        'ACTION_SCREEN_OFF — polling stopped & all unlocked apps/sites/grace cleared.'
      );
    } else {
      setScreenOff(false);
      setLastEventMessage(
        data.protectionEnabled
          ? 'ACTION_SCREEN_ON — AppLockService & Website Guard resumed.'
          : 'Screen awake.'
      );
    }
  };

  const handleSimulateReboot = () => {
    setLockSession(clearSessionOnScreenOff());
    clearLockOverlay();
    setActiveTargetApp(null);
    setScreenOff(false);
    setPhoneSurface('LAUNCHER');
    if (data.pinHash && data.onboardingCompleted) {
      setDestination('SELF_LOCK');
      setLockContext('SELF');
    }
    setLastEventMessage(
      data.protectionEnabled && hasRequiredPermissions(data.permissions)
        ? 'BOOT_COMPLETED — BootReceiver restarted AppLockService automatically.'
        : 'Device rebooted — protection remained off.'
    );
  };

  const handleRevokeUsageAccess = () => {
    setData((prev) => ({
      ...prev,
      permissions: { ...prev.permissions, usageAccess: false },
    }));
    setLastEventMessage(
      'Usage Access revoked — Fix warning banner now shown on SafeLock Home.'
    );
  };

  const handleSetBiometricHardware = (state: BiometricHardwareState) => {
    setData((prev) => ({
      ...prev,
      biometricHardware: state,
      fingerprintEnabled: state === 'AVAILABLE' ? prev.fingerprintEnabled : false,
      faceUnlockEnabled: state === 'AVAILABLE' ? prev.faceUnlockEnabled : false,
    }));
    setLastEventMessage(
      state === 'NO_HARDWARE'
        ? 'No biometric hardware simulated — biometric prompts hidden.'
        : state === 'NONE_ENROLLED'
        ? 'No fingerprint/face enrolled — Enroll button shown in Settings.'
        : 'Strong biometric sensor enrolled.'
    );
  };

  const extraInstalled = EXTRA_INSTALLABLE_APPS.filter((extra) =>
    data.installedApps.some((a) => a.packageName === extra.packageName)
  );
  const nextInstallable = EXTRA_INSTALLABLE_APPS.find(
    (extra) => !data.installedApps.some((a) => a.packageName === extra.packageName)
  );

  const handleInstallApp = () => {
    if (!nextInstallable) return;
    // Installs MUST NEVER be blocked by SafeLock.
    const blocked = shouldBlockPackageAction({
      action: 'INSTALL',
      uninstallProtectionEnabled: data.uninstallProtectionEnabled,
      protectionEnabled: data.protectionEnabled,
      uninstallGraceUntilMs: lockSession.uninstallGraceUntilMs,
      nowMs: Date.now(),
    });
    if (blocked) return;

    setIsLoadingApps(true);
    setTimeout(() => {
      setData((prev) => ({
        ...prev,
        installedApps: [...prev.installedApps, nextInstallable].sort((a, b) =>
          a.label.localeCompare(b.label)
        ),
      }));
      setIsLoadingApps(false);
      setLastEventMessage(
        `Installed ${nextInstallable.label} immediately — installations are NEVER blocked.`
      );
    }, 240);
  };

  const handleUninstallApp = () => {
    const removable = extraInstalled[extraInstalled.length - 1];
    if (!removable) return;
    handleRequestUninstallApp(removable);
  };

  const lockedTargetApp =
    pendingUninstallApp ??
    (lockTargetPackage
      ? data.installedApps.find((a) => a.packageName === lockTargetPackage) ?? null
      : null);

  const showPersistentProtectionNotif =
    data.protectionEnabled && hasRequiredPermissions(data.permissions);

  const lockModeActive =
    lockTargetPackage !== null || blockedDomain !== null || pendingUninstallApp !== null;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Strict 3-Zone Top Navigation Bar */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-8">
          <button
            type="button"
            onClick={() => setActiveTab('DEMO')}
            className="inline-flex items-center gap-2 text-base sm:text-lg font-extrabold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span className="w-7 h-7 rounded-lg bg-gradient-to-br from-emerald-500 to-teal-600 text-white flex items-center justify-center shadow-xs">
              <Shield size={15} />
            </span>
            SafeLock
          </button>

          <nav aria-label="Primary sections" className="flex items-center gap-3 sm:gap-6">
            {(
              [
                { id: 'DEMO', label: 'Interactive Demo', shortLabel: 'Demo' },
                { id: 'SOURCE', label: 'Android Source', shortLabel: 'Source' },
                { id: 'CHECKLIST', label: 'Testing Checklist', shortLabel: 'QA' },
                { id: 'NOTES', label: 'Platform Notes', shortLabel: 'Notes' },
              ] as const
            ).map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  aria-current={active ? 'page' : undefined}
                  aria-label={tab.label}
                  className={`py-2 text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 border-b-2 cursor-pointer ${
                    active
                      ? 'border-emerald-600 text-emerald-700 font-semibold'
                      : 'border-transparent text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <span className="sm:hidden">{tab.shortLabel}</span>
                  <span className="hidden sm:inline">{tab.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={handleDownloadZip}
              aria-label="Download Android ZIP"
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-4 py-1.5 sm:py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer shadow-xs"
            >
              <Download size={14} />
              <span className="sm:hidden">ZIP</span>
              <span className="hidden sm:inline">Download Android ZIP</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {activeTab === 'DEMO' && (
          <div
            className={`grid grid-cols-1 gap-8 items-start ${
              isLandscape
                ? 'lg:grid-cols-[minmax(0,580px)_1fr]'
                : 'lg:grid-cols-[minmax(0,396px)_1fr]'
            }`}
          >
            {/* Interactive Android Phone Frame */}
            <div className="flex flex-col items-center">
              <div
                className={`w-full transition-all duration-200 rounded-[36px] p-2.5 bg-slate-900 shadow-2xl ring-1 ring-emerald-500/20 ${
                  isLandscape ? 'max-w-[560px]' : 'max-w-[376px]'
                }`}
              >
                <div
                  className={`rounded-[28px] overflow-hidden flex flex-col relative transition-colors ${
                    isLandscape ? 'h-[430px]' : 'h-[700px]'
                  } ${
                    phoneDark
                      ? 'bg-slate-950 text-slate-50 dark'
                      : 'bg-white text-slate-900'
                  }`}
                >
                  {/* Android System Status Bar */}
                  <div
                    className={`h-8 px-4 flex items-center justify-between text-[11px] font-medium shrink-0 select-none ${
                      phoneSurface === 'LAUNCHER'
                        ? 'bg-slate-950 text-slate-100'
                        : phoneDark
                        ? 'bg-slate-950 text-slate-300'
                        : 'bg-white text-slate-700'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span className="tabular-nums font-semibold">9:41</span>
                      {showPersistentProtectionNotif && (
                        <span
                          className="inline-flex items-center gap-1 text-emerald-500"
                          title="Persistent foreground notification: Protection active"
                        >
                          <Shield size={11} />
                          <span className="text-[10px]">Vault active</span>
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      {isFlagSecure && (
                        <span title="FLAG_SECURE enabled" className="text-slate-400">
                          <EyeOff size={12} />
                        </span>
                      )}
                      <WifiOff size={12} aria-label="Offline mode" />
                      <BatteryFull size={13} aria-hidden="true" />
                    </div>
                  </div>

                  {/* Screen Content */}
                  <div className="flex-1 min-h-0 relative overflow-hidden">
                    {screenOff ? (
                      <div className="absolute inset-0 bg-slate-950 text-slate-300 flex flex-col items-center justify-center gap-3 p-6 text-center z-40">
                        <Lock size={28} className="text-emerald-500" />
                        <p className="text-sm font-semibold text-white">Screen Off</p>
                        <p className="text-xs text-slate-400 max-w-[220px]">
                          SafeLock paused UsageStats polling and cleared temporary unlock sessions.
                        </p>
                        <button
                          type="button"
                          onClick={handleSimulateScreenOffCycle}
                          className="mt-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer"
                        >
                          Wake Screen
                        </button>
                      </div>
                    ) : phoneSurface === 'LAUNCHER' ? (
                      <AndroidLauncherScreen
                        apps={data.installedApps}
                        lockedPackages={data.lockedPackages}
                        protectionEnabled={data.protectionEnabled}
                        uninstallMode={launcherUninstallMode}
                        onToggleUninstallMode={() => setLauncherUninstallMode((v) => !v)}
                        onLaunchApp={handleLaunchAppFromLauncher}
                        onRequestUninstallApp={handleRequestUninstallApp}
                        onOpenSafeLock={handleOpenSafeLockFromLauncher}
                      />
                    ) : phoneSurface === 'BROWSER' && activeBrowserApp ? (
                      <SimulatedBrowserScreen
                        dark={phoneDark}
                        browserApp={activeBrowserApp}
                        currentUrl={browserUrl}
                        onNavigate={handleBrowserNavigate}
                        onReturnHome={handleReturnToAndroidLauncher}
                      />
                    ) : phoneSurface === 'TARGET_APP' && activeTargetApp ? (
                      <OpenedTargetAppScreen
                        dark={phoneDark}
                        app={activeTargetApp}
                        onReturnHome={handleReturnToAndroidLauncher}
                      />
                    ) : lockModeActive ? (
                      <PhoneLockScreen
                        dark={phoneDark}
                        lockContext={lockContext}
                        targetApp={lockedTargetApp}
                        blockedDomain={blockedDomain}
                        blockedReason={blockedReason}
                        authMethod={data.authMethod}
                        pinLength={data.pinLength}
                        fingerprintEnabled={data.fingerprintEnabled}
                        faceUnlockEnabled={data.faceUnlockEnabled}
                        biometricHardware={data.biometricHardware}
                        securityQuestion={data.securityQuestion}
                        secondaryQuestion={data.secondaryQuestion}
                        hasSecondaryQuestion={hasSecondaryQuestion}
                        lockoutRemainingSeconds={lockoutRemainingSeconds}
                        failedAttempts={data.failedAttempts}
                        onVerifySecret={handleVerifySecret}
                        onVerifySecurityAnswers={handleVerifySecurityAnswers}
                        onResetCredential={handleUpdateCredential}
                        onUnlocked={() => {
                          const now = Date.now();
                          if (pendingUninstallApp) {
                            const appToDelete = pendingUninstallApp;
                            setLockSession((prev) => grantUninstallGrace(prev, now));
                            clearLockOverlay();
                            completeUninstallRemoval(appToDelete);
                            setPhoneSurface('LAUNCHER');
                            return;
                          }
                          if (blockedDomain) {
                            const domain = blockedDomain;
                            setLockSession((prev) => markDomainUnlocked(prev, domain, now));
                            clearLockOverlay();
                            setPhoneSurface('BROWSER');
                            setLastEventMessage(
                              `Unlocked ${domain} — opened inside ${activeBrowserApp?.label ?? 'browser'}.`
                            );
                            return;
                          }
                          if (lockTargetPackage) {
                            const unlockedPkg = lockTargetPackage;
                            const unlockedApp =
                              data.installedApps.find((a) => a.packageName === unlockedPkg) ??
                              null;
                            setLockSession((prev) =>
                              markAppUnlocked(prev, unlockedPkg, now)
                            );
                            clearLockOverlay();
                            if (unlockedApp) {
                              openAppOrBrowserSurface(unlockedApp);
                            } else {
                              setPhoneSurface('LAUNCHER');
                            }
                            setLastEventMessage(
                              `Unlocked ${unlockedApp?.label ?? unlockedPkg}.`
                            );
                          }
                        }}
                        onBackToPhoneHome={handleReturnToAndroidLauncher}
                      />
                    ) : destination === 'WELCOME' ? (
                      <PhoneWelcomeScreen
                        dark={phoneDark}
                        onContinue={() => setDestination('PIN_SETUP')}
                      />
                    ) : destination === 'PIN_SETUP' ? (
                      <PhonePinSetupScreen
                        dark={phoneDark}
                        biometricHardware={data.biometricHardware}
                        onOpenEnrollSettings={() => {
                          handleSetBiometricHardware('AVAILABLE');
                          setLastEventMessage(
                            'Opened Android Biometric Enrollment and enrolled sensor.'
                          );
                        }}
                        onComplete={handleCompleteOnboardingSetup}
                      />
                    ) : destination === 'PERMISSIONS' ? (
                      <PhonePermissionsScreen
                        dark={phoneDark}
                        permissions={data.permissions}
                        isOnboarding={!data.onboardingCompleted}
                        onGrantPermission={handleGrantPermission}
                        onContinue={handleFinishPermissions}
                      />
                    ) : destination === 'SELF_LOCK' ? (
                      <PhoneLockScreen
                        dark={phoneDark}
                        lockContext="SELF"
                        targetApp={null}
                        authMethod={data.authMethod}
                        pinLength={data.pinLength}
                        fingerprintEnabled={data.fingerprintEnabled}
                        faceUnlockEnabled={data.faceUnlockEnabled}
                        biometricHardware={data.biometricHardware}
                        securityQuestion={data.securityQuestion}
                        secondaryQuestion={data.secondaryQuestion}
                        hasSecondaryQuestion={hasSecondaryQuestion}
                        lockoutRemainingSeconds={lockoutRemainingSeconds}
                        failedAttempts={data.failedAttempts}
                        onVerifySecret={handleVerifySecret}
                        onVerifySecurityAnswers={handleVerifySecurityAnswers}
                        onResetCredential={handleUpdateCredential}
                        onUnlocked={() => {
                          setDestination('HOME');
                          setLastEventMessage('Authenticated into SafeLock Vault.');
                        }}
                        onBackToPhoneHome={handleReturnToAndroidLauncher}
                      />
                    ) : destination === 'SETTINGS' ? (
                      <PhoneSettingsScreen
                        dark={phoneDark}
                        authMethod={data.authMethod}
                        fingerprintEnabled={data.fingerprintEnabled}
                        faceUnlockEnabled={data.faceUnlockEnabled}
                        allowWeakFaceBiometric={data.allowWeakFaceBiometric}
                        biometricHardware={data.biometricHardware}
                        websiteBlockingEnabled={data.websiteBlockingEnabled}
                        blockSearchKeywords={data.blockSearchKeywords}
                        customBlockedDomains={data.customBlockedDomains}
                        uninstallProtectionEnabled={data.uninstallProtectionEnabled}
                        relockTiming={data.relockTiming}
                        themeMode={data.themeMode}
                        securityQuestion={data.securityQuestion}
                        secondaryQuestion={data.secondaryQuestion}
                        onVerifySecret={handleVerifySecret}
                        onUpdateCredential={handleUpdateCredential}
                        onUpdateQuestions={handleUpdateQuestions}
                        onSetFingerprintEnabled={(enabled) =>
                          setData((prev) => ({ ...prev, fingerprintEnabled: enabled }))
                        }
                        onSetFaceUnlockEnabled={(enabled) =>
                          setData((prev) => ({ ...prev, faceUnlockEnabled: enabled }))
                        }
                        onSetAllowWeakFaceBiometric={(enabled) =>
                          setData((prev) => ({
                            ...prev,
                            allowWeakFaceBiometric: enabled,
                          }))
                        }
                        onSetWebsiteBlockingEnabled={(enabled) =>
                          setData((prev) => ({
                            ...prev,
                            websiteBlockingEnabled: enabled,
                          }))
                        }
                        onSetBlockSearchKeywords={(enabled) =>
                          setData((prev) => ({ ...prev, blockSearchKeywords: enabled }))
                        }
                        onAddCustomDomain={(domain) =>
                          setData((prev) => {
                            const cleaned = normalizeDomain(domain);
                            if (prev.customBlockedDomains.includes(cleaned)) return prev;
                            return {
                              ...prev,
                              customBlockedDomains: [...prev.customBlockedDomains, cleaned],
                            };
                          })
                        }
                        onRemoveCustomDomain={(domain) =>
                          setData((prev) => ({
                            ...prev,
                            customBlockedDomains: prev.customBlockedDomains.filter(
                              (d) => d !== domain
                            ),
                          }))
                        }
                        onSetUninstallProtectionEnabled={(enabled) =>
                          setData((prev) => ({
                            ...prev,
                            uninstallProtectionEnabled: enabled,
                          }))
                        }
                        onOpenEnrollSettings={() => {
                          handleSetBiometricHardware('AVAILABLE');
                          setLastEventMessage(
                            'Enrolled biometric via Android Security Settings.'
                          );
                        }}
                        onSetRelockTiming={(relockTiming) => {
                          setData((prev) => ({ ...prev, relockTiming }));
                          setLastEventMessage(`Relock timing set to ${relockTiming}.`);
                        }}
                        onSetThemeMode={(themeMode) =>
                          setData((prev) => ({ ...prev, themeMode }))
                        }
                        onBack={() => setDestination('HOME')}
                      />
                    ) : (
                      <PhoneHomeScreen
                        dark={phoneDark}
                        apps={data.installedApps}
                        isLoadingApps={isLoadingApps}
                        lockedPackages={data.lockedPackages}
                        protectionEnabled={data.protectionEnabled}
                        websiteBlockingEnabled={data.websiteBlockingEnabled}
                        uninstallProtectionEnabled={data.uninstallProtectionEnabled}
                        permissions={data.permissions}
                        searchQuery={searchQuery}
                        filter={filter}
                        onSearchChange={setSearchQuery}
                        onFilterChange={setFilter}
                        onToggleProtection={handleToggleProtection}
                        onToggleAppLocked={handleToggleAppLocked}
                        onOpenPermissions={() => setDestination('PERMISSIONS')}
                        onOpenSettings={() => setDestination('SETTINGS')}
                      />
                    )}
                  </div>

                  {/* Android 3-Button System Navigation Bar */}
                  <div
                    className={`h-11 px-10 flex items-center justify-between border-t shrink-0 ${
                      phoneSurface === 'LAUNCHER'
                        ? 'bg-slate-950 border-slate-800 text-slate-300'
                        : phoneDark
                        ? 'bg-slate-950 border-slate-800 text-slate-300'
                        : 'bg-slate-50 border-slate-200 text-slate-600'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={handlePhoneBackButton}
                      aria-label="Android Back button"
                      className="w-10 h-10 flex items-center justify-center rounded-full hover:bg-slate-200/60 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <ChevronLeft size={18} />
                    </button>
                    <button
                      type="button"
                      onClick={handleReturnToAndroidLauncher}
                      aria-label="Android Home button"
                      className="w-10 h-10 flex items-center justify-center rounded-full hover:bg-slate-200/60 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <Circle size={15} />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setLastEventMessage(
                          isFlagSecure
                            ? 'Android Recents preview masked by FLAG_SECURE.'
                            : 'Opened Android Recents.'
                        );
                      }}
                      aria-label="Android Recents button"
                      className="w-10 h-10 flex items-center justify-center rounded-full hover:bg-slate-200/60 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <Square size={14} />
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Companion Controls & Security Inspector */}
            <DeviceControlsPanel
              data={data}
              isFlagSecure={isFlagSecure}
              isLandscape={isLandscape}
              lockoutRemainingSeconds={lockoutRemainingSeconds}
              screenOff={screenOff}
              phoneSurface={phoneSurface}
              canInstallExtraApp={Boolean(nextInstallable)}
              canUninstallExtraApp={extraInstalled.length > 0}
              lastEventMessage={lastEventMessage}
              onLoadReadyDemo={handleLoadReadyDemo}
              onResetFresh={handleResetFresh}
              onOpenLauncher={handleReturnToAndroidLauncher}
              onOpenSafeLock={handleOpenSafeLockFromLauncher}
              onOpenBrowserTest={handleOpenBrowserTest}
              onSetBiometricHardware={handleSetBiometricHardware}
              onSimulateScreenOffCycle={handleSimulateScreenOffCycle}
              onSimulateReboot={handleSimulateReboot}
              onToggleOrientation={() => setIsLandscape((v) => !v)}
              onRevokeUsageAccess={handleRevokeUsageAccess}
              onInstallApp={handleInstallApp}
              onUninstallApp={handleUninstallApp}
            />
          </div>
        )}

        {activeTab === 'SOURCE' && (
          <AndroidSourceExplorer onDownloadZip={handleDownloadZip} />
        )}

        {activeTab === 'CHECKLIST' && <TestingChecklistView />}

        {activeTab === 'NOTES' && <PlatformNotesView />}
      </main>
    </div>
  );
}
