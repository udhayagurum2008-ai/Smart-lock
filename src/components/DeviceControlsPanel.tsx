import {
  Power,
  RefreshCw,
  RotateCw,
  ShieldAlert,
  Smartphone,
  Trash2,
  Plus,
} from 'lucide-react';
import {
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
  phoneSurface: 'SAFELOCK' | 'LAUNCHER' | 'TARGET_APP';
  canInstallExtraApp: boolean;
  canUninstallExtraApp: boolean;
  lastEventMessage: string;
  onLoadReadyDemo: () => void;
  onResetFresh: () => void;
  onOpenLauncher: () => void;
  onOpenSafeLock: () => void;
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
          Interactive SafeLock Android Simulator
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1.5 leading-relaxed max-w-2xl">
          Test the complete offline flow directly on the device frame—from PBKDF2 PIN creation and permissions to triggering lock mode from the Android launcher and verifying edge cases.
        </p>
      </div>

      {/* Quick Device Actions */}
      <section className="border border-slate-200 dark:border-slate-800 rounded-2xl bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            Quick Navigation & Presets
          </h2>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Demo PIN: 1234 · Recovery answer: Buddy
          </span>
        </div>

        <div className="space-y-2.5">
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
            <button
              type="button"
              onClick={onOpenSafeLock}
              className={`min-h-[38px] px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer ${
                phoneSurface === 'SAFELOCK'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Smartphone size={14} />
              <span>Open SafeLock App</span>
            </button>
            <button
              type="button"
              onClick={onOpenLauncher}
              className={`min-h-[38px] px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer ${
                phoneSurface === 'LAUNCHER'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Smartphone size={14} />
              <span>Open Android Launcher</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onLoadReadyDemo}
              className="min-h-[40px] px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-900 dark:text-slate-100 text-xs font-semibold cursor-pointer"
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

      {/* Hardware & System Edge-Case Simulator */}
      <section className="border border-slate-200 dark:border-slate-800 rounded-2xl bg-white dark:bg-slate-900 p-5 space-y-4">
        <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
          Hardware & Android OS Edge Cases
        </h2>

        {/* Fingerprint Hardware State */}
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

        {/* OS Event Buttons */}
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
            className="min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 text-xs font-medium text-slate-700 dark:text-slate-200 flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <Plus size={14} />
            <span>Install App</span>
          </button>

          <button
            type="button"
            onClick={onUninstallApp}
            disabled={!canUninstallExtraApp}
            className="min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 text-xs font-medium text-slate-700 dark:text-slate-200 flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <Trash2 size={14} />
            <span>Uninstall App</span>
          </button>
        </div>

        <p className="text-xs text-slate-600 dark:text-slate-400 pt-1">
          Latest event: <span className="text-slate-900 dark:text-slate-200 font-medium">{lastEventMessage}</span>
        </p>
      </section>

      {/* Real Security Storage & Service Summary */}
      <section className="border border-slate-200 dark:border-slate-800 rounded-2xl bg-white dark:bg-slate-900 p-5 space-y-3">
        <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
          On-Device DataStore & Security Verification
        </h2>

        <dl className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
          <div className="py-2 flex items-center justify-between gap-4">
            <dt className="text-slate-500 dark:text-slate-400">PBKDF2 PIN hash</dt>
            <dd className="font-mono text-slate-900 dark:text-slate-100 truncate max-w-[230px]">
              {data.pinHash ? `${data.pinHash.slice(0, 22)}...` : 'Not set'}
            </dd>
          </div>
          <div className="py-2 flex items-center justify-between gap-4">
            <dt className="text-slate-500 dark:text-slate-400">PIN salt (16 bytes)</dt>
            <dd className="font-mono text-slate-900 dark:text-slate-100 truncate max-w-[230px]">
              {data.pinSalt ? `${data.pinSalt.slice(0, 18)}...` : 'Not set'}
            </dd>
          </div>
          <div className="py-2 flex items-center justify-between gap-4">
            <dt className="text-slate-500 dark:text-slate-400">Window FLAG_SECURE</dt>
            <dd className="font-semibold text-slate-900 dark:text-slate-100">
              {isFlagSecure ? 'Enabled (screenshots blocked)' : 'Inactive'}
            </dd>
          </div>
          <div className="py-2 flex items-center justify-between gap-4">
            <dt className="text-slate-500 dark:text-slate-400">AppLockService (300 ms)</dt>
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
                ? `Blocked (${lockoutRemainingSeconds}s remaining)`
                : `${data.failedAttempts} / 5`}
            </dd>
          </div>
        </dl>
      </section>
    </div>
  );
}
