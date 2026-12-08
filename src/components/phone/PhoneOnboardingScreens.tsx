import { useState } from 'react';
import { CheckCircle2, Fingerprint, Lock, Shield, WifiOff } from 'lucide-react';
import {
  SECURITY_QUESTIONS,
  hasRequiredPermissions,
  type BiometricHardwareState,
  type PermissionState,
} from '../../safelock/engine';
import { NumberPad, PinDots } from './PinPad';

interface WelcomeProps {
  dark: boolean;
  onContinue: () => void;
}

export function PhoneWelcomeScreen({ dark, onContinue }: WelcomeProps) {
  const cardBg = dark ? 'bg-slate-800/80 border-slate-700/80' : 'bg-slate-50 border-slate-200/90';
  const subText = dark ? 'text-slate-300' : 'text-slate-600';

  return (
    <div className="flex flex-col justify-between h-full px-5 py-5 overflow-y-auto">
      <div className="space-y-4">
        <div className="pt-2">
          <div className="w-12 h-12 rounded-2xl bg-blue-700 text-white flex items-center justify-center mb-3.5">
            <Shield size={26} />
          </div>
          <h2 className="text-xl font-bold tracking-tight">Welcome to SafeLock</h2>
          <p className={`text-sm mt-1.5 leading-relaxed ${subText}`}>
            Lock selected apps on your phone using a PBKDF2-hashed PIN and strong fingerprint unlock.
          </p>
        </div>

        <div className="space-y-2.5 pt-1">
          <div className={`p-3.5 rounded-2xl border flex gap-3 items-start ${cardBg}`}>
            <Lock size={18} className="text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold">Why permissions are needed</p>
              <p className={`text-xs mt-0.5 leading-relaxed ${subText}`}>
                Usage Access detects when a protected app opens; Display Over Other Apps shows the lock screen immediately.
              </p>
            </div>
          </div>

          <div className={`p-3.5 rounded-2xl border flex gap-3 items-start ${cardBg}`}>
            <Fingerprint size={18} className="text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold">Biometric + PIN security</p>
              <p className={`text-xs mt-0.5 leading-relaxed ${subText}`}>
                Secrets are stored only as salted PBKDF2 hashes with a 30-second block after 5 wrong attempts.
              </p>
            </div>
          </div>

          <div className={`p-3.5 rounded-2xl border flex gap-3 items-start ${cardBg}`}>
            <WifiOff size={18} className="text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold">Completely offline</p>
              <p className={`text-xs mt-0.5 leading-relaxed ${subText}`}>
                Zero internet permission, zero analytics, and cloud backup disabled.
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="pt-4">
        <button
          type="button"
          onClick={onContinue}
          className="w-full min-h-[48px] rounded-2xl bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold transition-colors cursor-pointer"
        >
          Get Started
        </button>
      </div>
    </div>
  );
}

interface PinSetupProps {
  dark: boolean;
  biometricHardware: BiometricHardwareState;
  onOpenEnrollSettings: () => void;
  onComplete: (pin: string, question: string, answer: string, enableFingerprint: boolean) => void;
}

type SetupStep = 'ENTER' | 'CONFIRM' | 'QUESTION' | 'FINGERPRINT';

export function PhonePinSetupScreen({
  dark,
  biometricHardware,
  onOpenEnrollSettings,
  onComplete,
}: PinSetupProps) {
  const [step, setStep] = useState<SetupStep>('ENTER');
  const [firstPin, setFirstPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [shakeKey, setShakeKey] = useState(0);
  const [question, setQuestion] = useState(SECURITY_QUESTIONS[0]);
  const [answer, setAnswer] = useState('');

  const subText = dark ? 'text-slate-300' : 'text-slate-600';
  const inputStyle = dark
    ? 'bg-slate-800 border-slate-700 text-slate-50 placeholder:text-slate-400'
    : 'bg-white border-slate-300 text-slate-900 placeholder:text-slate-400';

  const triggerError = (msg: string) => {
    setError(msg);
    setShakeKey((k) => k + 1);
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate?.([40, 30, 60]);
    }
  };

  const handleDigit = (digit: string) => {
    setError(null);
    if (step === 'ENTER') {
      if (firstPin.length < 6) setFirstPin((prev) => prev + digit);
    } else if (step === 'CONFIRM') {
      if (confirmPin.length < firstPin.length) {
        const next = confirmPin + digit;
        setConfirmPin(next);
        if (next.length === firstPin.length) {
          if (next === firstPin) {
            setStep('QUESTION');
          } else {
            setConfirmPin('');
            triggerError('PINs do not match. Try again.');
          }
        }
      }
    }
  };

  const handleBackspace = () => {
    setError(null);
    if (step === 'ENTER') setFirstPin((p) => p.slice(0, -1));
    if (step === 'CONFIRM') setConfirmPin((p) => p.slice(0, -1));
  };

  if (step === 'ENTER' || step === 'CONFIRM') {
    const isConfirm = step === 'CONFIRM';
    return (
      <div className="flex flex-col justify-between h-full px-5 py-5 overflow-y-auto">
        <div className="text-center pt-1">
          <h2 className="text-lg font-bold tracking-tight">
            {isConfirm ? 'Confirm your PIN' : 'Create a 4–6 digit PIN'}
          </h2>
          <p className={`text-xs mt-1 ${subText}`}>
            {isConfirm ? 'Re-enter your PIN to confirm.' : 'Choose 4 to 6 digits to lock apps.'}
          </p>
          <div className="mt-4">
            <PinDots
              enteredCount={isConfirm ? confirmPin.length : firstPin.length}
              maxDigits={isConfirm ? firstPin.length : 6}
              isError={Boolean(error)}
              shakeKey={shakeKey}
              dark={dark}
            />
          </div>
          <p className="text-xs text-red-600 dark:text-red-400 min-h-[18px] mt-1">
            {error ?? ''}
          </p>
        </div>

        <NumberPad
          disabled={false}
          showFingerprint={false}
          onDigit={handleDigit}
          onBackspace={handleBackspace}
          onFingerprintClick={() => {}}
          dark={dark}
          compact
        />

        <div className="pt-2">
          {!isConfirm ? (
            <button
              type="button"
              disabled={firstPin.length < 4}
              onClick={() => {
                if (firstPin.length >= 4 && firstPin.length <= 6) {
                  setStep('CONFIRM');
                  setError(null);
                } else {
                  triggerError('Enter 4 to 6 digits.');
                }
              }}
              className="w-full min-h-[46px] rounded-2xl bg-blue-700 hover:bg-blue-800 disabled:opacity-40 text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              Continue ({firstPin.length} digits)
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setFirstPin('');
                setConfirmPin('');
                setError(null);
                setStep('ENTER');
              }}
              className={`w-full min-h-[46px] rounded-2xl border text-sm font-semibold transition-colors cursor-pointer ${
                dark
                  ? 'border-slate-700 text-slate-200 hover:bg-slate-800'
                  : 'border-slate-300 text-slate-700 hover:bg-slate-100'
              }`}
            >
              Start Over
            </button>
          )}
        </div>
      </div>
    );
  }

  if (step === 'QUESTION') {
    return (
      <div className="flex flex-col justify-between h-full px-5 py-5 overflow-y-auto">
        <div className="space-y-4 pt-2">
          <div>
            <h2 className="text-lg font-bold tracking-tight">Security recovery question</h2>
            <p className={`text-xs mt-1 leading-relaxed ${subText}`}>
              Used only if you forget your PIN. Stored locally as a salted PBKDF2 hash.
            </p>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="setup-security-question" className="block text-xs font-semibold">
              Security question
            </label>
            <select
              id="setup-security-question"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              className={`w-full rounded-xl border px-3 py-2.5 text-sm ${inputStyle}`}
            >
              {SECURITY_QUESTIONS.map((q) => (
                <option key={q} value={q}>
                  {q}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="setup-security-answer" className="block text-xs font-semibold">
              Your answer
            </label>
            <input
              id="setup-security-answer"
              type="text"
              value={answer}
              onChange={(e) => {
                setAnswer(e.target.value);
                setError(null);
              }}
              placeholder="Enter memorable answer"
              className={`w-full rounded-xl border px-3 py-2.5 text-sm ${inputStyle}`}
            />
            {error && <p className="text-xs text-red-600 dark:text-red-400">{error}</p>}
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            if (answer.trim().length < 2) {
              setError('Enter an answer of at least 2 characters.');
              return;
            }
            if (biometricHardware === 'NO_HARDWARE') {
              onComplete(firstPin, question, answer, false);
            } else {
              setStep('FINGERPRINT');
            }
          }}
          className="w-full min-h-[48px] rounded-2xl bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold transition-colors cursor-pointer"
        >
          Continue
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col justify-between h-full px-5 py-6 overflow-y-auto">
      <div className="text-center space-y-3 pt-8">
        <div className="w-16 h-16 rounded-full bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300 flex items-center justify-center mx-auto">
          <Fingerprint size={34} />
        </div>
        <h2 className="text-lg font-bold tracking-tight">Enable fingerprint unlock?</h2>
        <p className={`text-sm leading-relaxed ${subText}`}>
          {biometricHardware === 'AVAILABLE'
            ? 'Unlock protected apps with a single touch using Android BiometricPrompt. Your PIN remains available anytime.'
            : 'No fingerprint is enrolled on this phone yet. Open Android security settings to register one, or continue with PIN only.'}
        </p>
      </div>

      <div className="space-y-2.5">
        {biometricHardware === 'AVAILABLE' ? (
          <button
            type="button"
            onClick={() => onComplete(firstPin, question, answer, true)}
            className="w-full min-h-[48px] rounded-2xl bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold transition-colors cursor-pointer"
          >
            Enable Fingerprint
          </button>
        ) : (
          <button
            type="button"
            onClick={onOpenEnrollSettings}
            className="w-full min-h-[48px] rounded-2xl bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold transition-colors cursor-pointer"
          >
            Open Fingerprint Settings
          </button>
        )}
        <button
          type="button"
          onClick={() => onComplete(firstPin, question, answer, false)}
          className={`w-full min-h-[46px] rounded-2xl border text-sm font-semibold transition-colors cursor-pointer ${
            dark
              ? 'border-slate-700 text-slate-200 hover:bg-slate-800'
              : 'border-slate-300 text-slate-700 hover:bg-slate-100'
          }`}
        >
          Use PIN Only
        </button>
      </div>
    </div>
  );
}

interface PermissionsProps {
  dark: boolean;
  permissions: PermissionState;
  isOnboarding: boolean;
  onGrantPermission: (key: keyof PermissionState) => void;
  onContinue: () => void;
}

export function PhonePermissionsScreen({
  dark,
  permissions,
  isOnboarding,
  onGrantPermission,
  onContinue,
}: PermissionsProps) {
  const cardBg = dark ? 'bg-slate-800/80 border-slate-700/80' : 'bg-slate-50 border-slate-200/90';
  const subText = dark ? 'text-slate-300' : 'text-slate-600';
  const ready = hasRequiredPermissions(permissions);

  const items: Array<{
    key: keyof PermissionState;
    title: string;
    reason: string;
    granted: boolean;
  }> = [
    {
      key: 'usageAccess',
      title: 'Usage Access',
      reason: 'Detects when a locked app comes to the foreground.',
      granted: permissions.usageAccess,
    },
    {
      key: 'overlay',
      title: 'Display Over Other Apps',
      reason: 'Launches the lock screen above protected apps on Android 10+.',
      granted: permissions.overlay,
    },
    {
      key: 'notifications',
      title: 'Notifications',
      reason: 'Shows the persistent "Protection active" foreground status.',
      granted: permissions.notifications,
    },
    {
      key: 'batteryOptimizationIgnored',
      title: 'Ignore Battery Optimisation',
      reason: 'Keeps background protection reliable when the phone is idle.',
      granted: permissions.batteryOptimizationIgnored,
    },
  ];

  return (
    <div className="flex flex-col justify-between h-full px-5 py-5 overflow-y-auto">
      <div className="space-y-3">
        <div>
          <h2 className="text-lg font-bold tracking-tight">System Permissions</h2>
          <p className={`text-xs mt-1 leading-relaxed ${subText}`}>
            Grant each Android permission below. Live ticks update automatically on return.
          </p>
        </div>

        <div className="space-y-2.5">
          {items.map((item) => (
            <div
              key={item.key}
              className={`p-3.5 rounded-2xl border flex items-center gap-3 ${cardBg}`}
            >
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold">{item.title}</p>
                <p className={`text-xs mt-0.5 leading-snug ${subText}`}>{item.reason}</p>
              </div>
              {item.granted ? (
                <div
                  className="flex items-center gap-1 text-blue-700 dark:text-blue-400 shrink-0"
                  aria-label={`${item.title} granted`}
                >
                  <CheckCircle2 size={22} />
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => onGrantPermission(item.key)}
                  aria-label={`Grant ${item.title}`}
                  className="px-3.5 min-h-[40px] rounded-xl bg-blue-100 dark:bg-blue-950 text-blue-800 dark:text-blue-200 hover:bg-blue-200 dark:hover:bg-blue-900 text-xs font-semibold shrink-0 transition-colors cursor-pointer"
                >
                  Grant
                </button>
              )}
            </div>
          ))}
        </div>
      </div>

      <div className="pt-4">
        <button
          type="button"
          disabled={isOnboarding && !ready}
          onClick={onContinue}
          className="w-full min-h-[48px] rounded-2xl bg-blue-700 hover:bg-blue-800 disabled:opacity-40 text-white text-sm font-semibold transition-colors cursor-pointer"
        >
          {isOnboarding ? (ready ? 'Finish Setup' : 'Grant Required Permissions') : 'Back to Home'}
        </button>
      </div>
    </div>
  );
}
