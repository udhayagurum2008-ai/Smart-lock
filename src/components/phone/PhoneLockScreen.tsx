import { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  Fingerprint,
  Globe,
  KeyRound,
  ScanFace,
  Shield,
  Trash2,
  X,
} from 'lucide-react';
import { AppIconBadge } from '../AppIconBadge';
import {
  getAuthMethodLabel,
  serializePattern,
  validateCredentialByMethod,
  validatePasswordFormat,
  validatePinFormat,
  type AuthMethod,
  type BiometricHardwareState,
  type LockContextKind,
  type SimulatedApp,
} from '../../safelock/engine';
import { PatternPad } from './PatternPad';
import { NumberPad, PinDots } from './PinPad';

interface PhoneLockScreenProps {
  dark: boolean;
  lockContext: LockContextKind;
  targetApp: SimulatedApp | null; // null = SafeLock self-lock
  blockedDomain?: string | null;
  blockedReason?: 'DOMAIN' | 'KEYWORD' | null;
  authMethod: AuthMethod;
  pinLength: number;
  fingerprintEnabled: boolean;
  faceUnlockEnabled: boolean;
  biometricHardware: BiometricHardwareState;
  securityQuestion: string;
  secondaryQuestion: string;
  hasSecondaryQuestion: boolean;
  lockoutRemainingSeconds: number;
  failedAttempts: number;
  onVerifySecret: (secret: string) => Promise<boolean>;
  onVerifySecurityAnswers: (answer1: string, answer2: string) => Promise<boolean>;
  onResetCredential: (newMethod: AuthMethod, newSecret: string) => Promise<void>;
  onUnlocked: () => void;
  onBackToPhoneHome: () => void;
}

export function PhoneLockScreen({
  dark,
  lockContext,
  targetApp,
  blockedDomain = null,
  blockedReason = null,
  authMethod,
  pinLength,
  fingerprintEnabled,
  faceUnlockEnabled,
  biometricHardware,
  securityQuestion,
  secondaryQuestion,
  hasSecondaryQuestion,
  lockoutRemainingSeconds,
  failedAttempts,
  onVerifySecret,
  onVerifySecurityAnswers,
  onResetCredential,
  onUnlocked,
}: PhoneLockScreenProps) {
  const [enteredPin, setEnteredPin] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [shakeKey, setShakeKey] = useState(0);
  const [unlocking, setUnlocking] = useState(false);

  const [biometricSheetOpen, setBiometricSheetOpen] = useState(false);
  const [biometricMode, setBiometricMode] = useState<'FINGERPRINT' | 'FACE'>('FINGERPRINT');
  const [biometricSheetMsg, setBiometricSheetMsg] = useState<string | null>(null);

  // Forgot PIN / Password / Pattern recovery modal
  const [forgotOpen, setForgotOpen] = useState(false);
  const [answer1, setAnswer1] = useState('');
  const [answer2, setAnswer2] = useState('');
  const [answerVerified, setAnswerVerified] = useState(false);
  const [recoveryMethod, setRecoveryMethod] = useState<AuthMethod>(authMethod);
  const [newSecret, setNewSecret] = useState('');
  const [confirmNewSecret, setConfirmNewSecret] = useState('');
  const [patternStep, setPatternStep] = useState<'ENTER' | 'CONFIRM'>('ENTER');
  const [firstRecoveryPattern, setFirstRecoveryPattern] = useState('');
  const [forgotError, setForgotError] = useState<string | null>(null);

  const autoPromptedRef = useRef<string | null>(null);
  const isLockedOut = lockoutRemainingSeconds > 0;
  const anyBiometricEnabled = fingerprintEnabled || faceUnlockEnabled;
  const canUseBiometric =
    anyBiometricEnabled && biometricHardware === 'AVAILABLE' && !isLockedOut;

  const methodLabel = getAuthMethodLabel(authMethod);
  const targetKey = `${lockContext}:${blockedDomain ?? ''}:${targetApp?.packageName ?? 'self'}`;

  useEffect(() => {
    setEnteredPin('');
    setPasswordInput('');
    setStatusMessage(null);
    setForgotOpen(false);
    setUnlocking(false);
    setRecoveryMethod(authMethod);
    if (canUseBiometric && autoPromptedRef.current !== targetKey) {
      autoPromptedRef.current = targetKey;
      setBiometricMode(fingerprintEnabled ? 'FINGERPRINT' : 'FACE');
      setBiometricSheetMsg(null);
      setBiometricSheetOpen(true);
    } else if (!canUseBiometric) {
      setBiometricSheetOpen(false);
    }
  }, [targetKey, canUseBiometric, fingerprintEnabled, authMethod]);

  const triggerShake = () => {
    setShakeKey((k) => k + 1);
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate?.([50, 40, 75]);
    }
  };

  const finishUnlockWithBurst = () => {
    if (unlocking) return;
    setBiometricSheetOpen(false);
    setUnlocking(true);
    window.setTimeout(() => {
      onUnlocked();
    }, 360);
  };

  const handleVerifyAttempt = async (secret: string) => {
    const ok = await onVerifySecret(secret);
    if (ok) {
      setEnteredPin('');
      setPasswordInput('');
      finishUnlockWithBurst();
    } else {
      setEnteredPin('');
      triggerShake();
      const nextAttempt = failedAttempts + 1;
      setStatusMessage(
        nextAttempt >= 5
          ? '5 failed attempts. Locked out for 30 seconds.'
          : `Incorrect ${methodLabel} (${5 - nextAttempt} attempts left)`
      );
    }
  };

  const handleDigit = async (digit: string) => {
    if (isLockedOut || biometricSheetOpen || unlocking) return;
    setStatusMessage(null);
    if (enteredPin.length >= pinLength) return;

    const candidate = enteredPin + digit;
    setEnteredPin(candidate);
    if (candidate.length === pinLength) {
      await handleVerifyAttempt(candidate);
    }
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLockedOut || unlocking) return;
    if (!passwordInput.trim()) {
      setStatusMessage('Enter your password.');
      return;
    }
    setStatusMessage(null);
    await handleVerifyAttempt(passwordInput);
  };

  const handlePatternAttempt = async (nodes: number[]) => {
    if (isLockedOut || unlocking) return;
    setStatusMessage(null);
    await handleVerifyAttempt(serializePattern(nodes));
  };

  const handleOpenBiometric = (preferred?: 'FINGERPRINT' | 'FACE') => {
    if (!canUseBiometric || biometricSheetOpen || unlocking) return;
    const mode =
      preferred === 'FACE' && faceUnlockEnabled
        ? 'FACE'
        : preferred === 'FINGERPRINT' && fingerprintEnabled
        ? 'FINGERPRINT'
        : fingerprintEnabled
        ? 'FINGERPRINT'
        : 'FACE';
    setBiometricMode(mode);
    setBiometricSheetMsg(null);
    setBiometricSheetOpen(true);
  };

  const handleVerifyRecoveryAnswers = async () => {
    if (isLockedOut) return;
    setForgotError(null);
    if (!answer1.trim() || (hasSecondaryQuestion && !answer2.trim())) {
      setForgotError(
        hasSecondaryQuestion
          ? 'Please answer both recovery questions.'
          : 'Please answer your recovery question.'
      );
      return;
    }
    const ok = await onVerifySecurityAnswers(answer1, answer2);
    if (ok) {
      setAnswerVerified(true);
      setRecoveryMethod(authMethod);
      setNewSecret('');
      setConfirmNewSecret('');
      setPatternStep('ENTER');
      setFirstRecoveryPattern('');
      setForgotError(null);
    } else {
      triggerShake();
      setForgotError(
        hasSecondaryQuestion
          ? 'One or both recovery answers do not match.'
          : 'Incorrect recovery answer.'
      );
    }
  };

  const handleSaveRecoveredCredential = async () => {
    setForgotError(null);
    const fmtErr =
      recoveryMethod === 'PIN'
        ? validatePinFormat(newSecret)
        : recoveryMethod === 'PASSWORD'
        ? validatePasswordFormat(newSecret)
        : validateCredentialByMethod(recoveryMethod, newSecret);
    if (fmtErr) {
      setForgotError(fmtErr);
      return;
    }
    if (newSecret !== confirmNewSecret) {
      setForgotError(`New ${getAuthMethodLabel(recoveryMethod)} values do not match.`);
      return;
    }
    await onResetCredential(recoveryMethod, newSecret);
    setForgotOpen(false);
    setAnswer1('');
    setAnswer2('');
    setAnswerVerified(false);
    setNewSecret('');
    setConfirmNewSecret('');
    finishUnlockWithBurst();
  };

  const subText = dark ? 'text-slate-300' : 'text-slate-600';
  const sheetBg = dark
    ? 'bg-slate-900 border-slate-700 text-slate-50'
    : 'bg-white border-slate-200 text-slate-900';
  const inputStyle = dark
    ? 'bg-slate-800 border-slate-700 text-slate-50 placeholder:text-slate-400'
    : 'bg-white border-slate-300 text-slate-900 placeholder:text-slate-400';

  const contextMeta = (() => {
    if (lockContext === 'WEBSITE') {
      return {
        title: blockedDomain ? `Blocked: ${blockedDomain}` : 'Website Locked',
        subtitle:
          blockedReason === 'KEYWORD'
            ? `Search blocked for locked app · Unlock with ${methodLabel}`
            : `Locked site in browser · Unlock with ${methodLabel}`,
        pill: 'WEBSITE GUARD',
        pillColor: 'bg-sky-500/15 text-sky-400 border-sky-500/30',
      };
    }
    if (lockContext === 'UNINSTALL') {
      return {
        title: targetApp ? `Uninstall ${targetApp.label}?` : 'Uninstall Blocked',
        subtitle: `Fingerprint or ${methodLabel} required to delete apps`,
        pill: 'UNINSTALL GUARD',
        pillColor: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
      };
    }
    if (lockContext === 'SELF' || !targetApp) {
      return {
        title: 'SafeLock Vault',
        subtitle: `Authenticate to open SafeLock`,
        pill: 'VAULT LOCK',
        pillColor: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
      };
    }
    return {
      title: targetApp.label,
      subtitle: `Locked by SafeLock · Enter ${methodLabel}`,
      pill: 'APP LOCK',
      pillColor: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
    };
  })();

  return (
    <div className="relative flex flex-col justify-between h-full px-5 py-4 overflow-y-auto vault-grid-bg">
      {/* Header */}
      <div className="flex flex-col items-center text-center pt-1">
        <span
          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border text-[10px] font-bold tracking-wider mb-2.5 ${contextMeta.pillColor}`}
        >
          {lockContext === 'WEBSITE' ? (
            <Globe size={11} />
          ) : lockContext === 'UNINSTALL' ? (
            <Trash2 size={11} />
          ) : (
            <Shield size={11} />
          )}
          {contextMeta.pill}
        </span>

        <div className="relative flex items-center justify-center">
          <span
            className={`absolute -inset-2 rounded-3xl ${
              lockContext === 'UNINSTALL'
                ? 'bg-amber-500/15'
                : lockContext === 'WEBSITE'
                ? 'bg-sky-500/15'
                : 'bg-emerald-500/15'
            } animate-bio-halo`}
            aria-hidden="true"
          />
          {lockContext === 'WEBSITE' ? (
            <div className="relative w-14 h-14 rounded-2xl bg-gradient-to-br from-sky-500 to-indigo-600 text-white flex items-center justify-center shadow-lg">
              <Globe size={28} />
            </div>
          ) : lockContext === 'UNINSTALL' ? (
            <div className="relative w-14 h-14 rounded-2xl bg-gradient-to-br from-amber-500 to-rose-600 text-white flex items-center justify-center shadow-lg">
              <Trash2 size={26} />
            </div>
          ) : targetApp ? (
            <div className="relative">
              <AppIconBadge app={targetApp} size="lg" />
            </div>
          ) : (
            <div className="relative w-14 h-14 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white flex items-center justify-center shadow-lg">
              <Shield size={28} />
            </div>
          )}
        </div>

        <h2 className="text-lg font-bold tracking-tight mt-3">{contextMeta.title}</h2>
        <p
          className={`text-xs mt-0.5 tabular-nums ${
            isLockedOut ? 'text-rose-500 font-semibold' : subText
          }`}
        >
          {isLockedOut
            ? `Too many attempts. Wait ${lockoutRemainingSeconds}s`
            : contextMeta.subtitle}
        </p>

        {lockContext === 'UNINSTALL' && (
          <p className={`text-[10px] mt-1 ${subText}`}>
            Installing &amp; updating apps is never blocked.
          </p>
        )}

        {authMethod === 'PIN' && (
          <div className="mt-3">
            <PinDots
              enteredCount={enteredPin.length}
              maxDigits={pinLength}
              isError={Boolean(statusMessage) || isLockedOut}
              shakeKey={shakeKey}
              dark={dark}
            />
          </div>
        )}

        <p
          className="text-xs text-rose-500 min-h-[18px] mt-1 font-medium"
          role="status"
          aria-live="polite"
        >
          {statusMessage ?? ''}
        </p>
      </div>

      {/* Credential Entry by Method */}
      <div className="flex flex-col items-center justify-center my-auto py-1">
        {authMethod === 'PIN' && (
          <NumberPad
            disabled={isLockedOut || unlocking}
            showBiometric={canUseBiometric}
            useFaceIcon={!fingerprintEnabled && faceUnlockEnabled}
            onDigit={handleDigit}
            onBackspace={() => setEnteredPin((p) => p.slice(0, -1))}
            onBiometricClick={() => handleOpenBiometric()}
            dark={dark}
            compact
          />
        )}

        {authMethod === 'PASSWORD' && (
          <form onSubmit={handlePasswordSubmit} className="w-full max-w-[270px] space-y-3">
            <div className="relative" key={shakeKey}>
              <input
                type={showPassword ? 'text' : 'password'}
                aria-label="Enter password"
                disabled={isLockedOut || unlocking}
                value={passwordInput}
                onChange={(e) => {
                  setPasswordInput(e.target.value);
                  setStatusMessage(null);
                }}
                placeholder="Enter your password"
                className={`w-full rounded-2xl border px-4 pr-11 py-3 text-sm ${inputStyle} ${
                  shakeKey > 0 && statusMessage ? 'animate-pin-shake border-rose-500' : ''
                }`}
              />
              <button
                type="button"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                onClick={() => setShowPassword((v) => !v)}
                className={`absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded cursor-pointer ${subText}`}
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
            <button
              type="submit"
              disabled={isLockedOut || unlocking}
              className="w-full min-h-[44px] rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 disabled:opacity-40 text-white text-sm font-bold cursor-pointer"
            >
              Unlock
            </button>
            {canUseBiometric && (
              <div className="flex justify-center gap-2 pt-1">
                {fingerprintEnabled && (
                  <button
                    type="button"
                    onClick={() => handleOpenBiometric('FINGERPRINT')}
                    className={`px-3 min-h-[38px] rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                      dark
                        ? 'border-emerald-700/60 bg-emerald-950/50 text-emerald-300'
                        : 'border-emerald-200 bg-emerald-50 text-emerald-700'
                    }`}
                  >
                    <Fingerprint size={15} />
                    Fingerprint
                  </button>
                )}
                {faceUnlockEnabled && (
                  <button
                    type="button"
                    onClick={() => handleOpenBiometric('FACE')}
                    className={`px-3 min-h-[38px] rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                      dark
                        ? 'border-sky-700/60 bg-sky-950/50 text-sky-300'
                        : 'border-sky-200 bg-sky-50 text-sky-700'
                    }`}
                  >
                    <ScanFace size={15} />
                    Face Unlock
                  </button>
                )}
              </div>
            )}
          </form>
        )}

        {authMethod === 'PATTERN' && (
          <div className="flex flex-col items-center gap-2">
            <PatternPad
              disabled={isLockedOut || unlocking}
              isError={Boolean(statusMessage) || isLockedOut}
              shakeKey={shakeKey}
              dark={dark}
              actionLabel="Unlock"
              onComplete={handlePatternAttempt}
            />
            {canUseBiometric && (
              <div className="flex justify-center gap-2">
                {fingerprintEnabled && (
                  <button
                    type="button"
                    onClick={() => handleOpenBiometric('FINGERPRINT')}
                    className={`px-3 min-h-[34px] rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                      dark
                        ? 'border-emerald-700/60 bg-emerald-950/50 text-emerald-300'
                        : 'border-emerald-200 bg-emerald-50 text-emerald-700'
                    }`}
                  >
                    <Fingerprint size={14} />
                    Fingerprint
                  </button>
                )}
                {faceUnlockEnabled && (
                  <button
                    type="button"
                    onClick={() => handleOpenBiometric('FACE')}
                    className={`px-3 min-h-[34px] rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                      dark
                        ? 'border-sky-700/60 bg-sky-950/50 text-sky-300'
                        : 'border-sky-200 bg-sky-50 text-sky-700'
                    }`}
                  >
                    <ScanFace size={14} />
                    Face
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Footer: Recovery */}
      <div className="flex items-center justify-center pt-1">
        <button
          type="button"
          onClick={() => {
            setForgotOpen(true);
            setForgotError(null);
            setAnswerVerified(false);
            setAnswer1('');
            setAnswer2('');
            setNewSecret('');
            setConfirmNewSecret('');
            setPatternStep('ENTER');
            setFirstRecoveryPattern('');
          }}
          className="text-xs font-semibold text-emerald-500 hover:text-emerald-400 hover:underline min-h-[38px] px-3 inline-flex items-center gap-1.5 cursor-pointer"
        >
          <KeyRound size={13} />
          Forgot {methodLabel}?
        </button>
      </div>

      {/* Unlock Success Burst Overlay */}
      {unlocking && (
        <div
          className="absolute inset-0 bg-slate-950/80 backdrop-blur-xs flex flex-col items-center justify-center gap-3 z-40"
          role="status"
          aria-live="polite"
        >
          <div className="w-20 h-20 rounded-full bg-emerald-500/20 border-2 border-emerald-400 flex items-center justify-center animate-unlock-burst">
            <CheckCircle2 size={44} className="text-emerald-400" />
          </div>
          <p className="text-sm font-bold text-emerald-300">Unlocked</p>
        </div>
      )}

      {/* BiometricPrompt Bottom Sheet (Fingerprint + Optional Face) */}
      {biometricSheetOpen && !unlocking && (
        <div
          className="absolute inset-0 bg-slate-950/60 backdrop-blur-[2px] flex items-end z-20"
          role="dialog"
          aria-modal="true"
          aria-label="Android Biometric Prompt"
        >
          <div className={`w-full rounded-t-3xl border-t p-5 space-y-4 shadow-2xl ${sheetBg}`}>
            <div className="w-10 h-1 bg-slate-400/50 rounded-full mx-auto" />
            <div className="text-center space-y-1">
              <p className="text-sm font-bold">
                {lockContext === 'UNINSTALL'
                  ? `Confirm uninstall of ${targetApp?.label ?? 'app'}`
                  : `Unlock ${contextMeta.title}`}
              </p>
              <p className={`text-xs ${subText}`}>
                {biometricMode === 'FACE'
                  ? 'Face unlock (BIOMETRIC_STRONG / WEAK fallback)'
                  : 'Confirm fingerprint (BIOMETRIC_STRONG)'}
              </p>
            </div>

            {fingerprintEnabled && faceUnlockEnabled && (
              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
                <button
                  type="button"
                  onClick={() => {
                    setBiometricMode('FINGERPRINT');
                    setBiometricSheetMsg(null);
                  }}
                  className={`py-1.5 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                    biometricMode === 'FINGERPRINT'
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : subText
                  }`}
                >
                  <Fingerprint size={14} />
                  Fingerprint
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setBiometricMode('FACE');
                    setBiometricSheetMsg(null);
                  }}
                  className={`py-1.5 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                    biometricMode === 'FACE'
                      ? 'bg-sky-600 text-white shadow-xs'
                      : subText
                  }`}
                >
                  <ScanFace size={14} />
                  Face Unlock
                </button>
              </div>
            )}

            <div className="flex flex-col items-center gap-2 py-2">
              <button
                type="button"
                onClick={finishUnlockWithBurst}
                aria-label={
                  biometricMode === 'FACE'
                    ? 'Simulate valid face unlock'
                    : 'Touch fingerprint sensor to unlock'
                }
                className={`relative w-20 h-20 rounded-full flex items-center justify-center overflow-hidden cursor-pointer transition-transform active:scale-95 ${
                  biometricMode === 'FACE'
                    ? 'bg-sky-500/15 text-sky-400 ring-2 ring-sky-500/40'
                    : 'bg-emerald-500/15 text-emerald-400 ring-2 ring-emerald-500/40'
                }`}
              >
                <span
                  className={`absolute inset-0 rounded-full animate-bio-halo ${
                    biometricMode === 'FACE' ? 'bg-sky-400/20' : 'bg-emerald-400/20'
                  }`}
                  aria-hidden="true"
                />
                {biometricMode === 'FACE' ? (
                  <>
                    <ScanFace size={38} className="relative z-10" />
                    <span
                      className="absolute inset-x-3 h-0.5 bg-sky-300/90 shadow-[0_0_8px_#38bdf8] animate-scan-sweep"
                      aria-hidden="true"
                    />
                  </>
                ) : (
                  <Fingerprint size={38} className="relative z-10" />
                )}
              </button>
              <p className={`text-xs ${biometricSheetMsg ? 'text-rose-500 font-medium' : subText}`}>
                {biometricSheetMsg ??
                  (biometricMode === 'FACE'
                    ? 'Tap scanner to simulate valid face match'
                    : 'Tap sensor to simulate valid fingerprint')}
              </p>
            </div>

            <div className="flex items-center justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={() => setBiometricSheetOpen(false)}
                className="px-3.5 min-h-[40px] rounded-xl text-xs font-bold text-emerald-500 hover:bg-emerald-500/10 cursor-pointer"
              >
                Use {methodLabel}
              </button>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    triggerShake();
                    setBiometricSheetMsg(
                      biometricMode === 'FACE'
                        ? 'Face not recognized. Try again or use fallback.'
                        : 'Fingerprint not recognized. Try again.'
                    );
                  }}
                  className={`px-2.5 min-h-[36px] rounded-lg border text-xs font-medium cursor-pointer ${
                    dark
                      ? 'border-slate-700 text-slate-300 hover:bg-slate-800'
                      : 'border-slate-200 text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  Test Mismatch
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setBiometricSheetOpen(false);
                    setStatusMessage(`Biometric locked by Android. Use your ${methodLabel}.`);
                  }}
                  className={`px-2.5 min-h-[36px] rounded-lg border text-xs font-medium cursor-pointer ${
                    dark
                      ? 'border-slate-700 text-slate-300 hover:bg-slate-800'
                      : 'border-slate-200 text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  OS Lockout
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Emergency Recovery Modal (2 Security Questions + Reset Method/Secret) */}
      {forgotOpen && (
        <div
          className="absolute inset-0 bg-slate-950/70 backdrop-blur-[2px] flex items-center justify-center p-4 z-30"
          role="dialog"
          aria-modal="true"
          aria-label="Emergency credential recovery"
        >
          <div
            className={`w-full max-h-[92%] overflow-y-auto rounded-2xl border p-4 space-y-3 shadow-2xl ${sheetBg}`}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold">
                {answerVerified ? 'Create New Lock Credential' : 'Emergency Recovery'}
              </h3>
              <button
                type="button"
                aria-label="Close recovery dialog"
                onClick={() => setForgotOpen(false)}
                className="p-1.5 rounded-lg hover:bg-slate-200/40 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            {!answerVerified ? (
              <div className="space-y-3">
                <p className={`text-[11px] leading-relaxed ${subText}`}>
                  Answer your security {hasSecondaryQuestion ? 'questions' : 'question'} to reset your forgotten {methodLabel}.
                </p>

                <div className="space-y-1">
                  <label className="text-xs font-semibold block">{securityQuestion}</label>
                  <input
                    type="text"
                    aria-label="Recovery question 1 answer"
                    disabled={isLockedOut}
                    value={answer1}
                    onChange={(e) => {
                      setAnswer1(e.target.value);
                      setForgotError(null);
                    }}
                    placeholder="Enter answer 1"
                    className={`w-full rounded-xl border px-3 py-2 text-sm ${inputStyle}`}
                  />
                </div>

                {hasSecondaryQuestion && (
                  <div className="space-y-1">
                    <label className="text-xs font-semibold block">{secondaryQuestion}</label>
                    <input
                      type="text"
                      aria-label="Recovery question 2 answer"
                      disabled={isLockedOut}
                      value={answer2}
                      onChange={(e) => {
                        setAnswer2(e.target.value);
                        setForgotError(null);
                      }}
                      placeholder="Enter answer 2"
                      className={`w-full rounded-xl border px-3 py-2 text-sm ${inputStyle}`}
                    />
                  </div>
                )}

                {isLockedOut && (
                  <p className="text-xs text-rose-500 tabular-nums font-medium">
                    Locked out for {lockoutRemainingSeconds}s
                  </p>
                )}
              </div>
            ) : (
              <div className="space-y-3">
                <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
                  {(['PIN', 'PASSWORD', 'PATTERN'] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => {
                        setRecoveryMethod(m);
                        setNewSecret('');
                        setConfirmNewSecret('');
                        setPatternStep('ENTER');
                        setFirstRecoveryPattern('');
                        setForgotError(null);
                      }}
                      className={`py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                        recoveryMethod === m
                          ? 'bg-emerald-600 text-white'
                          : subText
                      }`}
                    >
                      {getAuthMethodLabel(m)}
                    </button>
                  ))}
                </div>

                {recoveryMethod === 'PIN' && (
                  <div className="space-y-2">
                    <input
                      type="password"
                      inputMode="numeric"
                      aria-label="New recovery PIN"
                      maxLength={6}
                      value={newSecret}
                      onChange={(e) => {
                        setNewSecret(e.target.value.replace(/\D/g, ''));
                        setForgotError(null);
                      }}
                      placeholder="New PIN (4–6 digits)"
                      className={`w-full rounded-xl border px-3 py-2 text-sm ${inputStyle}`}
                    />
                    <input
                      type="password"
                      inputMode="numeric"
                      aria-label="Confirm new recovery PIN"
                      maxLength={6}
                      value={confirmNewSecret}
                      onChange={(e) => {
                        setConfirmNewSecret(e.target.value.replace(/\D/g, ''));
                        setForgotError(null);
                      }}
                      placeholder="Confirm new PIN"
                      className={`w-full rounded-xl border px-3 py-2 text-sm ${inputStyle}`}
                    />
                  </div>
                )}

                {recoveryMethod === 'PASSWORD' && (
                  <div className="space-y-2">
                    <input
                      type="password"
                      aria-label="New recovery password"
                      value={newSecret}
                      onChange={(e) => {
                        setNewSecret(e.target.value);
                        setForgotError(null);
                      }}
                      placeholder="New password (4+ characters)"
                      className={`w-full rounded-xl border px-3 py-2 text-sm ${inputStyle}`}
                    />
                    <input
                      type="password"
                      aria-label="Confirm new recovery password"
                      value={confirmNewSecret}
                      onChange={(e) => {
                        setConfirmNewSecret(e.target.value);
                        setForgotError(null);
                      }}
                      placeholder="Confirm new password"
                      className={`w-full rounded-xl border px-3 py-2 text-sm ${inputStyle}`}
                    />
                  </div>
                )}

                {recoveryMethod === 'PATTERN' && (
                  <div className="space-y-1.5 text-center">
                    <p className={`text-xs font-medium ${subText}`}>
                      {patternStep === 'ENTER'
                        ? 'Draw your new pattern (4+ dots)'
                        : 'Draw again to confirm'}
                    </p>
                    <PatternPad
                      dark={dark}
                      actionLabel={patternStep === 'ENTER' ? 'Next' : 'Save Pattern'}
                      onComplete={async (nodes) => {
                        const serialized = serializePattern(nodes);
                        if (patternStep === 'ENTER') {
                          setFirstRecoveryPattern(serialized);
                          setPatternStep('CONFIRM');
                          setForgotError(null);
                        } else if (serialized !== firstRecoveryPattern) {
                          setForgotError('Patterns did not match. Draw again.');
                          setPatternStep('ENTER');
                          setFirstRecoveryPattern('');
                        } else {
                          await onResetCredential('PATTERN', serialized);
                          setForgotOpen(false);
                          setAnswer1('');
                          setAnswer2('');
                          setAnswerVerified(false);
                          finishUnlockWithBurst();
                        }
                      }}
                    />
                  </div>
                )}
              </div>
            )}

            {forgotError && (
              <p className="text-xs text-rose-500 font-medium">{forgotError}</p>
            )}

            {(!answerVerified || recoveryMethod !== 'PATTERN') && (
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setForgotOpen(false)}
                  className="px-3 py-2 rounded-xl text-xs font-medium text-slate-500 hover:bg-slate-200/40 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={isLockedOut && !answerVerified}
                  onClick={
                    answerVerified ? handleSaveRecoveredCredential : handleVerifyRecoveryAnswers
                  }
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white text-xs font-semibold cursor-pointer"
                >
                  {answerVerified ? `Save ${getAuthMethodLabel(recoveryMethod)}` : 'Verify Answers'}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
