import { useState } from 'react';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  Fingerprint,
  Globe,
  KeyRound,
  ScanFace,
  Shield,
  ShieldCheck,
  Trash2,
  WifiOff,
} from 'lucide-react';
import {
  SECURITY_QUESTIONS,
  hasRequiredPermissions,
  serializePattern,
  validatePasswordFormat,
  type AuthMethod,
  type BiometricHardwareState,
  type PermissionState,
} from '../../safelock/engine';
import { PatternPad } from './PatternPad';
import { NumberPad, PinDots } from './PinPad';

interface WelcomeProps {
  dark: boolean;
  onContinue: () => void;
}

export function PhoneWelcomeScreen({ dark, onContinue }: WelcomeProps) {
  const cardBg = dark
    ? 'bg-slate-900/75 border-slate-700/70 backdrop-blur-sm'
    : 'bg-white/90 border-slate-200/90 shadow-xs';
  const subText = dark ? 'text-slate-300' : 'text-slate-600';

  return (
    <div className="flex flex-col justify-between h-full px-5 py-5 overflow-y-auto vault-grid-bg">
      <div className="space-y-4">
        <div className="pt-2 text-center">
          <div className="relative w-16 h-16 mx-auto mb-3.5 flex items-center justify-center">
            <span
              className="absolute inset-0 rounded-2xl bg-emerald-500/25 animate-bio-halo"
              aria-hidden="true"
            />
            <div className="relative w-14 h-14 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white flex items-center justify-center shadow-lg shadow-emerald-500/25 ring-1 ring-white/20">
              <Shield size={28} />
            </div>
          </div>
          <h2 className="text-xl font-extrabold tracking-tight">SafeLock Vault</h2>
          <p className={`text-xs mt-1.5 leading-relaxed max-w-[260px] mx-auto ${subText}`}>
            Lock apps, matching websites, and uninstall actions with Fingerprint, Face, PIN, Password, or Pattern.
          </p>
        </div>

        <div className="space-y-2.5 pt-1">
          <div className={`p-3 rounded-2xl border flex gap-3 items-start ${cardBg}`}>
            <Fingerprint size={18} className="text-emerald-500 shrink-0 mt-0.5" />
            <div>
              <p className="text-xs font-bold">Multi-mode unlock + Face</p>
              <p className={`text-[11px] mt-0.5 leading-relaxed ${subText}`}>
                Fingerprint, optional Face unlock, plus your choice of 4–6 digit PIN, Password, or 3×3 Pattern.
              </p>
            </div>
          </div>

          <div className={`p-3 rounded-2xl border flex gap-3 items-start ${cardBg}`}>
            <Globe size={18} className="text-sky-500 shrink-0 mt-0.5" />
            <div>
              <p className="text-xs font-bold">Blocks locked app websites</p>
              <p className={`text-[11px] mt-0.5 leading-relaxed ${subText}`}>
                Lock Instagram and block instagram.com inside Chrome &amp; Google Search offline.
              </p>
            </div>
          </div>

          <div className={`p-3 rounded-2xl border flex gap-3 items-start ${cardBg}`}>
            <Trash2 size={18} className="text-amber-500 shrink-0 mt-0.5" />
            <div>
              <p className="text-xs font-bold">Uninstall guard (installs free)</p>
              <p className={`text-[11px] mt-0.5 leading-relaxed ${subText}`}>
                Deleting any app needs Fingerprint or PIN. Installing new apps is never blocked.
              </p>
            </div>
          </div>

          <div className={`p-3 rounded-2xl border flex gap-3 items-start ${cardBg}`}>
            <WifiOff size={18} className="text-emerald-500 shrink-0 mt-0.5" />
            <div>
              <p className="text-xs font-bold">100% offline &amp; emergency recovery</p>
              <p className={`text-[11px] mt-0.5 leading-relaxed ${subText}`}>
                Zero internet permission. Two recovery questions let you reset a forgotten PIN safely.
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="pt-4">
        <button
          type="button"
          onClick={onContinue}
          className="w-full min-h-[48px] rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-sm font-bold shadow-md shadow-emerald-600/20 transition-all cursor-pointer"
        >
          Set Up SafeLock
        </button>
      </div>
    </div>
  );
}

interface PinSetupProps {
  dark: boolean;
  biometricHardware: BiometricHardwareState;
  onOpenEnrollSettings: () => void;
  onComplete: (params: {
    authMethod: AuthMethod;
    secret: string;
    pinLength: number;
    question1: string;
    answer1: string;
    question2: string;
    answer2: string;
    enableFingerprint: boolean;
    enableFace: boolean;
  }) => void;
}

type SetupStep = 'METHOD' | 'ENTER' | 'CONFIRM' | 'QUESTIONS' | 'BIOMETRICS';

export function PhonePinSetupScreen({
  dark,
  biometricHardware,
  onOpenEnrollSettings,
  onComplete,
}: PinSetupProps) {
  const [step, setStep] = useState<SetupStep>('METHOD');
  const [authMethod, setAuthMethod] = useState<AuthMethod>('PIN');
  const [firstSecret, setFirstSecret] = useState('');
  const [confirmSecret, setConfirmSecret] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [shakeKey, setShakeKey] = useState(0);

  const [question1, setQuestion1] = useState(SECURITY_QUESTIONS[0]);
  const [answer1, setAnswer1] = useState('');
  const [question2, setQuestion2] = useState(SECURITY_QUESTIONS[1]);
  const [answer2, setAnswer2] = useState('');
  const [enableFp, setEnableFp] = useState(true);
  const [enableFace, setEnableFace] = useState(true);

  const subText = dark ? 'text-slate-300' : 'text-slate-600';
  const cardBg = dark ? 'bg-slate-900/75 border-slate-700/70' : 'bg-white border-slate-200';
  const inputStyle = dark
    ? 'bg-slate-900 border-slate-700 text-slate-50 placeholder:text-slate-400'
    : 'bg-white border-slate-300 text-slate-900 placeholder:text-slate-400';

  const triggerError = (msg: string) => {
    setError(msg);
    setShakeKey((k) => k + 1);
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate?.([40, 30, 60]);
    }
  };

  if (step === 'METHOD') {
    const methods: Array<{ id: AuthMethod; title: string; desc: string }> = [
      { id: 'PIN', title: '4–6 Digit PIN', desc: 'Fast numeric unlock with glowing keypad.' },
      { id: 'PASSWORD', title: 'Password', desc: 'Alphanumeric passphrase (4–64 chars).' },
      { id: 'PATTERN', title: '3×3 Pattern', desc: 'Connect at least 4 dots on a tactile grid.' },
    ];
    return (
      <div className="flex flex-col justify-between h-full px-5 py-5 overflow-y-auto vault-grid-bg">
        <div className="space-y-4 pt-2">
          <div className="text-center">
            <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 text-emerald-500 flex items-center justify-center mx-auto mb-2.5 border border-emerald-500/30">
              <KeyRound size={22} />
            </div>
            <h2 className="text-lg font-extrabold tracking-tight">Choose Lock Method</h2>
            <p className={`text-xs mt-1 ${subText}`}>
              Used as your primary secret alongside Fingerprint &amp; Face unlock.
            </p>
          </div>

          <div className="space-y-2.5">
            {methods.map((m) => {
              const selected = authMethod === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setAuthMethod(m.id)}
                  className={`w-full text-left p-3.5 rounded-2xl border transition-all cursor-pointer ${
                    selected
                      ? 'bg-emerald-500/12 border-emerald-500 ring-1 ring-emerald-500/40'
                      : cardBg
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-bold">{m.title}</p>
                    <span
                      className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${
                        selected ? 'border-emerald-500 bg-emerald-500' : 'border-slate-500'
                      }`}
                    >
                      {selected && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
                    </span>
                  </div>
                  <p className={`text-[11px] mt-1 ${subText}`}>{m.desc}</p>
                </button>
              );
            })}
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            setFirstSecret('');
            setConfirmSecret('');
            setError(null);
            setStep('ENTER');
          }}
          className="w-full min-h-[48px] rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-sm font-bold cursor-pointer"
        >
          Continue with {authMethod === 'PIN' ? 'PIN' : authMethod === 'PASSWORD' ? 'Password' : 'Pattern'}
        </button>
      </div>
    );
  }

  if (step === 'ENTER' || step === 'CONFIRM') {
    const isConfirm = step === 'CONFIRM';

    if (authMethod === 'PATTERN') {
      return (
        <div className="flex flex-col justify-between h-full px-5 py-5 overflow-y-auto vault-grid-bg">
          <div className="text-center pt-1">
            <h2 className="text-lg font-extrabold tracking-tight">
              {isConfirm ? 'Confirm your pattern' : 'Draw your pattern'}
            </h2>
            <p className={`text-xs mt-1 ${subText}`}>
              {isConfirm ? 'Redraw the exact pattern to confirm.' : 'Connect at least 4 dots.'}
            </p>
            <p className="text-xs text-rose-500 min-h-[18px] mt-1" aria-live="polite">
              {error ?? ''}
            </p>
          </div>

          <PatternPad
            dark={dark}
            isError={Boolean(error)}
            shakeKey={shakeKey}
            actionLabel={isConfirm ? 'Confirm' : 'Next'}
            onComplete={(nodes) => {
              const serialized = serializePattern(nodes);
              if (!isConfirm) {
                setFirstSecret(serialized);
                setError(null);
                setStep('CONFIRM');
              } else if (serialized === firstSecret) {
                setError(null);
                setStep('QUESTIONS');
              } else {
                triggerError('Patterns do not match. Draw again.');
              }
            }}
          />

          <button
            type="button"
            onClick={() => {
              setFirstSecret('');
              setConfirmSecret('');
              setError(null);
              setStep(isConfirm ? 'ENTER' : 'METHOD');
            }}
            className={`w-full min-h-[42px] rounded-2xl border text-xs font-semibold cursor-pointer ${
              dark ? 'border-slate-700 text-slate-200 hover:bg-slate-800' : 'border-slate-300 text-slate-700'
            }`}
          >
            {isConfirm ? 'Redraw Pattern' : 'Change Method'}
          </button>
        </div>
      );
    }

    if (authMethod === 'PASSWORD') {
      return (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!isConfirm) {
              const msg = validatePasswordFormat(firstSecret);
              if (msg) {
                triggerError(msg);
                return;
              }
              setError(null);
              setStep('CONFIRM');
            } else {
              if (confirmSecret !== firstSecret) {
                triggerError('Passwords do not match.');
                return;
              }
              setError(null);
              setStep('QUESTIONS');
            }
          }}
          className="flex flex-col justify-between h-full px-5 py-5 overflow-y-auto vault-grid-bg"
        >
          <div className="space-y-4 pt-4">
            <div className="text-center">
              <h2 className="text-lg font-extrabold tracking-tight">
                {isConfirm ? 'Confirm your password' : 'Create a password'}
              </h2>
              <p className={`text-xs mt-1 ${subText}`}>
                Use 4–64 letters, numbers, or symbols.
              </p>
            </div>

            <div className="space-y-1.5" key={shakeKey}>
              <label htmlFor="setup-password" className="block text-xs font-semibold">
                {isConfirm ? 'Re-enter password' : 'New password'}
              </label>
              <div className={`relative ${shakeKey > 0 ? 'animate-pin-shake' : ''}`}>
                <input
                  id="setup-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={isConfirm ? confirmSecret : firstSecret}
                  aria-invalid={Boolean(error)}
                  onChange={(e) => {
                    if (isConfirm) setConfirmSecret(e.target.value);
                    else setFirstSecret(e.target.value);
                    setError(null);
                  }}
                  placeholder={isConfirm ? 'Confirm password' : 'Enter password'}
                  className={`w-full rounded-xl border px-3 py-2.5 pr-10 text-sm ${inputStyle}`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200 cursor-pointer"
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
              {error && (
                <p className="text-xs text-rose-500" aria-live="polite">
                  {error}
                </p>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <button
              type="submit"
              className="w-full min-h-[48px] rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-sm font-bold cursor-pointer"
            >
              {isConfirm ? 'Confirm Password' : 'Continue'}
            </button>
            <button
              type="button"
              onClick={() => {
                setError(null);
                setStep(isConfirm ? 'ENTER' : 'METHOD');
              }}
              className={`w-full min-h-[40px] rounded-xl text-xs font-semibold cursor-pointer ${subText}`}
            >
              Back
            </button>
          </div>
        </form>
      );
    }

    const handleDigit = (digit: string) => {
      setError(null);
      if (!isConfirm) {
        if (firstSecret.length < 6) setFirstSecret((prev) => prev + digit);
      } else if (confirmSecret.length < firstSecret.length) {
        const next = confirmSecret + digit;
        setConfirmSecret(next);
        if (next.length === firstSecret.length) {
          if (next === firstSecret) {
            setStep('QUESTIONS');
          } else {
            setConfirmSecret('');
            triggerError('PINs do not match. Try again.');
          }
        }
      }
    };

    return (
      <div className="flex flex-col justify-between h-full px-5 py-4 overflow-y-auto vault-grid-bg">
        <div className="text-center pt-1">
          <h2 className="text-lg font-extrabold tracking-tight">
            {isConfirm ? 'Confirm your PIN' : 'Create a 4–6 digit PIN'}
          </h2>
          <p className={`text-xs mt-1 ${subText}`}>
            {isConfirm ? 'Re-enter your PIN to confirm.' : 'Choose 4 to 6 digits to lock apps.'}
          </p>
          <div className="mt-3">
            <PinDots
              enteredCount={isConfirm ? confirmSecret.length : firstSecret.length}
              maxDigits={isConfirm ? firstSecret.length : 6}
              isError={Boolean(error)}
              shakeKey={shakeKey}
              dark={dark}
            />
          </div>
          <p className="text-xs text-rose-500 min-h-[18px] mt-1" aria-live="polite">
            {error ?? ''}
          </p>
        </div>

        <NumberPad
          disabled={false}
          showBiometric={false}
          onDigit={handleDigit}
          onBackspace={() => {
            setError(null);
            if (!isConfirm) setFirstSecret((p) => p.slice(0, -1));
            else setConfirmSecret((p) => p.slice(0, -1));
          }}
          onBiometricClick={() => {}}
          dark={dark}
          compact
        />

        <div className="space-y-1.5 pt-1">
          {!isConfirm ? (
            <>
              <button
                type="button"
                disabled={firstSecret.length < 4}
                onClick={() => {
                  if (firstSecret.length >= 4 && firstSecret.length <= 6) {
                    setStep('CONFIRM');
                    setError(null);
                  } else {
                    triggerError('Enter 4 to 6 digits.');
                  }
                }}
                className="w-full min-h-[44px] rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 disabled:opacity-40 text-white text-sm font-bold cursor-pointer"
              >
                Continue ({firstSecret.length} digits)
              </button>
              <button
                type="button"
                onClick={() => setStep('METHOD')}
                className={`w-full py-1 text-[11px] font-semibold cursor-pointer ${subText}`}
              >
                Switch to Password or Pattern
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => {
                setFirstSecret('');
                setConfirmSecret('');
                setError(null);
                setStep('ENTER');
              }}
              className={`w-full min-h-[44px] rounded-2xl border text-xs font-semibold cursor-pointer ${
                dark ? 'border-slate-700 text-slate-200 hover:bg-slate-800' : 'border-slate-300 text-slate-700'
              }`}
            >
              Start Over
            </button>
          )}
        </div>
      </div>
    );
  }

  if (step === 'QUESTIONS') {
    return (
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (answer1.trim().length < 2 || answer2.trim().length < 2) {
            triggerError('Enter answers of at least 2 characters for both questions.');
            return;
          }
          if (question1 === question2) {
            triggerError('Choose two different recovery questions.');
            return;
          }
          setError(null);
          if (biometricHardware === 'NO_HARDWARE') {
            onComplete({
              authMethod,
              secret: firstSecret,
              pinLength: authMethod === 'PIN' ? firstSecret.length : 4,
              question1,
              answer1,
              question2,
              answer2,
              enableFingerprint: false,
              enableFace: false,
            });
          } else {
            setStep('BIOMETRICS');
          }
        }}
        className="flex flex-col justify-between h-full px-5 py-4 overflow-y-auto vault-grid-bg"
      >
        <div className="space-y-3 pt-1">
          <div>
            <h2 className="text-base font-extrabold tracking-tight">Emergency recovery questions</h2>
            <p className={`text-[11px] mt-0.5 leading-relaxed ${subText}`}>
              If you forget your {authMethod.toLowerCase()}, answer both questions to unlock and set a new one. Stored only as PBKDF2 hashes.
            </p>
          </div>

          <div className="space-y-1">
            <label htmlFor="setup-q1" className="block text-[11px] font-semibold">
              Question 1 (e.g., old school)
            </label>
            <select
              id="setup-q1"
              value={question1}
              onChange={(e) => setQuestion1(e.target.value)}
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
              aria-label="Recovery answer 1"
              autoCorrect="off"
              spellCheck={false}
              value={answer1}
              onChange={(e) => {
                setAnswer1(e.target.value);
                setError(null);
              }}
              placeholder="Answer 1"
              className={`w-full rounded-xl border px-3 py-2 text-xs ${inputStyle}`}
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="setup-q2" className="block text-[11px] font-semibold">
              Question 2 (e.g., friend&apos;s name)
            </label>
            <select
              id="setup-q2"
              value={question2}
              onChange={(e) => setQuestion2(e.target.value)}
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
              aria-label="Recovery answer 2"
              autoCorrect="off"
              spellCheck={false}
              value={answer2}
              onChange={(e) => {
                setAnswer2(e.target.value);
                setError(null);
              }}
              placeholder="Answer 2"
              className={`w-full rounded-xl border px-3 py-2 text-xs ${inputStyle}`}
            />
          </div>

          {error && (
            <p className="text-xs text-rose-500" aria-live="polite">
              {error}
            </p>
          )}
        </div>

        <button
          type="submit"
          className="w-full min-h-[46px] mt-3 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-sm font-bold cursor-pointer shrink-0"
        >
          Save Recovery &amp; Continue
        </button>
      </form>
    );
  }

  return (
    <div className="flex flex-col justify-between h-full px-5 py-5 overflow-y-auto vault-grid-bg">
      <div className="text-center space-y-3 pt-4">
        <div className="relative w-16 h-16 mx-auto flex items-center justify-center">
          <span className="absolute inset-0 rounded-full bg-emerald-500/20 animate-bio-halo" />
          <div className="relative w-14 h-14 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/40 flex items-center justify-center">
            <Fingerprint size={30} />
          </div>
        </div>
        <h2 className="text-lg font-extrabold tracking-tight">Enable Biometrics</h2>
        <p className={`text-xs leading-relaxed ${subText}`}>
          {biometricHardware === 'AVAILABLE'
            ? 'Fingerprint is prioritized for instant unlocks and app uninstall checks. You can also turn on Face unlock.'
            : 'No biometric enrolled on this phone yet. Open Android security settings to enroll one or skip.'}
        </p>

        {biometricHardware === 'AVAILABLE' && (
          <div className="space-y-2 text-left pt-2">
            <label className={`p-3 rounded-2xl border flex items-center justify-between gap-2 cursor-pointer ${cardBg}`}>
              <div className="flex items-center gap-2.5">
                <Fingerprint size={18} className="text-emerald-500" />
                <div>
                  <p className="text-xs font-bold">Fingerprint Unlock</p>
                  <p className={`text-[10px] ${subText}`}>BIOMETRIC_STRONG · Recommended</p>
                </div>
              </div>
              <input
                type="checkbox"
                checked={enableFp}
                onChange={(e) => setEnableFp(e.target.checked)}
                className="accent-emerald-500 w-4 h-4"
              />
            </label>

            <label className={`p-3 rounded-2xl border flex items-center justify-between gap-2 cursor-pointer ${cardBg}`}>
              <div className="flex items-center gap-2.5">
                <ScanFace size={18} className="text-sky-500" />
                <div>
                  <p className="text-xs font-bold">Face Unlock (incl. Class 2)</p>
                  <p className={`text-[10px] ${subText}`}>Optional convenience fallback</p>
                </div>
              </div>
              <input
                type="checkbox"
                checked={enableFace}
                onChange={(e) => setEnableFace(e.target.checked)}
                className="accent-emerald-500 w-4 h-4"
              />
            </label>
          </div>
        )}
      </div>

      <div className="space-y-2">
        {biometricHardware === 'AVAILABLE' ? (
          <button
            type="button"
            onClick={() =>
              onComplete({
                authMethod,
                secret: firstSecret,
                pinLength: authMethod === 'PIN' ? firstSecret.length : 4,
                question1,
                answer1,
                question2,
                answer2,
                enableFingerprint: enableFp,
                enableFace: enableFace,
              })
            }
            className="w-full min-h-[48px] rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-sm font-bold cursor-pointer"
          >
            Continue to Permissions
          </button>
        ) : (
          <button
            type="button"
            onClick={onOpenEnrollSettings}
            className="w-full min-h-[48px] rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-bold cursor-pointer"
          >
            Open Biometric Settings
          </button>
        )}
        <button
          type="button"
          onClick={() =>
            onComplete({
              authMethod,
              secret: firstSecret,
              pinLength: authMethod === 'PIN' ? firstSecret.length : 4,
              question1,
              answer1,
              question2,
              answer2,
              enableFingerprint: false,
              enableFace: false,
            })
          }
          className={`w-full min-h-[42px] rounded-2xl border text-xs font-semibold cursor-pointer ${
            dark ? 'border-slate-700 text-slate-200 hover:bg-slate-800' : 'border-slate-300 text-slate-700'
          }`}
        >
          Use {authMethod === 'PIN' ? 'PIN' : authMethod === 'PASSWORD' ? 'Password' : 'Pattern'} Only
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
  const cardBg = dark ? 'bg-slate-900/75 border-slate-700/70' : 'bg-white border-slate-200/90';
  const subText = dark ? 'text-slate-300' : 'text-slate-600';
  const ready = hasRequiredPermissions(permissions);

  const items: Array<{
    key: keyof PermissionState;
    title: string;
    reason: string;
    badge: string;
    granted: boolean;
  }> = [
    {
      key: 'usageAccess',
      title: 'Usage Access',
      reason: 'Detects when a locked app opens in the foreground.',
      badge: 'Required',
      granted: permissions.usageAccess,
    },
    {
      key: 'overlay',
      title: 'Display Over Other Apps',
      reason: 'Shows the lock screen above protected apps on Android 10+.',
      badge: 'Required',
      granted: permissions.overlay,
    },
    {
      key: 'notifications',
      title: 'Notifications',
      reason: 'Keeps protection active in the background.',
      badge: 'Required',
      granted: permissions.notifications,
    },
    {
      key: 'accessibility',
      title: 'Accessibility Service',
      reason: 'Offline website blocking in browsers & uninstall dialog guard only (never blocks installs).',
      badge: 'Recommended',
      granted: permissions.accessibility,
    },
    {
      key: 'deviceAdmin',
      title: 'Device Admin Guard',
      reason: 'Stops anyone from uninstalling SafeLock itself without unlocking first.',
      badge: 'Recommended',
      granted: permissions.deviceAdmin,
    },
    {
      key: 'batteryOptimizationIgnored',
      title: 'Ignore Battery Limits',
      reason: 'Keeps protection reliable when the phone is idle.',
      badge: 'Optional',
      granted: permissions.batteryOptimizationIgnored,
    },
  ];

  return (
    <div className="flex flex-col justify-between h-full px-4 py-4 overflow-y-auto vault-grid-bg">
      <div className="space-y-3">
        <div>
          <h2 className="text-lg font-extrabold tracking-tight flex items-center gap-1.5">
            <ShieldCheck size={18} className="text-emerald-500" />
            <span>System Permissions</span>
          </h2>
          <p className={`text-[11px] mt-0.5 leading-relaxed ${subText}`}>
            Zero internet permission. All checks stay strictly on this device.
          </p>
        </div>

        <div className="space-y-2">
          {items.map((item) => (
            <div
              key={item.key}
              className={`p-3 rounded-2xl border flex items-center gap-2.5 ${cardBg}`}
            >
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5">
                  <p className="text-xs font-bold truncate">{item.title}</p>
                  <span
                    className={`text-[9px] px-1.5 py-0.5 rounded-full font-semibold ${
                      item.badge === 'Required'
                        ? 'bg-emerald-500/15 text-emerald-500'
                        : 'bg-slate-500/15 text-slate-400'
                    }`}
                  >
                    {item.badge}
                  </span>
                </div>
                <p className={`text-[11px] mt-0.5 leading-snug ${subText}`}>{item.reason}</p>
              </div>
              {item.granted ? (
                <div
                  className="text-emerald-500 shrink-0"
                  aria-label={`${item.title} granted`}
                >
                  <CheckCircle2 size={20} />
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => onGrantPermission(item.key)}
                  aria-label={`Grant ${item.title}`}
                  className="px-3 min-h-[34px] rounded-xl bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 hover:bg-emerald-500/25 text-[11px] font-semibold shrink-0 cursor-pointer"
                >
                  Grant
                </button>
              )}
            </div>
          ))}
        </div>
      </div>

      <div className="pt-3 shrink-0">
        <button
          type="button"
          disabled={isOnboarding && !ready}
          onClick={onContinue}
          className="w-full min-h-[46px] rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 disabled:opacity-40 text-white text-sm font-bold cursor-pointer"
        >
          {isOnboarding ? (ready ? 'Activate SafeLock' : 'Grant Required Permissions') : 'Back to Home'}
        </button>
      </div>
    </div>
  );
}
