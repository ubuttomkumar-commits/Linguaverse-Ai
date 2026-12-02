import React from 'react';
import type { TprVisualKey } from '../../domain/zeroToFluencyEngine';

interface TprVisualSceneProps {
  visualKey: TprVisualKey;
  size?: 'sm' | 'lg';
  label: string;
}

/**
 * Clean, crisp custom SVG illustrations for Visual-First & Total Physical Response (TPR)
 * beginner learning cards. Zero external image dependencies, high contrast on midnight navy.
 */
export function TprVisualScene({ visualKey, size = 'lg', label }: TprVisualSceneProps) {
  const dimensions = size === 'lg' ? 'h-24 w-24' : 'h-10 w-10';

  return (
    <div
      className={`inline-flex shrink-0 items-center justify-center rounded-2xl border border-slate-700/80 bg-[#0A1432] ${
        size === 'lg' ? 'p-4' : 'p-2'
      }`}
      role="img"
      aria-label={label}
    >
      <svg
        viewBox="0 0 96 96"
        fill="none"
        className={dimensions}
        aria-hidden="true"
      >
        {visualKey === 'greeting_wave' && (
          <>
            <circle cx="48" cy="48" r="38" fill="#10204A" stroke="#38BDF8" strokeWidth="2" />
            <circle cx="48" cy="36" r="12" fill="#38BDF8" fillOpacity="0.22" stroke="#7DD3FC" strokeWidth="2.5" />
            <path d="M28 68C32 56 64 56 68 68" stroke="#7DD3FC" strokeWidth="3" strokeLinecap="round" />
            <path d="M68 38C73 31 79 34 76 42L70 52" stroke="#FBBF24" strokeWidth="3.5" strokeLinecap="round" />
            <path d="M74 25C79 27 81 31 81 35" stroke="#FBBF24" strokeWidth="2" strokeLinecap="round" />
          </>
        )}
        {visualKey === 'cup_tea' && (
          <>
            <circle cx="48" cy="48" r="38" fill="#10204A" stroke="#38BDF8" strokeWidth="2" />
            <path d="M26 44H62V58C62 66 55 72 44 72C33 72 26 66 26 58V44Z" fill="#0EA5E9" fillOpacity="0.25" stroke="#7DD3FC" strokeWidth="2.5" />
            <path d="M62 48H69C73 48 75 51 75 55C75 59 73 62 69 62H62" stroke="#7DD3FC" strokeWidth="2.5" />
            <path d="M36 36C36 31 40 31 40 26M46 36C46 31 50 31 50 26M56 36C56 31 60 31 60 26" stroke="#FBBF24" strokeWidth="2.5" strokeLinecap="round" />
          </>
        )}
        {visualKey === 'open_door' && (
          <>
            <circle cx="48" cy="48" r="38" fill="#10204A" stroke="#38BDF8" strokeWidth="2" />
            <rect x="30" y="22" width="36" height="52" rx="3" stroke="#64748B" strokeWidth="2.5" />
            <path d="M30 22L56 28V70L30 74V22Z" fill="#38BDF8" fillOpacity="0.22" stroke="#7DD3FC" strokeWidth="2.5" />
            <circle cx="49" cy="50" r="2.8" fill="#FBBF24" />
            <path d="M66 48H78M74 43L79 48L74 53" stroke="#34D399" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
          </>
        )}
        {visualKey === 'listen_ear' && (
          <>
            <circle cx="48" cy="48" r="38" fill="#10204A" stroke="#38BDF8" strokeWidth="2" />
            <path d="M40 30C49 26 60 32 60 44C60 52 54 55 52 60C50 65 44 68 38 66" stroke="#7DD3FC" strokeWidth="3" strokeLinecap="round" />
            <path d="M44 38C49 38 52 42 52 47C52 51 48 53 46 56" stroke="#38BDF8" strokeWidth="2.5" strokeLinecap="round" />
            <path d="M24 40C28 44 28 52 24 56M18 34C24 41 24 55 18 62" stroke="#34D399" strokeWidth="2.5" strokeLinecap="round" />
          </>
        )}
        {visualKey === 'speak_mic' && (
          <>
            <circle cx="48" cy="48" r="38" fill="#10204A" stroke="#38BDF8" strokeWidth="2" />
            <rect x="40" y="24" width="16" height="28" rx="8" fill="#38BDF8" fillOpacity="0.25" stroke="#7DD3FC" strokeWidth="2.5" />
            <path d="M32 46C32 55 39 62 48 62C57 62 64 55 64 46" stroke="#7DD3FC" strokeWidth="2.5" strokeLinecap="round" />
            <path d="M48 62V72M39 72H57" stroke="#7DD3FC" strokeWidth="2.5" strokeLinecap="round" />
            <path d="M68 34C72 38 72 46 68 50" stroke="#FBBF24" strokeWidth="2.5" strokeLinecap="round" />
          </>
        )}
        {visualKey === 'walk_map' && (
          <>
            <circle cx="48" cy="48" r="38" fill="#10204A" stroke="#38BDF8" strokeWidth="2" />
            <path d="M26 70L40 28H56L70 70" stroke="#475569" strokeWidth="2.5" strokeLinecap="round" />
            <path d="M48 68V30M40 38L48 28L56 38" stroke="#34D399" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
          </>
        )}
        {visualKey === 'book_read' && (
          <>
            <circle cx="48" cy="48" r="38" fill="#10204A" stroke="#38BDF8" strokeWidth="2" />
            <path d="M24 32C32 30 42 32 48 37C54 32 64 30 72 32V66C64 64 54 66 48 70C42 66 32 64 24 66V32Z" fill="#38BDF8" fillOpacity="0.2" stroke="#7DD3FC" strokeWidth="2.5" strokeLinejoin="round" />
            <path d="M48 37V70" stroke="#7DD3FC" strokeWidth="2.5" />
          </>
        )}
        {visualKey === 'clock_time' && (
          <>
            <circle cx="48" cy="48" r="38" fill="#10204A" stroke="#38BDF8" strokeWidth="2" />
            <circle cx="48" cy="48" r="24" fill="#0EA5E9" fillOpacity="0.18" stroke="#7DD3FC" strokeWidth="2.5" />
            <path d="M48 34V48L58 54" stroke="#FBBF24" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          </>
        )}
      </svg>
    </div>
  );
}
