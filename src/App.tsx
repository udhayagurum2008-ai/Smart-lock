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
  EXTRA_INSTALLABLE_APPS,
  STORAGE_KEY,
  applyFailedAttempt,
  clearSessionOnScreenOff,
  createConfiguredDemoState,
  createInitialPersistedState,
  deserializePersistedState,
  getLockoutRemainingSeconds,
  hasRequiredPermissions,
  isFlagSecureScreen,
  markAppUnlocked,
  serializePersistedState,
  shouldTriggerLockScreen,
  type AppFilter,
  type BiometricHardwareState,
  type LockSessionState,
  type PermissionState,
  type PersistedSafeLockData,
  type SafeLockDestination,
  type SimulatedApp,
} from './safelock/engine';
import { buildZipArchive } from './utils/zipBuilder';

type WorkspaceTab = 'DEMO' | 'SOURCE' | 'CHECKLIST' | 'NOTES';
type PhoneSurface = 'SAFELOCK' | 'LAUNCHER' | 'TARGET_APP';

export default function App() {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('DEMO');

  const [data, setData] = useState<PersistedSafeLockData>(() => {
    const saved = deserializePersistedState(localStorage.getItem(STORAGE_KEY));
    return saved ?? createInitialPersistedState();
  });

  const [destination, setDestination] = useState<SafeLockDestination>(() => {
    const saved = deserializePersistedState(localStorage.getItem(STORAGE_KEY));
    if (!saved || !saved.pinHash) return 'WELCOME';
    if (!saved.onboardingCompleted) return 'PERMISSIONS';
    return 'SELF_LOCK';
  });

  const [phoneSurface, setPhoneSurface] = useState<PhoneSurface>('SAFELOCK');
  const [lockTargetPackage, setLockTargetPackage] = useState<string | null>(null);
  const [activeTargetApp, setActiveTargetApp] = useState<SimulatedApp | null>(null);
  const [lockSession, setLockSession] = useState<LockSessionState>(() =>
    clearSessionOnScreenOff()
  );

  const [searchQuery, setSearchQuery] = useState('');
  const [filter, setFilter] = useState<AppFilter>('ALL');
  const [isLoadingApps, setIsLoadingApps] = useState(false);
  const [isLandscape, setIsLandscape] = useState(false);
  const [screenOff, setScreenOff] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [lastEventMessage, setLastEventMessage] = useState(
    'Ready — create a PIN or load the pre-configured demo.'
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
        setLastEventMessage('Loaded pre-configured SafeLock phone (PIN: 1234).');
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

  // 500ms ticker for persistent 30-second lockout countdown
  useEffect(() => {
    if (data.lockoutUntilMs <= 0) return;
    const id = window.setInterval(() => {
      const t = Date.now();
      setNowMs(t);
      if (t >= data.lockoutUntilMs) {
        setData((prev) =>
          prev.lockoutUntilMs > 0 && t >= prev.lockoutUntilMs
            ? { ...prev, lockoutUntilMs: 0, failedAttempts: 0 }
            : prev
        );
      }
    }, 500);
    return () => window.clearInterval(id);
  }, [data.lockoutUntilMs]);

  const lockoutRemainingSeconds = getLockoutRemainingSeconds(data.lockoutUntilMs, nowMs);

  const phoneDark = useMemo(() => {
    if (data.themeMode === 'DARK') return true;
    if (data.themeMode === 'LIGHT') return false;
    return typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-color-scheme: dark)').matches;
  }, [data.themeMode]);

  const isFlagSecure =
    phoneSurface === 'SAFELOCK' && isFlagSecureScreen(lockTargetPackage, destination);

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
    setLastEventMessage('Downloaded SafeLock-Android-Project.zip (28 files).');
  }, []);

  const handleCompletePinSetup = async (
    pin: string,
    question: string,
    answer: string,
    enableFingerprint: boolean
  ) => {
    const [pinSalted, answerSalted] = await Promise.all([
      hashSecretPbkdf2(pin),
      hashSecretPbkdf2(normalizeSecurityAnswer(answer)),
    ]);
    setData((prev) => ({
      ...prev,
      pinHash: pinSalted.hashBase64,
      pinSalt: pinSalted.saltBase64,
      pinLength: pin.length,
      securityQuestion: question,
      answerHash: answerSalted.hashBase64,
      answerSalt: answerSalted.saltBase64,
      fingerprintEnabled: enableFingerprint && prev.biometricHardware === 'AVAILABLE',
      failedAttempts: 0,
      lockoutUntilMs: 0,
    }));
    setDestination('PERMISSIONS');
    setLastEventMessage('PIN and security answer hashed with PBKDF2-SHA256.');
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
        ? 'Onboarding complete — AppLockService foreground protection started.'
        : 'Returned to SafeLock Home.'
    );
  };

  const handleVerifyPin = async (pin: string): Promise<boolean> => {
    const t = Date.now();
    setNowMs(t);
    if (data.lockoutUntilMs > t) return false;
    const matched = await verifySecretPbkdf2(pin, data.pinHash, data.pinSalt);
    if (matched) {
      setData((prev) => ({ ...prev, failedAttempts: 0, lockoutUntilMs: 0 }));
      return true;
    }
    const next = applyFailedAttempt(data.failedAttempts, t);
    setData((prev) => ({
      ...prev,
      failedAttempts: next.failedAttempts,
      lockoutUntilMs: next.lockoutUntilMs,
    }));
    if (next.triggeredLockout) {
      setLastEventMessage('5 failed PIN attempts — 30-second persistent lockout active.');
    }
    return false;
  };

  const handleVerifySecurityAnswer = async (answer: string): Promise<boolean> => {
    const t = Date.now();
    setNowMs(t);
    if (data.lockoutUntilMs > t) return false;
    const matched = await verifySecretPbkdf2(
      normalizeSecurityAnswer(answer),
      data.answerHash,
      data.answerSalt
    );
    if (matched) {
      setData((prev) => ({ ...prev, failedAttempts: 0, lockoutUntilMs: 0 }));
      return true;
    }
    const next = applyFailedAttempt(data.failedAttempts, t);
    setData((prev) => ({
      ...prev,
      failedAttempts: next.failedAttempts,
      lockoutUntilMs: next.lockoutUntilMs,
    }));
    return false;
  };

  const handleUpdatePin = async (newPin: string) => {
    const pinSalted = await hashSecretPbkdf2(newPin);
    setData((prev) => ({
      ...prev,
      pinHash: pinSalted.hashBase64,
      pinSalt: pinSalted.saltBase64,
      pinLength: newPin.length,
      failedAttempts: 0,
      lockoutUntilMs: 0,
    }));
    setLastEventMessage('PIN re-hashed with a fresh 16-byte PBKDF2 salt.');
  };

  const handleUpdateQuestion = async (question: string, answer: string) => {
    const answerSalted = await hashSecretPbkdf2(normalizeSecurityAnswer(answer));
    setData((prev) => ({
      ...prev,
      securityQuestion: question,
      answerHash: answerSalted.hashBase64,
      answerSalt: answerSalted.saltBase64,
    }));
    setLastEventMessage('Security question and salted hash updated.');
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
      setLockTargetPackage(app.packageName);
      setActiveTargetApp(app);
      setPhoneSurface('SAFELOCK');
      setLastEventMessage(
        `AppLockService detected ${app.label} — launched MainActivity in strict lock mode.`
      );
    } else {
      setLockTargetPackage(null);
      setActiveTargetApp(app);
      setPhoneSurface('TARGET_APP');
      setLastEventMessage(`Opened ${app.label} without lock prompt.`);
    }
  };

  const handleOpenSafeLockFromLauncher = () => {
    setLockTargetPackage(null);
    setActiveTargetApp(null);
    setPhoneSurface('SAFELOCK');
    if (data.pinHash && data.onboardingCompleted) {
      setDestination('SELF_LOCK');
      setLastEventMessage('Opening SafeLock itself requires PIN or fingerprint authentication.');
    } else if (!data.pinHash) {
      setDestination('WELCOME');
    } else {
      setDestination('PERMISSIONS');
    }
  };

  const handleReturnToAndroidLauncher = () => {
    const now = Date.now();
    // Moving to Android launcher updates foreground package for IMMEDIATELY relock policy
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
    setLockTargetPackage(null);
    setActiveTargetApp(null);
    setPhoneSurface('LAUNCHER');
    if (data.pinHash && data.onboardingCompleted) {
      setDestination('SELF_LOCK');
    }
    setLastEventMessage('Returned to Android Home launcher.');
  };

  const handlePhoneBackButton = () => {
    if (screenOff) return;
    if (phoneSurface === 'SAFELOCK' && (lockTargetPackage !== null || destination === 'SELF_LOCK')) {
      handleReturnToAndroidLauncher();
      return;
    }
    if (phoneSurface === 'SAFELOCK' && destination === 'SETTINGS') {
      setDestination('HOME');
      return;
    }
    if (phoneSurface === 'SAFELOCK' && destination === 'PERMISSIONS' && data.onboardingCompleted) {
      setDestination('HOME');
      return;
    }
    if (phoneSurface === 'TARGET_APP') {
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
        ? 'AppLockService started with persistent "Protection active" notification.'
        : 'Protection paused and AppLockService stopped.'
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
    setLockTargetPackage(null);
    setActiveTargetApp(null);
    setDestination('HOME');
    setPhoneSurface('SAFELOCK');
    setScreenOff(false);
    setLastEventMessage('Loaded pre-configured SafeLock phone (PIN: 1234, Answer: Buddy).');
  };

  const handleResetFresh = () => {
    const fresh = createInitialPersistedState();
    setData(fresh);
    setLockSession(clearSessionOnScreenOff());
    setLockTargetPackage(null);
    setActiveTargetApp(null);
    setDestination('WELCOME');
    setPhoneSurface('SAFELOCK');
    setScreenOff(false);
    setLastEventMessage('Cleared storage and reset to Welcome onboarding.');
  };

  const handleSimulateScreenOffCycle = () => {
    if (!screenOff) {
      setScreenOff(true);
      setLockSession(clearSessionOnScreenOff());
      setLastEventMessage(
        'ACTION_SCREEN_OFF received — 300 ms UsageStats polling stopped & unlocked apps relocked.'
      );
    } else {
      setScreenOff(false);
      setLastEventMessage(
        data.protectionEnabled
          ? 'ACTION_SCREEN_ON received — UsageStats polling resumed.'
          : 'Screen awake.'
      );
    }
  };

  const handleSimulateReboot = () => {
    setLockSession(clearSessionOnScreenOff());
    setLockTargetPackage(null);
    setActiveTargetApp(null);
    setScreenOff(false);
    setPhoneSurface('LAUNCHER');
    if (data.pinHash && data.onboardingCompleted) {
      setDestination('SELF_LOCK');
    }
    setLastEventMessage(
      data.protectionEnabled && hasRequiredPermissions(data.permissions)
        ? 'BOOT_COMPLETED handled — BootReceiver restarted AppLockService automatically.'
        : 'Device rebooted — protection remained off.'
    );
  };

  const handleRevokeUsageAccess = () => {
    setData((prev) => ({
      ...prev,
      permissions: { ...prev.permissions, usageAccess: false },
    }));
    setLastEventMessage(
      'Usage Access revoked in Android Settings — warning banner with Fix button now visible on Home.'
    );
  };

  const handleSetBiometricHardware = (state: BiometricHardwareState) => {
    setData((prev) => ({
      ...prev,
      biometricHardware: state,
      fingerprintEnabled: state === 'AVAILABLE' ? prev.fingerprintEnabled : false,
    }));
    setLastEventMessage(
      state === 'NO_HARDWARE'
        ? 'Simulated device without fingerprint sensor — all fingerprint UI hidden.'
        : state === 'NONE_ENROLLED'
        ? 'Simulated sensor with no enrolled fingerprint — Enroll settings button shown.'
        : 'Simulated enrolled strong biometric sensor.'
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
        `ACTION_PACKAGE_ADDED: ${nextInstallable.label} added and app list refreshed.`
      );
    }, 280);
  };

  const handleUninstallApp = () => {
    const removable = extraInstalled[extraInstalled.length - 1];
    if (!removable) return;
    setData((prev) => ({
      ...prev,
      installedApps: prev.installedApps.filter((a) => a.packageName !== removable.packageName),
      lockedPackages: prev.lockedPackages.filter((pkg) => pkg !== removable.packageName),
    }));
    setLastEventMessage(
      `ACTION_PACKAGE_REMOVED: ${removable.label} removed from app list and locked set.`
    );
  };

  const lockedTargetApp = lockTargetPackage
    ? data.installedApps.find((a) => a.packageName === lockTargetPackage) ?? null
    : null;

  const showPersistentProtectionNotif =
    data.protectionEnabled && hasRequiredPermissions(data.permissions);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Strict 3-Zone Top Navigation Bar */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('DEMO')}
            className="text-base sm:text-lg font-extrabold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
          >
            SafeLock
          </button>

          {/* Zone 2: 4 Single-line Navigation Links */}
          <nav
            aria-label="Primary sections"
            className="flex items-center gap-3 sm:gap-6"
          >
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
                      ? 'border-blue-700 text-blue-800 font-semibold'
                      : 'border-transparent text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <span className="sm:hidden">{tab.shortLabel}</span>
                  <span className="hidden sm:inline">{tab.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single Primary Action */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={handleDownloadZip}
              aria-label="Download Android ZIP"
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-4 py-1.5 sm:py-2 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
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
                className={`w-full transition-all duration-200 rounded-[36px] p-2.5 bg-slate-900 shadow-xl ring-1 ring-slate-900/10 ${
                  isLandscape ? 'max-w-[560px]' : 'max-w-[376px]'
                }`}
              >
                <div
                  className={`rounded-[28px] overflow-hidden flex flex-col relative transition-colors ${
                    isLandscape ? 'h-[430px]' : 'h-[690px]'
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
                        ? 'bg-slate-900 text-slate-100'
                        : phoneDark
                        ? 'bg-slate-950 text-slate-300'
                        : 'bg-white text-slate-700'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span className="tabular-nums font-semibold">9:41</span>
                      {showPersistentProtectionNotif && (
                        <span
                          className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400"
                          title="Persistent foreground notification: Protection active"
                        >
                          <Shield size={11} />
                          <span className="text-[10px]">Protection active</span>
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      {isFlagSecure && (
                        <span title="FLAG_SECURE enabled" className="text-slate-500 dark:text-slate-400">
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
                        <Lock size={28} className="text-slate-500" />
                        <p className="text-sm font-semibold text-white">Screen Off</p>
                        <p className="text-xs text-slate-400 max-w-[220px]">
                          AppLockService paused UsageStats polling and cleared temporary unlock sessions.
                        </p>
                        <button
                          type="button"
                          onClick={handleSimulateScreenOffCycle}
                          className="mt-2 px-4 py-2 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold cursor-pointer"
                        >
                          Wake Screen
                        </button>
                      </div>
                    ) : phoneSurface === 'LAUNCHER' ? (
                      <AndroidLauncherScreen
                        apps={data.installedApps}
                        lockedPackages={data.lockedPackages}
                        protectionEnabled={data.protectionEnabled}
                        onLaunchApp={handleLaunchAppFromLauncher}
                        onOpenSafeLock={handleOpenSafeLockFromLauncher}
                      />
                    ) : phoneSurface === 'TARGET_APP' && activeTargetApp ? (
                      <OpenedTargetAppScreen
                        dark={phoneDark}
                        app={activeTargetApp}
                        onReturnHome={handleReturnToAndroidLauncher}
                      />
                    ) : lockTargetPackage !== null ? (
                      /* STRICT LOCK MODE: Never exposes Home or Settings */
                      <PhoneLockScreen
                        dark={phoneDark}
                        targetApp={lockedTargetApp}
                        pinLength={data.pinLength}
                        fingerprintEnabled={data.fingerprintEnabled}
                        biometricHardware={data.biometricHardware}
                        securityQuestion={data.securityQuestion}
                        lockoutRemainingSeconds={lockoutRemainingSeconds}
                        failedAttempts={data.failedAttempts}
                        onVerifyPin={handleVerifyPin}
                        onVerifySecurityAnswer={handleVerifySecurityAnswer}
                        onResetPin={handleUpdatePin}
                        onUnlocked={() => {
                          const unlockedPkg = lockTargetPackage;
                          const unlockedApp =
                            data.installedApps.find((a) => a.packageName === unlockedPkg) ?? null;
                          setLockSession((prev) =>
                            markAppUnlocked(prev, unlockedPkg, Date.now())
                          );
                          setLockTargetPackage(null);
                          setActiveTargetApp(unlockedApp);
                          setPhoneSurface('TARGET_APP');
                          setLastEventMessage(
                            `Unlocked ${unlockedApp?.label ?? unlockedPkg} — returned directly to app.`
                          );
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
                            'Opened Android Fingerprint Enrollment and registered a fingerprint.'
                          );
                        }}
                        onComplete={handleCompletePinSetup}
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
                        targetApp={null}
                        pinLength={data.pinLength}
                        fingerprintEnabled={data.fingerprintEnabled}
                        biometricHardware={data.biometricHardware}
                        securityQuestion={data.securityQuestion}
                        lockoutRemainingSeconds={lockoutRemainingSeconds}
                        failedAttempts={data.failedAttempts}
                        onVerifyPin={handleVerifyPin}
                        onVerifySecurityAnswer={handleVerifySecurityAnswer}
                        onResetPin={handleUpdatePin}
                        onUnlocked={() => {
                          setDestination('HOME');
                          setLastEventMessage('Authenticated into SafeLock.');
                        }}
                        onBackToPhoneHome={handleReturnToAndroidLauncher}
                      />
                    ) : destination === 'SETTINGS' ? (
                      <PhoneSettingsScreen
                        dark={phoneDark}
                        fingerprintEnabled={data.fingerprintEnabled}
                        biometricHardware={data.biometricHardware}
                        relockTiming={data.relockTiming}
                        themeMode={data.themeMode}
                        securityQuestion={data.securityQuestion}
                        onVerifyPin={handleVerifyPin}
                        onUpdatePin={handleUpdatePin}
                        onUpdateQuestion={handleUpdateQuestion}
                        onSetFingerprintEnabled={(enabled) =>
                          setData((prev) => ({ ...prev, fingerprintEnabled: enabled }))
                        }
                        onOpenEnrollSettings={() => {
                          handleSetBiometricHardware('AVAILABLE');
                          setLastEventMessage(
                            'Enrolled fingerprint via Android Security Settings.'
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
