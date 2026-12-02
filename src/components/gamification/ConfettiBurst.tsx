import React from 'react';

interface ConfettiBurstProps {
  active: boolean;
  xpLabel?: string | null;
}

const PIECES = [
  { left: '12%', cx: '-18px', cxEnd: '-42px', cr: '210deg', color: '#38BDF8', delay: '0ms' },
  { left: '22%', cx: '-8px', cxEnd: '-22px', cr: '-190deg', color: '#A855F7', delay: '40ms' },
  { left: '34%', cx: '6px', cxEnd: '18px', cr: '260deg', color: '#10B981', delay: '20ms' },
  { left: '46%', cx: '-4px', cxEnd: '-16px', cr: '-240deg', color: '#F59E0B', delay: '60ms' },
  { left: '54%', cx: '10px', cxEnd: '28px', cr: '220deg', color: '#38BDF8', delay: '30ms' },
  { left: '66%', cx: '14px', cxEnd: '36px', cr: '-210deg', color: '#EC4899', delay: '50ms' },
  { left: '78%', cx: '8px', cxEnd: '30px', cr: '190deg', color: '#10B981', delay: '15ms' },
  { left: '88%', cx: '18px', cxEnd: '44px', cr: '-260deg', color: '#F59E0B', delay: '45ms' },
];

export function ConfettiBurst({ active, xpLabel }: ConfettiBurstProps) {
  if (!active) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 top-0 z-20 h-32 overflow-hidden"
    >
      {PIECES.map((piece, idx) => (
        <span
          key={idx}
          className="lv-confetti-piece absolute top-2 h-2.5 w-1.5 rounded-sm"
          style={
            {
              left: piece.left,
              backgroundColor: piece.color,
              animationDelay: piece.delay,
              '--cx': piece.cx,
              '--cx-end': piece.cxEnd,
              '--cr': piece.cr,
            } as React.CSSProperties
          }
        />
      ))}
      {xpLabel && (
        <div className="lv-xp-burst absolute left-1/2 top-4 -translate-x-1/2 rounded-lg border border-emerald-400/50 bg-emerald-950/90 px-3 py-1 font-mono text-sm font-bold text-emerald-300 shadow-lg">
          {xpLabel}
        </div>
      )}
    </div>
  );
}
