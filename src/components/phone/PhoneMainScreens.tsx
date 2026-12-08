import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  Fingerprint,
  Lock,
  Search,
  Settings,
  Shield,
  Unlock,
  X,
} from 'lucide-react';
import { AppIconBadge } from '../AppIconBadge';
import {
  hasRequiredPermissions,
  validatePinFormat,
  type AppFilter,
  type AppThemeMode,
  type BiometricHardwareState,
  type PermissionState,
  type RelockTiming,
  type SimulatedApp,
} from '../../safelock/engine';

interface PhoneHomeScreenProps {
  dark: boolean;
  apps: SimulatedApp[];
  isLoadingApps: boolean;
  lockedPackages: string[];
  protectionEnabled: boolean;
  permissions: PermissionState;
  searchQuery: string;
  filter: AppFilter;
  onSearchChange: (q: string) => void;
  onFilterChange: (f: AppFilter) => void;
  onToggleProtection: (enabled: boolean) => void;
  onToggleAppLocked: (pkg: string) => void;
  onOpenPermissions: () => void;
  onOpenSettings: () => void;
}

export function PhoneHomeScreen({
  dark,
  apps,
  isLoadingApps,
  lockedPackages,
  protectionEnabled,
  permissions,
  searchQuery,
  filter,
  onSearchChange,
  onFilterChange,
  onToggleProtection,
  onToggleAppLocked,
  onOpenPermissions,
  onOpenSettings,
}: PhoneHomeScreenProps) {
  const lockedSet = useMemo(() => new Set(lockedPackages), [lockedPackages]);
  const missingPerms = !hasRequiredPermissions(permissions);

  const filteredApps = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return apps.filter((app) => {
      if (filter === 'LOCKED' && !lockedSet.has(app.packageName)) return false;
      if (q && !app.label.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [apps, filter, lockedSet, searchQuery]);

  const cardBg = dark ? 'bg-slate-800/80 border-slate-700/80' : 'bg-slate-50 border-slate-200/90';
  const subText = dark ? 'text-slate-400' : 'text-slate-500';
  const inputStyle = dark
    ? 'bg-slate-800 border-slate-700 text-slate-50 placeholder:text-slate-400'
    : 'bg-white border-slate-200 text-slate-900 placeholder:text-slate-400';

  return (
    <div className="flex flex-col h-full">
      {/* Material 3 Top App Bar */}
      <div className="flex items-center justify-between px-4 py-3 shrink-0">
        <h2 className="text-lg font-bold tracking-tight">SafeLock</h2>
        <button
          type="button"
          onClick={onOpenSettings}
          aria-label="Open SafeLock Settings"
          className={`w-10 h-10 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
            dark ? 'hover:bg-slate-800 text-slate-200' : 'hover:bg-slate-100 text-slate-700'
          }`}
        >
          <Settings size={20} />
        </button>
      </div>

      <div className="px-4 pb-4 space-y-3 flex-1 flex flex-col min-h-0">
        {/* Protection Master Switch */}
        <div
          className={`rounded-2xl p-3.5 flex items-center justify-between gap-3 ${
            dark ? 'bg-blue-950/70 border border-blue-900/70' : 'bg-blue-50 border border-blue-100'
          }`}
        >
          <div className="min-w-0">
            <p className="text-sm font-bold text-blue-950 dark:text-blue-100">
              {protectionEnabled ? 'Protection active' : 'Protection paused'}
            </p>
            <p className="text-xs text-blue-800/80 dark:text-blue-200/80 tabular-nums mt-0.5">
              {lockedPackages.length} locked · {apps.length} launchable apps
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={protectionEnabled}
            aria-label="Toggle SafeLock Protection"
            onClick={() => onToggleProtection(!protectionEnabled)}
            className={`w-12 h-7 rounded-full p-1 transition-colors shrink-0 cursor-pointer ${
              protectionEnabled ? 'bg-blue-700' : dark ? 'bg-slate-700' : 'bg-slate-300'
            }`}
          >
            <span
              className={`block w-5 h-5 rounded-full bg-white shadow-xs transition-transform ${
                protectionEnabled ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        {/* Revoked / Missing Permission Banner */}
        {missingPerms && (
          <div
            role="alert"
            className="rounded-2xl p-3 bg-red-50 dark:bg-red-950/70 border border-red-200 dark:border-red-900 flex items-center gap-2.5"
          >
            <AlertTriangle size={18} className="text-red-600 dark:text-red-400 shrink-0" />
            <div className="flex-1 min-w-0">
              <p className="text-xs font-bold text-red-900 dark:text-red-100">
                Permission removed
              </p>
              <p className="text-[11px] text-red-800 dark:text-red-200 leading-snug">
                Restore system permissions to keep locking apps.
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenPermissions}
              className="px-3 min-h-[36px] rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold shrink-0 cursor-pointer"
            >
              Fix
            </button>
          </div>
        )}

        {/* Search Input */}
        <div className="relative">
          <Search
            size={16}
            className={`absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none ${subText}`}
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            aria-label="Search installed apps"
            placeholder="Search launchable apps"
            className={`w-full rounded-xl border pl-9 pr-8 py-2 text-sm ${inputStyle}`}
          />
          {searchQuery && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => onSearchChange('')}
              className={`absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded ${subText} cursor-pointer`}
            >
              <X size={14} />
            </button>
          )}
        </div>

        {/* All / Locked Segmented Filter */}
        <div
          className={`grid grid-cols-2 p-1 rounded-xl ${
            dark ? 'bg-slate-800' : 'bg-slate-100'
          }`}
          role="tablist"
          aria-label="Filter apps"
        >
          <button
            type="button"
            role="tab"
            aria-selected={filter === 'ALL'}
            onClick={() => onFilterChange('ALL')}
            className={`py-1.5 rounded-lg text-xs font-semibold tabular-nums transition-colors cursor-pointer ${
              filter === 'ALL'
                ? dark
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'bg-white text-slate-900 shadow-xs'
                : subText
            }`}
          >
            All ({apps.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={filter === 'LOCKED'}
            onClick={() => onFilterChange('LOCKED')}
            className={`py-1.5 rounded-lg text-xs font-semibold tabular-nums transition-colors cursor-pointer ${
              filter === 'LOCKED'
                ? dark
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'bg-white text-slate-900 shadow-xs'
                : subText
            }`}
          >
            Locked ({lockedPackages.length})
          </button>
        </div>

        {/* App List / Loading / Empty */}
        <div className="flex-1 overflow-y-auto space-y-2 pr-0.5 min-h-0">
          {isLoadingApps ? (
            <div className="space-y-2 py-1" aria-label="Loading installed apps">
              {[1, 2, 3, 4].map((row) => (
                <div
                  key={row}
                  className={`h-16 rounded-2xl border p-3 flex items-center gap-3 ${cardBg}`}
                >
                  <div className="w-10 h-10 rounded-xl bg-slate-200 dark:bg-slate-700" />
                  <div className="flex-1 space-y-1.5">
                    <div className="h-3 w-24 rounded bg-slate-200 dark:bg-slate-700" />
                    <div className="h-2.5 w-16 rounded bg-slate-200 dark:bg-slate-700" />
                  </div>
                </div>
              ))}
            </div>
          ) : filteredApps.length === 0 ? (
            <div className="flex flex-col items-center justify-center text-center py-10 px-4">
              <Lock size={28} className={subText} />
              <p className="text-sm font-semibold mt-2.5">
                {filter === 'LOCKED' && !searchQuery
                  ? 'No apps locked yet'
                  : 'No matching apps'}
              </p>
              <p className={`text-xs mt-1 max-w-[220px] ${subText}`}>
                {filter === 'LOCKED' && !searchQuery
                  ? 'Switch to All and toggle any app to protect it with your PIN.'
                  : 'Try a different app name or clear your search filter.'}
              </p>
            </div>
          ) : (
            filteredApps.map((app) => {
              const isLocked = lockedSet.has(app.packageName);
              return (
                <div
                  key={app.packageName}
                  className={`rounded-2xl border px-3 py-2.5 flex items-center gap-3 ${cardBg}`}
                >
                  <AppIconBadge app={app} size="sm" />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold truncate">{app.label}</p>
                    <p
                      className={`text-[11px] ${
                        isLocked
                          ? 'text-blue-700 dark:text-blue-400 font-medium'
                          : subText
                      }`}
                    >
                      {isLocked ? 'Locked' : app.category}
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={isLocked}
                    aria-label={`Lock ${app.label}`}
                    onClick={() => onToggleAppLocked(app.packageName)}
                    className={`w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 cursor-pointer ${
                      isLocked
                        ? 'bg-blue-700'
                        : dark
                        ? 'bg-slate-700'
                        : 'bg-slate-300'
                    }`}
                  >
                    <span
                      className={`block w-5 h-5 rounded-full bg-white shadow-xs transition-transform ${
                        isLocked ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}

interface PhoneSettingsScreenProps {
  dark: boolean;
  fingerprintEnabled: boolean;
  biometricHardware: BiometricHardwareState;
  relockTiming: RelockTiming;
  themeMode: AppThemeMode;
  securityQuestion: string;
  onVerifyPin: (pin: string) => Promise<boolean>;
  onUpdatePin: (newPin: string) => Promise<void>;
  onUpdateQuestion: (q: string, a: string) => Promise<void>;
  onSetFingerprintEnabled: (enabled: boolean) => void;
  onOpenEnrollSettings: () => void;
  onSetRelockTiming: (timing: RelockTiming) => void;
  onSetThemeMode: (mode: AppThemeMode) => void;
  onBack: () => void;
}

export function PhoneSettingsScreen({
  dark,
  fingerprintEnabled,
  biometricHardware,
  relockTiming,
  themeMode,
  securityQuestion,
  onVerifyPin,
  onUpdatePin,
  onUpdateQuestion,
  onSetFingerprintEnabled,
  onOpenEnrollSettings,
  onSetRelockTiming,
  onSetThemeMode,
  onBack,
}: PhoneSettingsScreenProps) {
  const [modal, setModal] = useState<'NONE' | 'FINGERPRINT_PIN' | 'CHANGE_PIN' | 'CHANGE_QA'>('NONE');
  const [desiredFp, setDesiredFp] = useState(false);
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [questionInput, setQuestionInput] = useState(securityQuestion);
  const [answerInput, setAnswerInput] = useState('');
  const [modalError, setModalError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const cardBg = dark ? 'bg-slate-800/80 border-slate-700/80' : 'bg-slate-50 border-slate-200/90';
  const subText = dark ? 'text-slate-400' : 'text-slate-500';
  const sheetBg = dark ? 'bg-slate-900 border-slate-700 text-slate-50' : 'bg-white border-slate-200 text-slate-900';
  const inputStyle = dark
    ? 'bg-slate-800 border-slate-700 text-slate-50'
    : 'bg-white border-slate-300 text-slate-900';

  const resetModal = () => {
    setModal('NONE');
    setCurrentPin('');
    setNewPin('');
    setConfirmPin('');
    setAnswerInput('');
    setModalError(null);
  };

  const showToast = (msg: string) => {
    setSavedNotice(msg);
    setTimeout(() => setSavedNotice(null), 2600);
  };

  const handleConfirmFingerprintPin = async () => {
    const ok = await onVerifyPin(currentPin);
    if (!ok) {
      setModalError('Incorrect current PIN.');
      return;
    }
    onSetFingerprintEnabled(desiredFp);
    resetModal();
    showToast(desiredFp ? 'Fingerprint enabled' : 'Fingerprint disabled');
  };

  const handleChangePin = async () => {
    const ok = await onVerifyPin(currentPin);
    if (!ok) {
      setModalError('Current PIN is incorrect.');
      return;
    }
    const fmt = validatePinFormat(newPin);
    if (fmt) {
      setModalError(fmt);
      return;
    }
    if (newPin !== confirmPin) {
      setModalError('New PINs do not match.');
      return;
    }
    await onUpdatePin(newPin);
    resetModal();
    showToast('PIN updated with new PBKDF2 salt');
  };

  const handleChangeQuestion = async () => {
    const ok = await onVerifyPin(currentPin);
    if (!ok) {
      setModalError('Current PIN is incorrect.');
      return;
    }
    if (questionInput.trim().length < 5) {
      setModalError('Enter a valid security question.');
      return;
    }
    if (answerInput.trim().length < 2) {
      setModalError('Enter an answer of at least 2 characters.');
      return;
    }
    await onUpdateQuestion(questionInput.trim(), answerInput.trim());
    resetModal();
    showToast('Security question updated');
  };

  return (
    <div className="relative flex flex-col h-full">
      <div className="flex items-center gap-2 px-3 py-3 shrink-0">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back to SafeLock Home"
          className={`w-10 h-10 rounded-full flex items-center justify-center cursor-pointer ${
            dark ? 'hover:bg-slate-800' : 'hover:bg-slate-100'
          }`}
        >
          <ArrowLeft size={20} />
        </button>
        <h2 className="text-lg font-bold tracking-tight">Settings</h2>
      </div>

      {savedNotice && (
        <div className="mx-4 mb-2 px-3 py-2 rounded-xl bg-blue-700 text-white text-xs font-medium flex items-center gap-2">
          <Check size={14} />
          <span>{savedNotice}</span>
        </div>
      )}

      <div className="flex-1 overflow-y-auto px-4 pb-5 space-y-3">
        {/* Security Section */}
        <div className={`rounded-2xl border p-3.5 space-y-3 ${cardBg}`}>
          <p className="text-xs font-bold tracking-tight">Security</p>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                resetModal();
                setModal('CHANGE_PIN');
              }}
              className={`min-h-[42px] rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                dark
                  ? 'border-slate-700 hover:bg-slate-700/60'
                  : 'border-slate-200 bg-white hover:bg-slate-100'
              }`}
            >
              Change PIN
            </button>
            <button
              type="button"
              onClick={() => {
                resetModal();
                setQuestionInput(securityQuestion);
                setModal('CHANGE_QA');
              }}
              className={`min-h-[42px] rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                dark
                  ? 'border-slate-700 hover:bg-slate-700/60'
                  : 'border-slate-200 bg-white hover:bg-slate-100'
              }`}
            >
              Security Question
            </button>
          </div>

          {biometricHardware !== 'NO_HARDWARE' && (
            <div className="pt-2 border-t border-slate-200/80 dark:border-slate-700/80 flex items-center justify-between gap-2">
              <div className="flex items-start gap-2.5 min-w-0">
                <Fingerprint size={18} className="text-blue-700 dark:text-blue-400 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <p className="text-xs font-semibold">
                    {biometricHardware === 'AVAILABLE'
                      ? 'Fingerprint unlock'
                      : 'No fingerprint enrolled'}
                  </p>
                  <p className={`text-[11px] ${subText}`}>
                    {biometricHardware === 'AVAILABLE'
                      ? 'PIN required to turn on or off'
                      : 'Register one in Android settings'}
                  </p>
                </div>
              </div>

              {biometricHardware === 'AVAILABLE' ? (
                <button
                  type="button"
                  role="switch"
                  aria-checked={fingerprintEnabled}
                  aria-label="Toggle fingerprint unlock"
                  onClick={() => {
                    resetModal();
                    setDesiredFp(!fingerprintEnabled);
                    setModal('FINGERPRINT_PIN');
                  }}
                  className={`w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 cursor-pointer ${
                    fingerprintEnabled
                      ? 'bg-blue-700'
                      : dark
                      ? 'bg-slate-700'
                      : 'bg-slate-300'
                  }`}
                >
                  <span
                    className={`block w-5 h-5 rounded-full bg-white transition-transform ${
                      fingerprintEnabled ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onOpenEnrollSettings}
                  className="px-3 min-h-[36px] rounded-xl bg-blue-100 dark:bg-blue-950 text-blue-800 dark:text-blue-200 text-xs font-semibold shrink-0 cursor-pointer"
                >
                  Enroll
                </button>
              )}
            </div>
          )}
        </div>

        {/* Relock Timing */}
        <div className={`rounded-2xl border p-3.5 space-y-2 ${cardBg}`}>
          <p className="text-xs font-bold tracking-tight">Relock timing</p>
          {(
            [
              { value: 'IMMEDIATELY', label: 'Immediately' },
              { value: 'AFTER_1_MINUTE', label: 'After 1 minute' },
              { value: 'AFTER_SCREEN_OFF', label: 'After screen off' },
            ] as const
          ).map((opt) => (
            <label
              key={opt.value}
              className="flex items-center gap-2.5 py-1.5 cursor-pointer text-xs font-medium"
            >
              <input
                type="radio"
                name="relock-timing"
                checked={relockTiming === opt.value}
                onChange={() => onSetRelockTiming(opt.value)}
                className="accent-blue-700 w-4 h-4"
              />
              <span>{opt.label}</span>
            </label>
          ))}
        </div>

        {/* Theme */}
        <div className={`rounded-2xl border p-3.5 space-y-2 ${cardBg}`}>
          <p className="text-xs font-bold tracking-tight">Theme</p>
          <div className="grid grid-cols-3 gap-1.5">
            {(['SYSTEM', 'LIGHT', 'DARK'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => onSetThemeMode(mode)}
                className={`min-h-[38px] rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                  themeMode === mode
                    ? 'bg-blue-700 text-white'
                    : dark
                    ? 'bg-slate-900 text-slate-300 hover:bg-slate-700'
                    : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
                }`}
              >
                {mode === 'SYSTEM' ? 'System' : mode === 'LIGHT' ? 'Light' : 'Dark'}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Settings Modals */}
      {modal !== 'NONE' && (
        <div
          className="absolute inset-0 bg-slate-950/60 backdrop-blur-[2px] flex items-center justify-center p-4 z-30"
          role="dialog"
          aria-modal="true"
        >
          <div className={`w-full rounded-2xl border p-4 space-y-3 shadow-xl ${sheetBg}`}>
            <h3 className="text-sm font-bold">
              {modal === 'FINGERPRINT_PIN'
                ? desiredFp
                  ? 'Confirm PIN to Enable Fingerprint'
                  : 'Confirm PIN to Disable Fingerprint'
                : modal === 'CHANGE_PIN'
                ? 'Change PIN'
                : 'Change Security Question'}
            </h3>

            <input
              type="password"
              inputMode="numeric"
              aria-label="Current PIN"
              maxLength={6}
              value={currentPin}
              onChange={(e) => {
                setCurrentPin(e.target.value.replace(/\D/g, ''));
                setModalError(null);
              }}
              placeholder="Enter current PIN"
              className={`w-full rounded-xl border px-3 py-2 text-sm ${inputStyle}`}
            />

            {modal === 'CHANGE_PIN' && (
              <>
                <input
                  type="password"
                  inputMode="numeric"
                  aria-label="New PIN"
                  maxLength={6}
                  value={newPin}
                  onChange={(e) => {
                    setNewPin(e.target.value.replace(/\D/g, ''));
                    setModalError(null);
                  }}
                  placeholder="New PIN (4–6 digits)"
                  className={`w-full rounded-xl border px-3 py-2 text-sm ${inputStyle}`}
                />
                <input
                  type="password"
                  inputMode="numeric"
                  aria-label="Confirm new PIN"
                  maxLength={6}
                  value={confirmPin}
                  onChange={(e) => {
                    setConfirmPin(e.target.value.replace(/\D/g, ''));
                    setModalError(null);
                  }}
                  placeholder="Confirm new PIN"
                  className={`w-full rounded-xl border px-3 py-2 text-sm ${inputStyle}`}
                />
              </>
            )}

            {modal === 'CHANGE_QA' && (
              <>
                <input
                  type="text"
                  aria-label="New security question"
                  value={questionInput}
                  onChange={(e) => {
                    setQuestionInput(e.target.value);
                    setModalError(null);
                  }}
                  placeholder="Security question"
                  className={`w-full rounded-xl border px-3 py-2 text-sm ${inputStyle}`}
                />
                <input
                  type="text"
                  aria-label="New security answer"
                  value={answerInput}
                  onChange={(e) => {
                    setAnswerInput(e.target.value);
                    setModalError(null);
                  }}
                  placeholder="New answer"
                  className={`w-full rounded-xl border px-3 py-2 text-sm ${inputStyle}`}
                />
              </>
            )}

            {modalError && (
              <p className="text-xs text-red-600 dark:text-red-400">{modalError}</p>
            )}

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={resetModal}
                className="px-3 py-2 rounded-xl text-xs font-medium text-slate-600 dark:text-slate-300 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={
                  modal === 'FINGERPRINT_PIN'
                    ? handleConfirmFingerprintPin
                    : modal === 'CHANGE_PIN'
                    ? handleChangePin
                    : handleChangeQuestion
                }
                className="px-4 py-2 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold cursor-pointer"
              >
                Confirm
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

interface AndroidLauncherProps {
  apps: SimulatedApp[];
  lockedPackages: string[];
  protectionEnabled: boolean;
  onLaunchApp: (app: SimulatedApp) => void;
  onOpenSafeLock: () => void;
}

export function AndroidLauncherScreen({
  apps,
  lockedPackages,
  protectionEnabled,
  onLaunchApp,
  onOpenSafeLock,
}: AndroidLauncherProps) {
  const lockedSet = new Set(lockedPackages);

  return (
    <div className="flex flex-col h-full bg-gradient-to-b from-slate-900 via-slate-800 to-blue-950 text-white px-4 py-5 overflow-y-auto">
      <div className="text-center pb-5 pt-2">
        <p className="text-3xl font-bold tracking-tight tabular-nums">09:41</p>
        <p className="text-xs text-slate-300 mt-0.5">
          Android Home · Tap any app to test locking
        </p>
      </div>

      <div className="grid grid-cols-4 gap-y-5 gap-x-2">
        <button
          type="button"
          onClick={onOpenSafeLock}
          aria-label="Open SafeLock app"
          className="flex flex-col items-center gap-1.5 group cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-400 rounded-xl p-1"
        >
          <div className="w-12 h-12 rounded-2xl bg-blue-700 text-white flex items-center justify-center shadow-md group-hover:scale-105 transition-transform">
            <Shield size={24} />
          </div>
          <span className="text-[11px] font-medium text-slate-100 truncate w-full text-center">
            SafeLock
          </span>
        </button>

        {apps.map((app) => {
          const isProtected = protectionEnabled && lockedSet.has(app.packageName);
          return (
            <button
              key={app.packageName}
              type="button"
              onClick={() => onLaunchApp(app)}
              aria-label={`Launch ${app.label}${isProtected ? ' (locked)' : ''}`}
              className="flex flex-col items-center gap-1.5 group cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-400 rounded-xl p-1 relative"
            >
              <div className="relative group-hover:scale-105 transition-transform">
                <AppIconBadge app={app} size="md" />
                {isProtected && (
                  <span
                    className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-slate-950 text-blue-300 flex items-center justify-center border border-slate-700"
                    title="Locked by SafeLock"
                  >
                    <Lock size={9} />
                  </span>
                )}
              </div>
              <span className="text-[11px] font-medium text-slate-100 truncate w-full text-center">
                {app.label}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

interface OpenedTargetAppProps {
  dark: boolean;
  app: SimulatedApp;
  onReturnHome: () => void;
}

export function OpenedTargetAppScreen({ dark, app, onReturnHome }: OpenedTargetAppProps) {
  return (
    <div className="flex flex-col justify-between h-full px-5 py-6 text-center">
      <div className="pt-10 flex flex-col items-center space-y-3">
        <AppIconBadge app={app} size="lg" />
        <h2 className="text-xl font-bold tracking-tight">{app.label}</h2>
        <div className="flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
          <Unlock size={14} />
          <span>Unlocked and returned to target app</span>
        </div>
        <p className={`text-xs max-w-[240px] leading-relaxed ${dark ? 'text-slate-400' : 'text-slate-500'}`}>
          SafeLock verified your credentials and closed the lock screen cleanly. Leaving this app applies your selected relock timing.
        </p>
      </div>

      <button
        type="button"
        onClick={onReturnHome}
        className="w-full min-h-[46px] rounded-2xl bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold cursor-pointer"
      >
        Return to Android Home
      </button>
    </div>
  );
}
