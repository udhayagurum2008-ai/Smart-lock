import { useRef, useState } from 'react';
import { RotateCcw } from 'lucide-react';

interface PatternPadProps {
  disabled?: boolean;
  isError?: boolean;
  shakeKey?: number;
  dark: boolean;
  minDots?: number;
  onComplete: (nodes: number[]) => void;
  actionLabel?: string;
}

const DOT_COORDS: Array<{ id: number; x: number; y: number }> = [
  { id: 0, x: 40, y: 40 },
  { id: 1, x: 110, y: 40 },
  { id: 2, x: 180, y: 40 },
  { id: 3, x: 40, y: 110 },
  { id: 4, x: 110, y: 110 },
  { id: 5, x: 180, y: 110 },
  { id: 6, x: 40, y: 180 },
  { id: 7, x: 110, y: 180 },
  { id: 8, x: 180, y: 180 },
];

export function PatternPad({
  disabled = false,
  isError = false,
  shakeKey = 0,
  dark,
  minDots = 4,
  onComplete,
  actionLabel = 'Confirm Pattern',
}: PatternPadProps) {
  const [selected, setSelected] = useState<number[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const svgRef = useRef<SVGSVGElement | null>(null);

  const findHitNode = (clientX: number, clientY: number): number | null => {
    const svg = svgRef.current;
    if (!svg) return null;
    const rect = svg.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * 220;
    const y = ((clientY - rect.top) / rect.height) * 220;
    for (const dot of DOT_COORDS) {
      const dist = Math.hypot(x - dot.x, y - dot.y);
      if (dist <= 28) return dot.id;
    }
    return null;
  };

  const addNode = (id: number) => {
    setSelected((prev) => (prev.includes(id) ? prev : [...prev, id]));
  };

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (disabled) return;
    const hit = findHitNode(e.clientX, e.clientY);
    if (hit !== null) {
      e.currentTarget.setPointerCapture(e.pointerId);
      setIsDragging(true);
      setSelected([hit]);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!isDragging || disabled) return;
    const hit = findHitNode(e.clientX, e.clientY);
    if (hit !== null) addNode(hit);
  };

  const handlePointerUp = () => {
    if (!isDragging) return;
    setIsDragging(false);
    if (selected.length >= minDots) {
      const result = [...selected];
      setSelected([]);
      onComplete(result);
    }
  };

  const strokeColor = isError ? '#f43f5e' : '#10b981';

  return (
    <div className="flex flex-col items-center gap-2.5 w-full">
      <div
        key={shakeKey}
        className={`rounded-3xl p-2 border select-none touch-none ${
          dark
            ? 'bg-slate-900/75 border-slate-700/70'
            : 'bg-slate-100/90 border-slate-200'
        } ${shakeKey > 0 ? 'animate-pin-shake' : ''}`}
      >
        <svg
          ref={svgRef}
          viewBox="0 0 220 220"
          className="w-[216px] h-[216px] cursor-crosshair"
          role="group"
          aria-label="3 by 3 pattern lock grid"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
        >
          {/* Trail lines */}
          {selected.slice(0, -1).map((fromId, idx) => {
            const toId = selected[idx + 1];
            const from = DOT_COORDS[fromId];
            const to = DOT_COORDS[toId];
            return (
              <line
                key={`${fromId}-${toId}`}
                x1={from.x}
                y1={from.y}
                x2={to.x}
                y2={to.y}
                stroke={strokeColor}
                strokeWidth={5}
                strokeLinecap="round"
                opacity={0.85}
              />
            );
          })}

          {/* Nodes */}
          {DOT_COORDS.map((dot) => {
            const orderIndex = selected.indexOf(dot.id);
            const active = orderIndex >= 0;
            return (
              <g
                key={dot.id}
                role="button"
                tabIndex={disabled ? -1 : 0}
                aria-label={`Pattern dot ${dot.id + 1}${active ? `, selected ${orderIndex + 1}` : ''}`}
                onClick={() => {
                  if (!disabled && !isDragging) addNode(dot.id);
                }}
                onKeyDown={(e) => {
                  if (!disabled && (e.key === 'Enter' || e.key === ' ')) {
                    e.preventDefault();
                    addNode(dot.id);
                  }
                }}
                className="outline-none"
              >
                <circle
                  cx={dot.x}
                  cy={dot.y}
                  r={active ? 18 : 14}
                  fill={
                    active
                      ? isError
                        ? 'rgba(244,63,94,0.22)'
                        : 'rgba(16,185,129,0.22)'
                      : dark
                      ? 'rgba(148,163,184,0.08)'
                      : 'rgba(15,23,42,0.06)'
                  }
                  stroke={active ? strokeColor : dark ? 'rgba(148,163,184,0.3)' : 'rgba(15,23,42,0.2)'}
                  strokeWidth={active ? 2.5 : 1.5}
                />
                <circle
                  cx={dot.x}
                  cy={dot.y}
                  r={active ? 6.5 : 5}
                  fill={active ? strokeColor : dark ? '#94a3b8' : '#64748b'}
                />
              </g>
            );
          })}
        </svg>
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={disabled || selected.length === 0}
          onClick={() => setSelected([])}
          aria-label="Clear pattern"
          className={`px-3 min-h-[34px] rounded-xl text-xs font-medium inline-flex items-center gap-1 border cursor-pointer disabled:opacity-35 ${
            dark
              ? 'border-slate-700 text-slate-300 hover:bg-slate-800'
              : 'border-slate-300 text-slate-600 hover:bg-slate-100'
          }`}
        >
          <RotateCcw size={12} />
          Clear
        </button>
        <button
          type="button"
          disabled={disabled || selected.length < minDots}
          onClick={() => {
            const result = [...selected];
            setSelected([]);
            onComplete(result);
          }}
          className="px-4 min-h-[34px] rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-35 text-white text-xs font-semibold cursor-pointer transition-colors"
        >
          {actionLabel} ({selected.length})
        </button>
      </div>
    </div>
  );
}
