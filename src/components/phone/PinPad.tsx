import { Delete, Fingerprint } from 'lucide-react';

interface PinDotsProps {
  enteredCount: number;
  maxDigits: number;
  isError: boolean;
  shakeKey: number;
  dark: boolean;
}

export function PinDots({ enteredCount, maxDigits, isError, shakeKey, dark }: PinDotsProps) {
  return (
    <div
      key={shakeKey}
      className={`flex items-center justify-center gap-3.5 py-2 ${
        shakeKey > 0 ? 'animate-pin-shake' : ''
      }`}
      aria-label={`${enteredCount} of ${maxDigits} PIN digits entered`}
    >
      {Array.from({ length: maxDigits }).map((_, idx) => {
        const filled = idx < enteredCount;
        const dotClass = isError
          ? 'bg-red-600 border-red-600'
          : filled
          ? dark
            ? 'bg-blue-400 border-blue-400 scale-110'
            : 'bg-blue-700 border-blue-700 scale-110'
          : dark
          ? 'bg-slate-800 border-slate-600'
          : 'bg-slate-100 border-slate-300';

        return (
          <span
            key={idx}
            className={`w-3.5 h-3.5 rounded-full border-2 transition-transform duration-150 ${dotClass}`}
          />
        );
      })}
    </div>
  );
}

interface NumberPadProps {
  disabled: boolean;
  showFingerprint: boolean;
  onDigit: (digit: string) => void;
  onBackspace: () => void;
  onFingerprintClick: () => void;
  dark: boolean;
  compact?: boolean;
}

export function NumberPad({
  disabled,
  showFingerprint,
  onDigit,
  onBackspace,
  onFingerprintClick,
  dark,
  compact = false,
}: NumberPadProps) {
  const digits = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];
  const btnSize = compact ? 'w-14 h-14 text-lg' : 'w-16 h-16 text-xl';
  const digitStyle = dark
    ? 'bg-slate-800 text-slate-50 hover:bg-slate-700 active:scale-95 disabled:opacity-35'
    : 'bg-slate-100 text-slate-900 hover:bg-slate-200 active:scale-95 disabled:opacity-35';
  const actionStyle = dark
    ? 'bg-blue-950/70 text-blue-300 hover:bg-blue-900/80 active:scale-95 disabled:opacity-35'
    : 'bg-blue-50 text-blue-800 hover:bg-blue-100 active:scale-95 disabled:opacity-35';

  return (
    <div className={`grid grid-cols-3 ${compact ? 'gap-2.5' : 'gap-3.5'} mx-auto w-fit`}>
      {digits.map((digit) => (
        <button
          key={digit}
          type="button"
          disabled={disabled}
          onClick={() => onDigit(digit)}
          aria-label={`PIN digit ${digit}`}
          className={`${btnSize} rounded-full font-semibold tabular-nums flex items-center justify-center transition-all duration-150 focus-visible:outline-2 focus-visible:outline-blue-600 ${digitStyle}`}
        >
          {digit}
        </button>
      ))}

      {showFingerprint ? (
        <button
          type="button"
          disabled={disabled}
          onClick={onFingerprintClick}
          aria-label="Unlock with fingerprint"
          className={`${btnSize} rounded-full flex items-center justify-center transition-all duration-150 focus-visible:outline-2 focus-visible:outline-blue-600 ${actionStyle}`}
        >
          <Fingerprint size={24} />
        </button>
      ) : (
        <div className={btnSize} aria-hidden="true" />
      )}

      <button
        type="button"
        disabled={disabled}
        onClick={() => onDigit('0')}
        aria-label="PIN digit 0"
        className={`${btnSize} rounded-full font-semibold tabular-nums flex items-center justify-center transition-all duration-150 focus-visible:outline-2 focus-visible:outline-blue-600 ${digitStyle}`}
      >
        0
      </button>

      <button
        type="button"
        disabled={disabled}
        onClick={onBackspace}
        aria-label="Delete last digit"
        className={`${btnSize} rounded-full flex items-center justify-center transition-all duration-150 focus-visible:outline-2 focus-visible:outline-blue-600 ${actionStyle}`}
      >
        <Delete size={21} />
      </button>
    </div>
  );
}
