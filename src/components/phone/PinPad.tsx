import { Delete, Fingerprint, ScanFace } from 'lucide-react';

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
          ? 'bg-rose-500 border-rose-500 shadow-[0_0_12px_rgba(244,63,94,0.45)]'
          : filled
          ? 'bg-emerald-400 border-emerald-400 scale-115 shadow-[0_0_12px_rgba(16,185,129,0.55)]'
          : dark
          ? 'bg-slate-800/80 border-slate-600'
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
  showBiometric: boolean;
  useFaceIcon?: boolean;
  onDigit: (digit: string) => void;
  onBackspace: () => void;
  onBiometricClick: () => void;
  dark: boolean;
  compact?: boolean;
}

export function NumberPad({
  disabled,
  showBiometric,
  useFaceIcon = false,
  onDigit,
  onBackspace,
  onBiometricClick,
  dark,
  compact = false,
}: NumberPadProps) {
  const digits = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];
  const btnSize = compact ? 'w-14 h-14 text-lg' : 'w-16 h-16 text-xl';
  const digitStyle = dark
    ? 'bg-slate-800/85 text-slate-50 border border-slate-700/70 hover:bg-slate-700/90 hover:border-emerald-500/40 active:scale-95 disabled:opacity-35 shadow-sm'
    : 'bg-white text-slate-900 border border-slate-200 hover:bg-slate-100 hover:border-emerald-400 active:scale-95 disabled:opacity-35 shadow-xs';
  const actionStyle = dark
    ? 'bg-emerald-950/70 text-emerald-300 border border-emerald-700/50 hover:bg-emerald-900/70 active:scale-95 disabled:opacity-35'
    : 'bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 active:scale-95 disabled:opacity-35';

  return (
    <div className={`grid grid-cols-3 ${compact ? 'gap-2.5' : 'gap-3.5'} mx-auto w-fit`}>
      {digits.map((digit) => (
        <button
          key={digit}
          type="button"
          disabled={disabled}
          onClick={() => onDigit(digit)}
          aria-label={`PIN digit ${digit}`}
          className={`${btnSize} rounded-full font-semibold tabular-nums flex items-center justify-center transition-all duration-150 focus-visible:outline-2 focus-visible:outline-emerald-400 cursor-pointer ${digitStyle}`}
        >
          {digit}
        </button>
      ))}

      {showBiometric ? (
        <button
          type="button"
          disabled={disabled}
          onClick={onBiometricClick}
          aria-label={useFaceIcon ? 'Unlock with face or fingerprint' : 'Unlock with fingerprint'}
          className={`${btnSize} rounded-full flex items-center justify-center transition-all duration-150 focus-visible:outline-2 focus-visible:outline-emerald-400 cursor-pointer ${actionStyle}`}
        >
          {useFaceIcon ? <ScanFace size={24} /> : <Fingerprint size={24} />}
        </button>
      ) : (
        <div className={btnSize} aria-hidden="true" />
      )}

      <button
        type="button"
        disabled={disabled}
        onClick={() => onDigit('0')}
        aria-label="PIN digit 0"
        className={`${btnSize} rounded-full font-semibold tabular-nums flex items-center justify-center transition-all duration-150 focus-visible:outline-2 focus-visible:outline-emerald-400 cursor-pointer ${digitStyle}`}
      >
        0
      </button>

      <button
        type="button"
        disabled={disabled}
        onClick={onBackspace}
        aria-label="Delete last digit"
        className={`${btnSize} rounded-full flex items-center justify-center transition-all duration-150 focus-visible:outline-2 focus-visible:outline-emerald-400 cursor-pointer ${actionStyle}`}
      >
        <Delete size={21} />
      </button>
    </div>
  );
}
