import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  Fingerprint,
  Globe,
  KeyRound,
  Lock,
  Plus,
  ScanFace,
  Search,
  Settings,
  Shield,
  Trash2,
  Unlock,
  X,
} from 'lucide-react';
import { AppIconBadge } from '../AppIconBadge';
import {
  APP_DOMAIN_MAP,
  RELOCK_TIMING_OPTIONS,
  SECURITY_QUESTIONS,
  getAuthMethodLabel,
  hasRequiredPermissions,
  normalizeDomain,
  serializePattern,
  validateCredentialByMethod,
  validatePasswordFormat,
  validatePinFormat,
  type AppFilter,
  type AppThemeMode,
  type AuthMethod,
  type BiometricHardwareState,
  type PermissionState,
  type RelockTiming,
  type SimulatedApp,
} from '../../safelock/engine';
import { PatternPad } from './PatternPad';

interface PhoneHomeScreenProps {
  dark: boolean;
  apps: SimulatedApp[];
  isLoadingApps: boolean;
  lockedPackages: string[];
  protectionEnabled: boolean;
  websiteBlockingEnabled: boolean;
  uninstallProtectionEnabled: boolean;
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
  websiteBlockingEnabled,
  uninstallProtectionEnabled,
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

  const cardBg = dark
    ? 'bg-slate-900/75 border-slate-700/70'
    : 'bg-white border-slate-200/90 shadow-xs';
  const subText = dark ? 'text-slate-400' : 'text-slate-500';
  const inputStyle = dark
    ? 'bg-slate-900/80 border-slate-700 text-slate-50 placeholder:text-slate-400'
    : 'bg-white border-slate-200 text-slate-900 placeholder:text-slate-400';

  return (
    <div className="flex flex-col h-full vault-grid-bg">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-emerald-500 to-teal-600 text-white flex items-center justify-center shadow-sm">
            <Shield size={15} />
          </div>
          <h2 className="text-base font-extrabold tracking-tight">SafeLock</h2>
        </div>
        <button
          type="button"
          onClick={onOpenSettings}
          aria-label="Open SafeLock Settings"
          className={`w-9 h-9 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
            dark ? 'hover:bg-slate-800 text-slate-200' : 'hover:bg-slate-100 text-slate-700'
          }`}
        >
          <Settings size={18} />
        </button>
      </div>

      <div className="px-4 pb-4 space-y-2.5 flex-1 flex flex-col min-h-0">
        {/* Protection Master Card */}
        <div
          className={`rounded-2xl p-3.5 border space-y-2.5 ${
            protectionEnabled
              ? dark
                ? 'bg-gradient-to-br from-emerald-950/90 to-slate-900 border-emerald-700/50'
                : 'bg-gradient-to-br from-emerald-50 to-teal-50 border-emerald-200'
              : dark
              ? 'bg-slate-900/80 border-slate-700'
              : 'bg-slate-100 border-slate-200'
          }`}
        >
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm font-bold">
                {protectionEnabled ? 'Vault Protection Active' : 'Protection Paused'}
              </p>
              <p className={`text-[11px] tabular-nums mt-0.5 ${subText}`}>
                {lockedPackages.length} locked · {apps.length} apps
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={protectionEnabled}
              aria-label="Toggle SafeLock Protection"
              onClick={() => onToggleProtection(!protectionEnabled)}
              className={`w-12 h-7 rounded-full p-1 transition-colors shrink-0 cursor-pointer ${
                protectionEnabled
                  ? 'bg-emerald-500'
                  : dark
                  ? 'bg-slate-700'
                  : 'bg-slate-300'
              }`}
            >
              <span
                className={`block w-5 h-5 rounded-full bg-white shadow-xs transition-transform ${
                  protectionEnabled ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          <div className="flex flex-wrap gap-1.5">
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                websiteBlockingEnabled
                  ? 'bg-sky-500/15 text-sky-400 border border-sky-500/30'
                  : dark
                  ? 'bg-slate-800 text-slate-400'
                  : 'bg-white text-slate-500 border border-slate-200'
              }`}
            >
              <Globe size={10} />
              Websites {websiteBlockingEnabled ? 'ON' : 'OFF'}
            </span>
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                uninstallProtectionEnabled
                  ? 'bg-amber-500/15 text-amber-400 border border-amber-500/30'
                  : dark
                  ? 'bg-slate-800 text-slate-400'
                  : 'bg-white text-slate-500 border border-slate-200'
              }`}
            >
              <Trash2 size={10} />
              Uninstall {uninstallProtectionEnabled ? 'Locked' : 'Off'}
            </span>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
              <Check size={10} />
              Installs Free
            </span>
          </div>
        </div>

        {/* Missing Permission Banner */}
        {missingPerms && (
          <div
            role="alert"
            className="rounded-2xl p-3 bg-rose-500/10 border border-rose-500/30 flex items-center gap-2.5"
          >
            <AlertTriangle size={18} className="text-rose-500 shrink-0" />
            <div className="flex-1 min-w-0">
              <p className="text-xs font-bold text-rose-500">Permission removed</p>
              <p className={`text-[11px] leading-snug ${subText}`}>
                Restore permissions to keep apps locked.
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenPermissions}
              className="px-3 min-h-[34px] rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold shrink-0 cursor-pointer"
            >
              Fix
            </button>
          </div>
        )}

        {/* Search Input */}
        <div className="relative">
          <Search
            size={15}
            className={`absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none ${subText}`}
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            aria-label="Search installed apps"
            placeholder="Search apps to lock"
            className={`w-full rounded-xl border pl-9 pr-8 py-2 text-xs ${inputStyle}`}
          />
          {searchQuery && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => onSearchChange('')}
              className={`absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded ${subText} cursor-pointer`}
            >
              <X size={13} />
            </button>
          )}
        </div>

        {/* All / Locked Tabs */}
        <div
          className={`grid grid-cols-2 p-1 rounded-xl ${dark ? 'bg-slate-900' : 'bg-slate-100'}`}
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
                ? 'bg-emerald-600 text-white shadow-xs'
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
                ? 'bg-emerald-600 text-white shadow-xs'
                : subText
            }`}
          >
            Locked ({lockedPackages.length})
          </button>
        </div>

        {/* App List */}
        <div className="flex-1 overflow-y-auto space-y-2 pr-0.5 min-h-0">
          {isLoadingApps ? (
            <div className="space-y-2 py-1" aria-label="Loading installed apps">
              {[1, 2, 3, 4].map((row) => (
                <div
                  key={row}
                  className={`h-14 rounded-2xl border p-3 flex items-center gap-3 ${cardBg}`}
                >
                  <div className="w-9 h-9 rounded-xl bg-slate-200 dark:bg-slate-700" />
                  <div className="flex-1 space-y-1.5">
                    <div className="h-3 w-24 rounded bg-slate-200 dark:bg-slate-700" />
                    <div className="h-2.5 w-16 rounded bg-slate-200 dark:bg-slate-700" />
                  </div>
                </div>
              ))}
            </div>
          ) : filteredApps.length === 0 ? (
            <div className="flex flex-col items-center justify-center text-center py-10 px-4">
              <Lock size={26} className={subText} />
              <p className="text-sm font-semibold mt-2">
                {filter === 'LOCKED' && !searchQuery
                  ? 'No apps locked yet'
                  : 'No matching apps'}
              </p>
              <p className={`text-xs mt-1 max-w-[220px] ${subText}`}>
                Switch to All and toggle apps like Instagram to protect both app and site.
              </p>
            </div>
          ) : (
            filteredApps.map((app) => {
              const isLocked = lockedSet.has(app.packageName);
              const domainHint = APP_DOMAIN_MAP[app.packageName]?.domains[0];
              return (
                <div
                  key={app.packageName}
                  className={`rounded-2xl border px-3 py-2 flex items-center gap-3 transition-colors ${cardBg} ${
                    isLocked ? 'border-emerald-500/40' : ''
                  }`}
                >
                  <AppIconBadge app={app} size="sm" />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-bold truncate">{app.label}</p>
                    <p
                      className={`text-[10px] truncate ${
                        isLocked ? 'text-emerald-500 font-medium' : subText
                      }`}
                    >
                      {isLocked
                        ? domainHint && websiteBlockingEnabled
                          ? `Locked · blocks ${domainHint}`
                          : 'Locked'
                        : domainHint
                        ? `${app.category} · ${domainHint}`
                        : app.category}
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
                        ? 'bg-emerald-500'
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
  authMethod: AuthMethod;
  fingerprintEnabled: boolean;
  faceUnlockEnabled: boolean;
  allowWeakFaceBiometric: boolean;
  biometricHardware: BiometricHardwareState;
  websiteBlockingEnabled: boolean;
  blockSearchKeywords: boolean;
  customBlockedDomains: string[];
  uninstallProtectionEnabled: boolean;
  relockTiming: RelockTiming;
  themeMode: AppThemeMode;
  securityQuestion: string;
  secondaryQuestion: string;
  onVerifySecret: (secret: string) => Promise<boolean>;
  onUpdateCredential: (method: AuthMethod, secret: string) => Promise<void>;
  onUpdateQuestions: (q1: string, a1: string, q2: string, a2: string) => Promise<void>;
  onSetFingerprintEnabled: (enabled: boolean) => void;
  onSetFaceUnlockEnabled: (enabled: boolean) => void;
  onSetAllowWeakFaceBiometric: (enabled: boolean) => void;
  onSetWebsiteBlockingEnabled: (enabled: boolean) => void;
  onSetBlockSearchKeywords: (enabled: boolean) => void;
  onAddCustomDomain: (domain: string) => void;
  onRemoveCustomDomain: (domain: string) => void;
  onSetUninstallProtectionEnabled: (enabled: boolean) => void;
  onOpenEnrollSettings: () => void;
  onSetRelockTiming: (timing: RelockTiming) => void;
  onSetThemeMode: (mode: AppThemeMode) => void;
  onBack: () => void;
}

export function PhoneSettingsScreen({
  dark,
  authMethod,
  fingerprintEnabled,
  faceUnlockEnabled,
  allowWeakFaceBiometric,
  biometricHardware,
  websiteBlockingEnabled,
  blockSearchKeywords,
  customBlockedDomains,
  uninstallProtectionEnabled,
  relockTiming,
  themeMode,
  securityQuestion,
  secondaryQuestion,
  onVerifySecret,
  onUpdateCredential,
  onUpdateQuestions,
  onSetFingerprintEnabled,
  onSetFaceUnlockEnabled,
  onSetAllowWeakFaceBiometric,
  onSetWebsiteBlockingEnabled,
  onSetBlockSearchKeywords,
  onAddCustomDomain,
  onRemoveCustomDomain,
  onSetUninstallProtectionEnabled,
  onOpenEnrollSettings,
  onSetRelockTiming,
  onSetThemeMode,
  onBack,
}: PhoneSettingsScreenProps) {
  const [modal, setModal] = useState<
    'NONE' | 'FINGERPRINT_AUTH' | 'FACE_AUTH' | 'CHANGE_CREDENTIAL' | 'CHANGE_QA'
  >('NONE');
  const [desiredBio, setDesiredBio] = useState(false);
  const [currentSecret, setCurrentSecret] = useState('');
  const [currentPatternVerified, setCurrentPatternVerified] = useState(false);
  const [newMethod, setNewMethod] = useState<AuthMethod>(authMethod);
  const [newSecret, setNewSecret] = useState('');
  const [confirmSecret, setConfirmSecret] = useState('');
  const [patternStep, setPatternStep] = useState<'ENTER' | 'CONFIRM'>('ENTER');
  const [firstPattern, setFirstPattern] = useState('');

  const [q1Input, setQ1Input] = useState(securityQuestion);
  const [a1Input, setA1Input] = useState('');
  const [q2Input, setQ2Input] = useState(secondaryQuestion || SECURITY_QUESTIONS[1]);
  const [a2Input, setA2Input] = useState('');
  const [customDomainInput, setCustomDomainInput] = useState('');
  const [modalError, setModalError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const methodLabel = getAuthMethodLabel(authMethod);
  const cardBg = dark
    ? 'bg-slate-900/80 border-slate-700/70'
    : 'bg-white border-slate-200/90 shadow-xs';
  const subText = dark ? 'text-slate-400' : 'text-slate-500';
  const sheetBg = dark
    ? 'bg-slate-900 border-slate-700 text-slate-50'
    : 'bg-white border-slate-200 text-slate-900';
  const inputStyle = dark
    ? 'bg-slate-800 border-slate-700 text-slate-50 placeholder:text-slate-400'
    : 'bg-white border-slate-300 text-slate-900 placeholder:text-slate-400';

  const resetModal = () => {
    setModal('NONE');
    setCurrentSecret('');
    setCurrentPatternVerified(false);
    setNewMethod(authMethod);
    setNewSecret('');
    setConfirmSecret('');
    setPatternStep('ENTER');
    setFirstPattern('');
    setA1Input('');
    setA2Input('');
    setModalError(null);
  };

  const showToast = (msg: string) => {
    setSavedNotice(msg);
    setTimeout(() => setSavedNotice(null), 2600);
  };

  const verifyCurrent = async (): Promise<boolean> => {
    if (authMethod === 'PATTERN' && currentPatternVerified) return true;
    const ok = await onVerifySecret(currentSecret);
    if (!ok) {
      setModalError(`Incorrect current ${methodLabel}.`);
      return false;
    }
    return true;
  };

  const handleConfirmBioToggle = async (kind: 'FINGERPRINT' | 'FACE') => {
    if (!(await verifyCurrent())) return;
    if (kind === 'FINGERPRINT') {
      onSetFingerprintEnabled(desiredBio);
      showToast(desiredBio ? 'Fingerprint enabled' : 'Fingerprint disabled');
    } else {
      onSetFaceUnlockEnabled(desiredBio);
      showToast(desiredBio ? 'Face unlock enabled' : 'Face unlock disabled');
    }
    resetModal();
  };

  const handleChangeCredential = async () => {
    if (!(await verifyCurrent())) return;
    const fmt =
      newMethod === 'PIN'
        ? validatePinFormat(newSecret)
        : newMethod === 'PASSWORD'
        ? validatePasswordFormat(newSecret)
        : validateCredentialByMethod(newMethod, newSecret);
    if (fmt) {
      setModalError(fmt);
      return;
    }
    if (newSecret !== confirmSecret) {
      setModalError(`New ${getAuthMethodLabel(newMethod)} values do not match.`);
      return;
    }
    await onUpdateCredential(newMethod, newSecret);
    resetModal();
    showToast(`${getAuthMethodLabel(newMethod)} updated with new PBKDF2 salt`);
  };

  const handleChangeQuestions = async () => {
    if (!(await verifyCurrent())) return;
    if (q1Input.trim().length < 5 || q2Input.trim().length < 5) {
      setModalError('Enter two valid recovery questions.');
      return;
    }
    if (a1Input.trim().length < 2 || a2Input.trim().length < 2) {
      setModalError('Each answer must be at least 2 characters.');
      return;
    }
    await onUpdateQuestions(q1Input.trim(), a1Input.trim(), q2Input.trim(), a2Input.trim());
    resetModal();
    showToast('Recovery questions updated');
  };

  const handleAddDomain = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = normalizeDomain(customDomainInput);
    if (!cleaned || !cleaned.includes('.')) return;
    onAddCustomDomain(cleaned);
    setCustomDomainInput('');
    showToast(`Added ${cleaned} to blocked list`);
  };

  return (
    <div className="relative flex flex-col h-full vault-grid-bg">
      <div className="flex items-center gap-2 px-3 py-3 shrink-0">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back to SafeLock Home"
          className={`w-9 h-9 rounded-full flex items-center justify-center cursor-pointer ${
            dark ? 'hover:bg-slate-800' : 'hover:bg-slate-100'
          }`}
        >
          <ArrowLeft size={19} />
        </button>
        <h2 className="text-base font-extrabold tracking-tight">Settings</h2>
      </div>

      {savedNotice && (
        <div className="mx-4 mb-2 px-3 py-2 rounded-xl bg-emerald-600 text-white text-xs font-medium flex items-center gap-2">
          <Check size={14} />
          <span>{savedNotice}</span>
        </div>
      )}

      <div className="flex-1 overflow-y-auto px-4 pb-5 space-y-3">
        {/* Security & Biometrics */}
        <div className={`rounded-2xl border p-3.5 space-y-3 ${cardBg}`}>
          <p className="text-xs font-bold tracking-tight flex items-center gap-1.5">
            <KeyRound size={13} className="text-emerald-500" />
            Security · {methodLabel}
          </p>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                resetModal();
                setModal('CHANGE_CREDENTIAL');
              }}
              className={`min-h-[40px] rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                dark
                  ? 'border-slate-700 hover:bg-slate-800'
                  : 'border-slate-200 bg-slate-50 hover:bg-slate-100'
              }`}
            >
              Change Lock Mode
            </button>
            <button
              type="button"
              onClick={() => {
                resetModal();
                setQ1Input(securityQuestion);
                setQ2Input(secondaryQuestion || SECURITY_QUESTIONS[1]);
                setModal('CHANGE_QA');
              }}
              className={`min-h-[40px] rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                dark
                  ? 'border-slate-700 hover:bg-slate-800'
                  : 'border-slate-200 bg-slate-50 hover:bg-slate-100'
              }`}
            >
              Recovery Q&amp;A (2)
            </button>
          </div>

          {biometricHardware !== 'NO_HARDWARE' && (
            <div className="space-y-2.5 pt-2 border-t border-slate-200/60 dark:border-slate-700/60">
              {/* Fingerprint */}
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-start gap-2 min-w-0">
                  <Fingerprint size={17} className="text-emerald-500 shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold">
                      {biometricHardware === 'AVAILABLE'
                        ? 'Fingerprint unlock'
                        : 'No biometric enrolled'}
                    </p>
                    <p className={`text-[10px] ${subText}`}>
                      {biometricHardware === 'AVAILABLE'
                        ? 'Required for apps & uninstall prompt'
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
                      setDesiredBio(!fingerprintEnabled);
                      setModal('FINGERPRINT_AUTH');
                    }}
                    className={`w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 cursor-pointer ${
                      fingerprintEnabled
                        ? 'bg-emerald-500'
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
                    className="px-3 min-h-[34px] rounded-xl bg-emerald-500/15 text-emerald-500 text-xs font-semibold shrink-0 cursor-pointer"
                  >
                    Enroll
                  </button>
                )}
              </div>

              {/* Face Unlock */}
              {biometricHardware === 'AVAILABLE' && (
                <>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-start gap-2 min-w-0">
                      <ScanFace size={17} className="text-sky-500 shrink-0 mt-0.5" />
                      <div className="min-w-0">
                        <p className="text-xs font-semibold">Face unlock</p>
                        <p className={`text-[10px] ${subText}`}>
                          Optional biometric prompt option
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={faceUnlockEnabled}
                      aria-label="Toggle face unlock"
                      onClick={() => {
                        resetModal();
                        setDesiredBio(!faceUnlockEnabled);
                        setModal('FACE_AUTH');
                      }}
                      className={`w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 cursor-pointer ${
                        faceUnlockEnabled
                          ? 'bg-sky-500'
                          : dark
                          ? 'bg-slate-700'
                          : 'bg-slate-300'
                      }`}
                    >
                      <span
                        className={`block w-5 h-5 rounded-full bg-white transition-transform ${
                          faceUnlockEnabled ? 'translate-x-5' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>

                  {faceUnlockEnabled && (
                    <label className="flex items-start gap-2 text-[10px] cursor-pointer pl-6">
                      <input
                        type="checkbox"
                        checked={allowWeakFaceBiometric}
                        onChange={(e) => onSetAllowWeakFaceBiometric(e.target.checked)}
                        className="accent-sky-500 mt-0.5"
                      />
                      <span className={subText}>
                        Allow Class 2 (BIOMETRIC_WEAK) face cameras on phones without Class 3 3D face unlock.
                      </span>
                    </label>
                  )}
                </>
              )}
            </div>
          )}
        </div>

        {/* Website Blocking */}
        <div className={`rounded-2xl border p-3.5 space-y-2.5 ${cardBg}`}>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-start gap-2 min-w-0">
              <Globe size={16} className="text-sky-500 shrink-0 mt-0.5" />
              <div>
                <p className="text-xs font-bold">Website Blocking</p>
                <p className={`text-[10px] ${subText}`}>
                  Blocks locked app domains (e.g. instagram.com) in browsers offline.
                </p>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={websiteBlockingEnabled}
              aria-label="Toggle website blocking"
              onClick={() => onSetWebsiteBlockingEnabled(!websiteBlockingEnabled)}
              className={`w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 cursor-pointer ${
                websiteBlockingEnabled
                  ? 'bg-sky-500'
                  : dark
                  ? 'bg-slate-700'
                  : 'bg-slate-300'
              }`}
            >
              <span
                className={`block w-5 h-5 rounded-full bg-white transition-transform ${
                  websiteBlockingEnabled ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          <label className="flex items-start gap-2 text-[11px] cursor-pointer pt-1">
            <input
              type="checkbox"
              checked={blockSearchKeywords}
              disabled={!websiteBlockingEnabled}
              onChange={(e) => onSetBlockSearchKeywords(e.target.checked)}
              className="accent-sky-500 mt-0.5"
            />
            <span className={subText}>
              Also block plain search queries (e.g. &ldquo;instagram&rdquo;) in Google Search.
            </span>
          </label>

          <form onSubmit={handleAddDomain} className="flex gap-1.5 pt-1">
            <input
              type="text"
              value={customDomainInput}
              onChange={(e) => setCustomDomainInput(e.target.value)}
              placeholder="Add domain (e.g. threads.net)"
              aria-label="Custom blocked domain"
              className={`flex-1 min-w-0 rounded-xl border px-2.5 py-1.5 text-xs ${inputStyle}`}
            />
            <button
              type="submit"
              aria-label="Add custom blocked domain"
              className="px-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0"
            >
              <Plus size={13} />
              Add
            </button>
          </form>

          {customBlockedDomains.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {customBlockedDomains.map((d) => (
                <span
                  key={d}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-sky-500/15 text-sky-400 text-[10px] font-medium"
                >
                  {d}
                  <button
                    type="button"
                    aria-label={`Remove ${d}`}
                    onClick={() => onRemoveCustomDomain(d)}
                    className="cursor-pointer hover:text-rose-400"
                  >
                    <X size={11} />
                  </button>
                </span>
              ))}
            </div>
          )}

          <p className={`text-[10px] leading-relaxed ${subText}`}>
            Offline URL-bar check only — cannot read encrypted HTTPS page bodies or detect which specific Instagram ID is logged in.
          </p>
        </div>

        {/* Uninstall-Only Protection */}
        <div className={`rounded-2xl border p-3.5 flex items-center justify-between gap-2 ${cardBg}`}>
          <div className="flex items-start gap-2 min-w-0">
            <Trash2 size={16} className="text-amber-500 shrink-0 mt-0.5" />
            <div>
              <p className="text-xs font-bold">Uninstall-Only Guard</p>
              <p className={`text-[10px] leading-snug ${subText}`}>
                Requires Fingerprint or {methodLabel} to delete apps.{' '}
                <span className="text-emerald-500 font-semibold">
                  Installing &amp; updating apps is never blocked.
                </span>
              </p>
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={uninstallProtectionEnabled}
            aria-label="Toggle uninstall protection"
            onClick={() => onSetUninstallProtectionEnabled(!uninstallProtectionEnabled)}
            className={`w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 cursor-pointer ${
              uninstallProtectionEnabled
                ? 'bg-amber-500'
                : dark
                ? 'bg-slate-700'
                : 'bg-slate-300'
            }`}
          >
            <span
              className={`block w-5 h-5 rounded-full bg-white transition-transform ${
                uninstallProtectionEnabled ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        {/* 6 Relock Timing Options */}
        <div className={`rounded-2xl border p-3.5 space-y-1.5 ${cardBg}`}>
          <p className="text-xs font-bold tracking-tight mb-1">Relock timing</p>
          <div className="grid grid-cols-2 gap-1.5">
            {RELOCK_TIMING_OPTIONS.map((opt) => (
              <label
                key={opt.value}
                className={`flex items-center gap-2 px-2.5 py-2 rounded-xl border text-[11px] font-medium cursor-pointer transition-colors ${
                  relockTiming === opt.value
                    ? 'border-emerald-500 bg-emerald-500/10 text-emerald-400'
                    : dark
                    ? 'border-slate-700/80 text-slate-300 hover:bg-slate-800/70'
                    : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                <input
                  type="radio"
                  name="relock-timing"
                  checked={relockTiming === opt.value}
                  onChange={() => onSetRelockTiming(opt.value)}
                  className="accent-emerald-500"
                />
                <span className="truncate" title={opt.label}>
                  {opt.shortLabel}
                </span>
              </label>
            ))}
          </div>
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
                className={`min-h-[36px] rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                  themeMode === mode
                    ? 'bg-emerald-600 text-white'
                    : dark
                    ? 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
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
          className="absolute inset-0 bg-slate-950/70 backdrop-blur-[2px] flex items-center justify-center p-4 z-30"
          role="dialog"
          aria-modal="true"
        >
          <div
            className={`w-full max-h-[92%] overflow-y-auto rounded-2xl border p-4 space-y-3 shadow-2xl ${sheetBg}`}
          >
            <h3 className="text-sm font-bold">
              {modal === 'FINGERPRINT_AUTH'
                ? desiredBio
                  ? 'Confirm to Enable Fingerprint'
                  : 'Confirm to Disable Fingerprint'
                : modal === 'FACE_AUTH'
                ? desiredBio
                  ? 'Confirm to Enable Face Unlock'
                  : 'Confirm to Disable Face Unlock'
                : modal === 'CHANGE_CREDENTIAL'
                ? 'Change Lock Method & Secret'
                : 'Update Recovery Questions'}
            </h3>

            {/* Verify current credential */}
            {authMethod === 'PATTERN' && !currentPatternVerified ? (
              <div className="space-y-1 text-center">
                <p className={`text-xs ${subText}`}>Draw current pattern to verify</p>
                <PatternPad
                  dark={dark}
                  actionLabel="Verify Current"
                  onComplete={async (nodes) => {
                    const serialized = serializePattern(nodes);
                    const ok = await onVerifySecret(serialized);
                    if (ok) {
                      setCurrentSecret(serialized);
                      setCurrentPatternVerified(true);
                      setModalError(null);
                    } else {
                      setModalError('Incorrect current pattern.');
                    }
                  }}
                />
              </div>
            ) : (
              <>
                {authMethod !== 'PATTERN' && (
                  <input
                    type="password"
                    inputMode={authMethod === 'PIN' ? 'numeric' : 'text'}
                    aria-label={`Current ${methodLabel}`}
                    maxLength={authMethod === 'PIN' ? 6 : 64}
                    value={currentSecret}
                    onChange={(e) => {
                      const val =
                        authMethod === 'PIN' ? e.target.value.replace(/\D/g, '') : e.target.value;
                      setCurrentSecret(val);
                      setModalError(null);
                    }}
                    placeholder={`Enter current ${methodLabel}`}
                    className={`w-full rounded-xl border px-3 py-2 text-sm ${inputStyle}`}
                  />
                )}

                {modal === 'CHANGE_CREDENTIAL' && (
                  <div className="space-y-2.5">
                    <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
                      {(['PIN', 'PASSWORD', 'PATTERN'] as const).map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => {
                            setNewMethod(m);
                            setNewSecret('');
                            setConfirmSecret('');
                            setPatternStep('ENTER');
                            setFirstPattern('');
                            setModalError(null);
                          }}
                          className={`py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                            newMethod === m ? 'bg-emerald-600 text-white' : subText
                          }`}
                        >
                          {getAuthMethodLabel(m)}
                        </button>
                      ))}
                    </div>

                    {newMethod === 'PATTERN' ? (
                      <div className="text-center space-y-1">
                        <p className={`text-xs ${subText}`}>
                          {patternStep === 'ENTER' ? 'Draw new pattern' : 'Confirm new pattern'}
                        </p>
                        <PatternPad
                          dark={dark}
                          actionLabel={patternStep === 'ENTER' ? 'Next' : 'Save Pattern'}
                          onComplete={async (nodes) => {
                            if (!(await verifyCurrent())) return;
                            const s = serializePattern(nodes);
                            if (patternStep === 'ENTER') {
                              setFirstPattern(s);
                              setPatternStep('CONFIRM');
                              setModalError(null);
                            } else if (s !== firstPattern) {
                              setModalError('Patterns did not match.');
                              setPatternStep('ENTER');
                              setFirstPattern('');
                            } else {
                              await onUpdateCredential('PATTERN', s);
                              resetModal();
                              showToast('Pattern updated with new PBKDF2 salt');
                            }
                          }}
                        />
                      </div>
                    ) : (
                      <>
                        <input
                          type="password"
                          inputMode={newMethod === 'PIN' ? 'numeric' : 'text'}
                          aria-label={`New ${getAuthMethodLabel(newMethod)}`}
                          maxLength={newMethod === 'PIN' ? 6 : 64}
                          value={newSecret}
                          onChange={(e) => {
                            setNewSecret(
                              newMethod === 'PIN'
                                ? e.target.value.replace(/\D/g, '')
                                : e.target.value
                            );
                            setModalError(null);
                          }}
                          placeholder={
                            newMethod === 'PIN'
                              ? 'New PIN (4–6 digits)'
                              : 'New password (4+ chars)'
                          }
                          className={`w-full rounded-xl border px-3 py-2 text-sm ${inputStyle}`}
                        />
                        <input
                          type="password"
                          inputMode={newMethod === 'PIN' ? 'numeric' : 'text'}
                          aria-label={`Confirm new ${getAuthMethodLabel(newMethod)}`}
                          maxLength={newMethod === 'PIN' ? 6 : 64}
                          value={confirmSecret}
                          onChange={(e) => {
                            setConfirmSecret(
                              newMethod === 'PIN'
                                ? e.target.value.replace(/\D/g, '')
                                : e.target.value
                            );
                            setModalError(null);
                          }}
                          placeholder={`Confirm new ${getAuthMethodLabel(newMethod)}`}
                          className={`w-full rounded-xl border px-3 py-2 text-sm ${inputStyle}`}
                        />
                      </>
                    )}
                  </div>
                )}

                {modal === 'CHANGE_QA' && (
                  <div className="space-y-2">
                    <select
                      aria-label="Recovery Question 1"
                      value={q1Input}
                      onChange={(e) => setQ1Input(e.target.value)}
                      className={`w-full rounded-xl border px-2.5 py-2 text-xs ${inputStyle}`}
                    >
                      {SECURITY_QUESTIONS.map((q) => (
                        <option key={q} value={q}>
                          {q}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      aria-label="Answer 1"
                      value={a1Input}
                      onChange={(e) => {
                        setA1Input(e.target.value);
                        setModalError(null);
                      }}
                      placeholder="New answer 1"
                      className={`w-full rounded-xl border px-3 py-2 text-xs ${inputStyle}`}
                    />
                    <select
                      aria-label="Recovery Question 2"
                      value={q2Input}
                      onChange={(e) => setQ2Input(e.target.value)}
                      className={`w-full rounded-xl border px-2.5 py-2 text-xs ${inputStyle}`}
                    >
                      {SECURITY_QUESTIONS.map((q) => (
                        <option key={q} value={q}>
                          {q}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      aria-label="Answer 2"
                      value={a2Input}
                      onChange={(e) => {
                        setA2Input(e.target.value);
                        setModalError(null);
                      }}
                      placeholder="New answer 2"
                      className={`w-full rounded-xl border px-3 py-2 text-xs ${inputStyle}`}
                    />
                  </div>
                )}
              </>
            )}

            {modalError && <p className="text-xs text-rose-500 font-medium">{modalError}</p>}

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={resetModal}
                className="px-3 py-2 rounded-xl text-xs font-medium text-slate-500 cursor-pointer"
              >
                Cancel
              </button>
              {!(authMethod === 'PATTERN' && !currentPatternVerified) &&
                !(modal === 'CHANGE_CREDENTIAL' && newMethod === 'PATTERN') && (
                  <button
                    type="button"
                    onClick={
                      modal === 'FINGERPRINT_AUTH'
                        ? () => handleConfirmBioToggle('FINGERPRINT')
                        : modal === 'FACE_AUTH'
                        ? () => handleConfirmBioToggle('FACE')
                        : modal === 'CHANGE_CREDENTIAL'
                        ? handleChangeCredential
                        : handleChangeQuestions
                    }
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer"
                  >
                    Confirm
                  </button>
                )}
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
  uninstallMode: boolean;
  onToggleUninstallMode: () => void;
  onLaunchApp: (app: SimulatedApp) => void;
  onRequestUninstallApp: (app: SimulatedApp) => void;
  onOpenSafeLock: () => void;
}

export function AndroidLauncherScreen({
  apps,
  lockedPackages,
  protectionEnabled,
  uninstallMode,
  onToggleUninstallMode,
  onLaunchApp,
  onRequestUninstallApp,
  onOpenSafeLock,
}: AndroidLauncherProps) {
  const lockedSet = new Set(lockedPackages);

  return (
    <div className="flex flex-col h-full bg-gradient-to-b from-slate-950 via-slate-900 to-emerald-950 text-white px-4 py-4 overflow-y-auto">
      <div className="flex items-start justify-between pb-4 pt-1">
        <div>
          <p className="text-3xl font-bold tracking-tight tabular-nums">09:41</p>
          <p className="text-[11px] text-slate-300 mt-0.5">
            {uninstallMode
              ? 'Tap any app badge to uninstall'
              : 'Android Home · Tap app or browser'}
          </p>
        </div>
        <button
          type="button"
          onClick={onToggleUninstallMode}
          aria-pressed={uninstallMode}
          className={`px-2.5 min-h-[32px] rounded-xl text-[10px] font-bold inline-flex items-center gap-1 border cursor-pointer transition-colors ${
            uninstallMode
              ? 'bg-amber-500 text-slate-950 border-amber-400'
              : 'bg-slate-800/80 text-slate-200 border-slate-700 hover:bg-slate-700'
          }`}
        >
          <Trash2 size={12} />
          {uninstallMode ? 'Done' : 'Uninstall'}
        </button>
      </div>

      <div className="grid grid-cols-4 gap-y-4 gap-x-2">
        <button
          type="button"
          onClick={uninstallMode ? undefined : onOpenSafeLock}
          aria-label="Open SafeLock app"
          className="flex flex-col items-center gap-1.5 group cursor-pointer focus-visible:outline-2 focus-visible:outline-emerald-400 rounded-xl p-1"
        >
          <div className="relative w-12 h-12 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white flex items-center justify-center shadow-md group-hover:scale-105 transition-transform">
            <Shield size={24} />
            {uninstallMode && (
              <span
                className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-emerald-500 text-white flex items-center justify-center border border-slate-950"
                title="Device Admin protected"
              >
                <Lock size={9} />
              </span>
            )}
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
              onClick={() => (uninstallMode ? onRequestUninstallApp(app) : onLaunchApp(app))}
              aria-label={
                uninstallMode
                  ? `Uninstall ${app.label}`
                  : `Launch ${app.label}${isProtected ? ' (locked)' : ''}`
              }
              className="flex flex-col items-center gap-1.5 group cursor-pointer focus-visible:outline-2 focus-visible:outline-emerald-400 rounded-xl p-1 relative"
            >
              <div className="relative group-hover:scale-105 transition-transform">
                <AppIconBadge app={app} size="md" />
                {uninstallMode ? (
                  <span
                    className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-rose-600 text-white flex items-center justify-center border border-slate-950 shadow-sm"
                    title={`Uninstall ${app.label}`}
                  >
                    <X size={11} />
                  </span>
                ) : (
                  isProtected && (
                    <span
                      className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-slate-950 text-emerald-400 flex items-center justify-center border border-emerald-500/50"
                      title="Locked by SafeLock"
                    >
                      <Lock size={9} />
                    </span>
                  )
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

interface SimulatedBrowserScreenProps {
  dark: boolean;
  browserApp: SimulatedApp;
  currentUrl: string;
  onNavigate: (input: string) => void;
  onReturnHome: () => void;
}

const QUICK_BOOKMARKS = [
  { label: 'instagram.com', url: 'https://instagram.com' },
  { label: 'm.instagram.com/my_id', url: 'https://m.instagram.com/my_id' },
  { label: 'Search: instagram', url: 'instagram' },
  { label: 'wikipedia.org', url: 'https://wikipedia.org' },
];

export function SimulatedBrowserScreen({
  dark,
  browserApp,
  currentUrl,
  onNavigate,
  onReturnHome,
}: SimulatedBrowserScreenProps) {
  const [barValue, setBarValue] = useState(currentUrl);
  const subText = dark ? 'text-slate-400' : 'text-slate-500';
  const cardBg = dark ? 'bg-slate-900 border-slate-700' : 'bg-slate-50 border-slate-200';

  const isSearchQuery = !currentUrl.includes('.');
  const isGoogle = browserApp.packageName === 'com.google.android.googlequicksearchbox';

  return (
    <div className="flex flex-col h-full">
      {/* Address / Search bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onNavigate(barValue);
        }}
        className={`px-3 py-2.5 border-b flex items-center gap-2 shrink-0 ${
          dark ? 'bg-slate-900 border-slate-800' : 'bg-slate-50 border-slate-200'
        }`}
      >
        <button
          type="button"
          onClick={onReturnHome}
          aria-label="Close browser and return to launcher"
          className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 cursor-pointer ${
            dark ? 'hover:bg-slate-800' : 'hover:bg-slate-200'
          }`}
        >
          <ArrowLeft size={16} />
        </button>
        <div className="relative flex-1 min-w-0">
          <Globe
            size={13}
            className={`absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none ${subText}`}
          />
          <input
            type="text"
            value={barValue}
            onChange={(e) => setBarValue(e.target.value)}
            aria-label="Browser address or Google search bar"
            placeholder={isGoogle ? 'Search Google or type URL' : 'Search or type web address'}
            className={`w-full rounded-full border pl-8 pr-3 py-1.5 text-xs ${
              dark
                ? 'bg-slate-800 border-slate-700 text-slate-100'
                : 'bg-white border-slate-300 text-slate-900'
            }`}
          />
        </div>
        <button
          type="submit"
          className="px-2.5 min-h-[30px] rounded-full bg-sky-600 hover:bg-sky-500 text-white text-[11px] font-semibold cursor-pointer shrink-0"
        >
          Go
        </button>
      </form>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        <div className="space-y-1.5">
          <p className={`text-[10px] font-bold uppercase tracking-wider ${subText}`}>
            Quick Test Links ({browserApp.label})
          </p>
          <div className="flex flex-wrap gap-1.5">
            {QUICK_BOOKMARKS.map((bm) => (
              <button
                key={bm.url}
                type="button"
                onClick={() => {
                  setBarValue(bm.url);
                  onNavigate(bm.url);
                }}
                className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-medium cursor-pointer transition-colors ${
                  dark
                    ? 'bg-slate-900 border-slate-700 text-slate-200 hover:border-sky-500'
                    : 'bg-white border-slate-200 text-slate-700 hover:border-sky-400'
                }`}
              >
                {bm.label}
              </button>
            ))}
          </div>
        </div>

        <div className={`rounded-2xl border p-4 space-y-2 ${cardBg}`}>
          <div className="flex items-center gap-2 text-emerald-500">
            <Check size={16} />
            <p className="text-xs font-bold">
              {isSearchQuery
                ? `Search allowed: "${currentUrl}"`
                : `Site opened: ${currentUrl}`}
            </p>
          </div>
          <p className={`text-xs leading-relaxed ${subText}`}>
            {currentUrl.includes('instagram')
              ? 'SafeLock allowed this Instagram web page because you unlocked it or disabled Website Blocking.'
              : 'This page is not tied to any locked app, so SafeLock allowed it immediately without interrupting browsing.'}
          </p>
          <p className={`text-[10px] pt-1 ${subText}`}>
            Simulated offline browser — real Android SafeLock inspects the browser address bar via AccessibilityService with zero internet permission.
          </p>
        </div>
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
    <div className="flex flex-col justify-between h-full px-5 py-6 text-center vault-grid-bg">
      <div className="pt-10 flex flex-col items-center space-y-3">
        <AppIconBadge app={app} size="lg" />
        <h2 className="text-xl font-bold tracking-tight">{app.label}</h2>
        <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-500">
          <Unlock size={14} />
          <span>Unlocked and returned to app</span>
        </div>
        <p
          className={`text-xs max-w-[240px] leading-relaxed ${
            dark ? 'text-slate-400' : 'text-slate-500'
          }`}
        >
          SafeLock verified your credentials cleanly. Leaving this app applies your chosen relock timer.
        </p>
      </div>

      <button
        type="button"
        onClick={onReturnHome}
        className="w-full min-h-[46px] rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-sm font-bold cursor-pointer"
      >
        Return to Android Home
      </button>
    </div>
  );
}
