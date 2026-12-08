import { useEffect, useRef, useState } from 'react';
import { Fingerprint, Shield, X } from 'lucide-react';
import { AppIconBadge } from '../AppIconBadge';
import {
  validatePinFormat,
  type BiometricHardwareState,
  type SimulatedApp,
} from '../../safelock/engine';
import { NumberPad, PinDots } from './PinPad';

interface PhoneLockScreenProps {
  dark: boolean;
  targetApp: SimulatedApp | null; // null = SafeLock self-lock
  pinLength: number;
  fingerprintEnabled: boolean;
  biometricHardware: BiometricHardwareState;
  securityQuestion: string;
  lockoutRemainingSeconds: number;
  failedAttempts: number;
  onVerifyPin: (pin: string) => Promise<boolean>;
  onVerifySecurityAnswer: (answer: string) => Promise<boolean>;
  onResetPin: (newPin: string) => Promise<void>;
  onUnlocked: () => void;
  onBackToPhoneHome: () => void;
}

export function PhoneLockScreen({
  dark,
  targetApp,
  pinLength,
  fingerprintEnabled,
  biometricHardware,
  securityQuestion,
  lockoutRemainingSeconds,
  failedAttempts,
  onVerifyPin,
  onVerifySecurityAnswer,
  onResetPin,
  onUnlocked,
}: PhoneLockScreenProps) {
  const [enteredPin, setEnteredPin] = useState('');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [shakeKey, setShakeKey] = useState(0);
  const [biometricSheetOpen, setBiometricSheetOpen] = useState(false);
  const [biometricSheetMsg, setBiometricSheetMsg] = useState<string | null>(null);
  const [forgotOpen, setForgotOpen] = useState(false);

  // Forgot PIN modal state
  const [answerInput, setAnswerInput] = useState('');
  const [answerVerified, setAnswerVerified] = useState(false);
  const [newPin, setNewPin] = useState('');
  const [confirmNewPin, setConfirmNewPin] = useState('');
  const [forgotError, setForgotError] = useState<string | null>(null);

  const autoPromptedRef = useRef<string | null>(null);
  const isLockedOut = lockoutRemainingSeconds > 0;
  const canUseBiometric =
    fingerprintEnabled && biometricHardware === 'AVAILABLE' && !isLockedOut;

  const targetKey = targetApp?.packageName ?? 'self-lock';

  // Auto-show BiometricPrompt once when lock screen becomes visible; never show two at once
  useEffect(() => {
    setEnteredPin('');
    setStatusMessage(null);
    setForgotOpen(false);
    if (canUseBiometric && autoPromptedRef.current !== targetKey) {
      autoPromptedRef.current = targetKey;
      setBiometricSheetMsg(null);
      setBiometricSheetOpen(true);
    } else if (!canUseBiometric) {
      setBiometricSheetOpen(false);
    }
  }, [targetKey, canUseBiometric]);

  const triggerShake = () => {
    setShakeKey((k) => k + 1);
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate?.([50, 40, 75]);
    }
  };

  const handleDigit = async (digit: string) => {
    if (isLockedOut || biometricSheetOpen) return;
    setStatusMessage(null);
    if (enteredPin.length >= pinLength) return;

    const candidate = enteredPin + digit;
    setEnteredPin(candidate);

    if (candidate.length === pinLength) {
      const ok = await onVerifyPin(candidate);
      if (ok) {
        setEnteredPin('');
        onUnlocked();
      } else {
        setEnteredPin('');
        triggerShake();
        setStatusMessage(
          failedAttempts + 1 >= 5
            ? '5 failed attempts. Locked out for 30 seconds.'
            : `Incorrect PIN (${5 - (failedAttempts + 1)} attempts left)`
        );
      }
    }
  };

  const handleOpenBiometric = () => {
    if (!canUseBiometric || biometricSheetOpen) return;
    setBiometricSheetMsg(null);
    setBiometricSheetOpen(true);
  };

  const handleForgotSubmit = async () => {
    setForgotError(null);
    if (!answerVerified) {
      if (isLockedOut) return;
      const ok = await onVerifySecurityAnswer(answerInput);
      if (ok) {
        setAnswerVerified(true);
        setForgotError(null);
      } else {
        triggerShake();
        setForgotError('Incorrect security answer.');
      }
      return;
    }

    const fmtErr = validatePinFormat(newPin);
    if (fmtErr) {
      setForgotError(fmtErr);
      return;
    }
    if (newPin !== confirmNewPin) {
      setForgotError('New PINs do not match.');
      return;
    }
    await onResetPin(newPin);
    setForgotOpen(false);
    setAnswerInput('');
    setAnswerVerified(false);
    setNewPin('');
    setConfirmNewPin('');
    onUnlocked();
  };

  const subText = dark ? 'text-slate-300' : 'text-slate-600';
  const sheetBg = dark ? 'bg-slate-900 border-slate-700 text-slate-50' : 'bg-white border-slate-200 text-slate-900';
  const inputStyle = dark
    ? 'bg-slate-800 border-slate-700 text-slate-50'
    : 'bg-white border-slate-300 text-slate-900';

  const appTitle = targetApp ? targetApp.label : 'SafeLock';

  return (
    <div className="relative flex flex-col justify-between h-full px-5 py-5 overflow-y-auto">
      <div className="flex flex-col items-center text-center pt-2">
        {targetApp ? (
          <AppIconBadge app={targetApp} size="lg" />
        ) : (
          <div className="w-14 h-14 rounded-2xl bg-blue-700 text-white flex items-center justify-center shadow-xs">
            <Shield size={28} />
          </div>
        )}
        <h2 className="text-lg font-bold tracking-tight mt-3">{appTitle}</h2>
        <p
          className={`text-xs mt-1 tabular-nums ${
            isLockedOut ? 'text-red-600 dark:text-red-400 font-semibold' : subText
          }`}
        >
          {isLockedOut
            ? `Too many attempts. Wait ${lockoutRemainingSeconds}s`
            : targetApp
            ? 'Locked by SafeLock · Enter PIN to open'
            : 'Authenticate to open SafeLock'}
        </p>

        <div className="mt-4">
          <PinDots
            enteredCount={enteredPin.length}
            maxDigits={pinLength}
            isError={Boolean(statusMessage) || isLockedOut}
            shakeKey={shakeKey}
            dark={dark}
          />
        </div>

        <p className="text-xs text-red-600 dark:text-red-400 min-h-[18px] mt-1">
          {statusMessage ?? ''}
        </p>
      </div>

      <NumberPad
        disabled={isLockedOut}
        showFingerprint={fingerprintEnabled && biometricHardware === 'AVAILABLE'}
        onDigit={handleDigit}
        onBackspace={() => setEnteredPin((p) => p.slice(0, -1))}
        onFingerprintClick={handleOpenBiometric}
        dark={dark}
        compact
      />

      <div className="flex items-center justify-center pt-1">
        <button
          type="button"
          onClick={() => {
            setForgotOpen(true);
            setForgotError(null);
            setAnswerVerified(false);
            setAnswerInput('');
          }}
          className="text-xs font-semibold text-blue-700 dark:text-blue-400 hover:underline min-h-[40px] px-3 cursor-pointer"
        >
          Forgot PIN?
        </button>
      </div>

      {/* Android BiometricPrompt Bottom Sheet */}
      {biometricSheetOpen && (
        <div
          className="absolute inset-0 bg-slate-950/55 backdrop-blur-[2px] flex items-end z-20"
          role="dialog"
          aria-modal="true"
          aria-label="Android Biometric Prompt"
        >
          <div className={`w-full rounded-t-3xl border-t p-5 space-y-4 shadow-xl ${sheetBg}`}>
            <div className="w-10 h-1 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto" />
            <div className="text-center space-y-1">
              <p className="text-sm font-bold">Unlock {appTitle}</p>
              <p className={`text-xs ${subText}`}>
                Confirm fingerprint (BIOMETRIC_STRONG)
              </p>
            </div>

            <div className="flex flex-col items-center gap-2 py-2">
              <button
                type="button"
                onClick={() => {
                  setBiometricSheetOpen(false);
                  onUnlocked();
                }}
                aria-label="Touch fingerprint sensor to unlock"
                className="w-16 h-16 rounded-full bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300 hover:bg-blue-200 dark:hover:bg-blue-900 flex items-center justify-center transition-colors cursor-pointer"
              >
                <Fingerprint size={34} />
              </button>
              <p className={`text-xs ${biometricSheetMsg ? 'text-red-600 dark:text-red-400' : subText}`}>
                {biometricSheetMsg ?? 'Tap sensor icon to simulate valid fingerprint'}
              </p>
            </div>

            <div className="flex items-center justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={() => setBiometricSheetOpen(false)}
                className="px-3.5 min-h-[40px] rounded-xl text-xs font-semibold text-blue-700 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/60 cursor-pointer"
              >
                Use PIN
              </button>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    triggerShake();
                    setBiometricSheetMsg('Fingerprint not recognized. Try again.');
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
                    setStatusMessage('Fingerprint temporarily locked by Android. Use your PIN.');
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

      {/* Forgot PIN Modal */}
      {forgotOpen && (
        <div
          className="absolute inset-0 bg-slate-950/60 backdrop-blur-[2px] flex items-center justify-center p-4 z-30"
          role="dialog"
          aria-modal="true"
          aria-label="Forgot PIN recovery"
        >
          <div className={`w-full rounded-2xl border p-4 space-y-3 shadow-xl ${sheetBg}`}>
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold">
                {answerVerified ? 'Set New PIN' : 'Forgot PIN'}
              </h3>
              <button
                type="button"
                aria-label="Close Forgot PIN dialog"
                onClick={() => setForgotOpen(false)}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            {!answerVerified ? (
              <div className="space-y-2.5">
                <p className="text-xs font-medium">{securityQuestion}</p>
                <input
                  type="text"
                  aria-label="Security question answer"
                  disabled={isLockedOut}
                  value={answerInput}
                  onChange={(e) => {
                    setAnswerInput(e.target.value);
                    setForgotError(null);
                  }}
                  placeholder="Enter your recovery answer"
                  className={`w-full rounded-xl border px-3 py-2 text-sm ${inputStyle}`}
                />
                {isLockedOut && (
                  <p className="text-xs text-red-600 dark:text-red-400 tabular-nums">
                    Locked out for {lockoutRemainingSeconds}s
                  </p>
                )}
              </div>
            ) : (
              <div className="space-y-2.5">
                <input
                  type="password"
                  inputMode="numeric"
                  aria-label="New PIN"
                  maxLength={6}
                  value={newPin}
                  onChange={(e) => {
                    setNewPin(e.target.value.replace(/\D/g, ''));
                    setForgotError(null);
                  }}
                  placeholder="New PIN (4–6 digits)"
                  className={`w-full rounded-xl border px-3 py-2 text-sm ${inputStyle}`}
                />
                <input
                  type="password"
                  inputMode="numeric"
                  aria-label="Confirm new PIN"
                  maxLength={6}
                  value={confirmNewPin}
                  onChange={(e) => {
                    setConfirmNewPin(e.target.value.replace(/\D/g, ''));
                    setForgotError(null);
                  }}
                  placeholder="Confirm new PIN"
                  className={`w-full rounded-xl border px-3 py-2 text-sm ${inputStyle}`}
                />
              </div>
            )}

            {forgotError && (
              <p className="text-xs text-red-600 dark:text-red-400">{forgotError}</p>
            )}

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setForgotOpen(false)}
                className="px-3 py-2 rounded-xl text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isLockedOut && !answerVerified}
                onClick={handleForgotSubmit}
                className="px-4 py-2 rounded-xl bg-blue-700 hover:bg-blue-800 disabled:opacity-40 text-white text-xs font-semibold cursor-pointer"
              >
                {answerVerified ? 'Save PIN' : 'Verify Answer'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
