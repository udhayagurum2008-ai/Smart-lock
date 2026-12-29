import {
  Globe,
  Plus,
  Power,
  RefreshCw,
  RotateCw,
  ShieldAlert,
  Smartphone,
  Trash2,
} from 'lucide-react';
import {
  getAuthMethodLabel,
  hasRequiredPermissions,
  type BiometricHardwareState,
  type PersistedSafeLockData,
} from '../safelock/engine';

interface DeviceControlsPanelProps {
  data: PersistedSafeLockData;
  isFlagSecure: boolean;
  isLandscape: boolean;
  lockoutRemainingSeconds: number;
  screenOff: boolean;
  phoneSurface: 'SAFELOCK' | 'LAUNCHER' | 'TARGET_APP' | 'BROWSER';
  canInstallExtraApp: boolean;
  canUninstallExtraApp: boolean;
  lastEventMessage: string;
  onLoadReadyDemo: () => void;
  onResetFresh: () => void;
  onOpenLauncher: () => void;
  onOpenSafeLock: () => void;
  onOpenBrowserTest: () => void;
  onSetBiometricHardware: (state: BiometricHardwareState) => void;
  onSimulateScreenOffCycle: () => void;
  onSimulateReboot: () => void;
  onToggleOrientation: () => void;
  onRevokeUsageAccess: () => void;
  onInstallApp: () => void;
  onUninstallApp: () => void;
}

export function DeviceControlsPanel({
  data,
  isFlagSecure,
  isLandscape,
  lockoutRemainingSeconds,
  screenOff,
  phoneSurface,
  canInstallExtraApp,
  canUninstallExtraApp,
  lastEventMessage,
  onLoadReadyDemo,
  onResetFresh,
  onOpenLauncher,
  onOpenSafeLock,
  onOpenBrowserTest,
  onSetBiometricHardware,
  onSimulateScreenOffCycle,
  onSimulateReboot,
  onToggleOrientation,
  onRevokeUsageAccess,
  onInstallApp,
  onUninstallApp,
}: DeviceControlsPanelProps) {
  const permsOk = hasRequiredPermissions(data.permissions);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50 text-balance">
          Interactive SafeLock Vault Simulator
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1.5 leading-relaxed max-w-2xl">
          Test app locking, offline browser website blocking (like <code className="font-mono text-xs">instagram.com</code>), uninstall-only protection with Fingerprint + PIN fallback, and 2-question emergency recovery.
        </p>
      </div>

      {/* Quick Navigation & Presets */}
      <section className="border border-slate-200 dark:border-slate-800 rounded-2xl bg-white dark:bg-slate-900 p-5 space-y-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            Quick Navigation &amp; Presets
          </h2>
          <span className="text-[11px] font-mono text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 px-2.5 py-1 rounded-lg border border-emerald-200 dark:border-emerald-800/60">
            PIN: 1234 · Q1: St Marys · Q2: Arun
          </span>
        </div>

        <div className="space-y-2.5">
          <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
            <button
              type="button"
              onClick={onOpenSafeLock}
              className={`min-h-[38px] px-2.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer ${
                phoneSurface === 'SAFELOCK'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Smartphone size={13} />
              <span>SafeLock</span>
            </button>
            <button
              type="button"
              onClick={onOpenLauncher}
              className={`min-h-[38px] px-2.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer ${
                phoneSurface === 'LAUNCHER'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Smartphone size={13} />
              <span>Launcher</span>
            </button>
            <button
              type="button"
              onClick={onOpenBrowserTest}
              className={`min-h-[38px] px-2.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer ${
                phoneSurface === 'BROWSER'
                  ? 'bg-sky-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Globe size={13} />
              <span>Browser</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onLoadReadyDemo}
              className="min-h-[40px] px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer transition-colors"
            >
              Load Pre-Configured Phone (PIN 1234)
            </button>

            <button
              type="button"
              onClick={onResetFresh}
              className="min-h-[40px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold cursor-pointer"
            >
              Reset to Fresh Onboarding
            </button>
          </div>
        </div>
      </section>

      {/* Hardware & Android OS Edge Cases */}
      <section className="border border-slate-200 dark:border-slate-800 rounded-2xl bg-white dark:bg-slate-900 p-5 space-y-4 shadow-xs">
        <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
          Hardware &amp; Android OS Edge Cases
        </h2>

        <div className="space-y-2">
          <p className="text-xs font-medium text-slate-600 dark:text-slate-400">
            Biometric sensor availability
          </p>
          <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
            {(
              [
                { value: 'AVAILABLE', label: 'Enrolled' },
                { value: 'NONE_ENROLLED', label: 'None Enrolled' },
                { value: 'NO_HARDWARE', label: 'No Sensor' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => onSetBiometricHardware(opt.value)}
                className={`py-2 px-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                  data.biometricHardware === opt.value
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          <button
            type="button"
            onClick={onSimulateScreenOffCycle}
            className="min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <Power size={14} />
            <span>{screenOff ? 'Wake Screen' : 'Screen Off'}</span>
          </button>

          <button
            type="button"
            onClick={onSimulateReboot}
            className="min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <RefreshCw size={14} />
            <span>Reboot Phone</span>
          </button>

          <button
            type="button"
            onClick={onToggleOrientation}
            className="min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <RotateCw size={14} />
            <span>{isLandscape ? 'Portrait' : 'Rotate Screen'}</span>
          </button>

          <button
            type="button"
            onClick={onRevokeUsageAccess}
            disabled={!data.permissions.usageAccess}
            className="min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 text-xs font-medium text-slate-700 dark:text-slate-200 flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <ShieldAlert size={14} />
            <span>Revoke Usage</span>
          </button>

          <button
            type="button"
            onClick={onInstallApp}
            disabled={!canInstallExtraApp}
            className="min-h-[40px] px-3 rounded-xl border border-emerald-300 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/40 hover:bg-emerald-100 dark:hover:bg-emerald-950/70 disabled:opacity-40 text-xs font-semibold text-emerald-700 dark:text-emerald-300 flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <Plus size={14} />
            <span>Install (Free)</span>
          </button>

          <button
            type="button"
            onClick={onUninstallApp}
            disabled={!canUninstallExtraApp}
            className="min-h-[40px] px-3 rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/40 hover:bg-amber-100 dark:hover:bg-amber-950/70 disabled:opacity-40 text-xs font-semibold text-amber-700 dark:text-amber-300 flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <Trash2 size={14} />
            <span>Uninstall (Locked)</span>
          </button>
        </div>

        <p className="text-xs text-slate-600 dark:text-slate-400 pt-1">
          Latest event:{' '}
          <span className="text-slate-900 dark:text-slate-200 font-medium">
            {lastEventMessage}
          </span>
        </p>
      </section>

      {/* Real Security Storage & Service Summary */}
      <section className="border border-slate-200 dark:border-slate-800 rounded-2xl bg-white dark:bg-slate-900 p-5 space-y-3 shadow-xs">
        <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
          On-Device DataStore &amp; Security Verification
        </h2>

        <dl className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
          <div className="py-2 flex items-center justify-between gap-4">
            <dt className="text-slate-500 dark:text-slate-400">Active lock method</dt>
            <dd className="font-semibold text-emerald-700 dark:text-emerald-400">
              {getAuthMethodLabel(data.authMethod)}
              {data.fingerprintEnabled ? ' + Fingerprint' : ''}
              {data.faceUnlockEnabled ? ' + Face' : ''}
            </dd>
          </div>
          <div className="py-2 flex items-center justify-between gap-4">
            <dt className="text-slate-500 dark:text-slate-400">PBKDF2 secret hash</dt>
            <dd className="font-mono text-slate-900 dark:text-slate-100 truncate max-w-[230px]">
              {data.pinHash ? `${data.pinHash.slice(0, 22)}...` : 'Not set'}
            </dd>
          </div>
          <div className="py-2 flex items-center justify-between gap-4">
            <dt className="text-slate-500 dark:text-slate-400">Website / Uninstall Guard</dt>
            <dd className="font-semibold text-slate-900 dark:text-slate-100">
              {data.websiteBlockingEnabled ? 'Websites ON' : 'Websites OFF'} ·{' '}
              {data.uninstallProtectionEnabled ? 'Uninstall ON' : 'Uninstall OFF'}
            </dd>
          </div>
          <div className="py-2 flex items-center justify-between gap-4">
            <dt className="text-slate-500 dark:text-slate-400">Accessibility / Device Admin</dt>
            <dd className="font-semibold text-slate-900 dark:text-slate-100">
              {data.permissions.accessibility ? 'Active' : 'Off'} /{' '}
              {data.permissions.deviceAdmin ? 'Protected' : 'Off'}
            </dd>
          </div>
          <div className="py-2 flex items-center justify-between gap-4">
            <dt className="text-slate-500 dark:text-slate-400">Window FLAG_SECURE</dt>
            <dd className="font-semibold text-slate-900 dark:text-slate-100">
              {isFlagSecure ? 'Enabled (screenshots blocked)' : 'Inactive'}
            </dd>
          </div>
          <div className="py-2 flex items-center justify-between gap-4">
            <dt className="text-slate-500 dark:text-slate-400">AppLockService</dt>
            <dd className="font-semibold text-slate-900 dark:text-slate-100">
              {data.protectionEnabled && permsOk
                ? screenOff
                  ? 'Paused (screen off)'
                  : 'Running (specialUse FGS)'
                : 'Stopped'}
            </dd>
          </div>
          <div className="py-2 flex items-center justify-between gap-4">
            <dt className="text-slate-500 dark:text-slate-400">Failed attempts / Lockout</dt>
            <dd className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {lockoutRemainingSeconds > 0
                ? `Blocked (${lockoutRemainingSeconds}s · monotonic)`
                : `${data.failedAttempts} / 5`}
            </dd>
          </div>
        </dl>
      </section>
    </div>
  );
}
