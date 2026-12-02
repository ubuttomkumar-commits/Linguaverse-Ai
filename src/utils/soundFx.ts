// ============================================================================
// Tactile Web Audio API Sound FX Engine (Zero External Audio Dependencies)
// Respects persisted user mute toggle & graceful no-op in headless/SSR contexts
// ============================================================================

import { useCallback, useEffect, useState } from 'react';

const SOUND_MUTE_STORAGE_KEY = 'lv_sound_fx_muted_v1';
const SOUND_MUTE_EVENT = 'lv:sound-fx-mute-changed';

let sharedAudioContext: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedAudioContext) {
    try {
      sharedAudioContext = new Ctx();
    } catch {
      return null;
    }
  }
  if (sharedAudioContext.state === 'suspended') {
    void sharedAudioContext.resume().catch(() => {});
  }
  return sharedAudioContext;
}

export function isSoundFxMuted(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(SOUND_MUTE_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function setSoundFxMuted(muted: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SOUND_MUTE_STORAGE_KEY, muted ? 'true' : 'false');
    window.dispatchEvent(new CustomEvent(SOUND_MUTE_EVENT, { detail: { muted } }));
  } catch {
    // Ignore storage quota errors
  }
}

function playTone(
  frequency: number,
  durationSec: number,
  options?: {
    type?: OscillatorType;
    gain?: number;
    delaySec?: number;
    endFrequency?: number;
  }
): void {
  if (isSoundFxMuted()) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const start = ctx.currentTime + (options?.delaySec ?? 0);
    const osc = ctx.createOscillator();
    const gainNode = ctx.createGain();
    osc.type = options?.type ?? 'sine';
    osc.frequency.setValueAtTime(frequency, start);
    if (options?.endFrequency) {
      osc.frequency.exponentialRampToValueAtTime(options.endFrequency, start + durationSec);
    }
    const peak = options?.gain ?? 0.08;
    gainNode.gain.setValueAtTime(0.0001, start);
    gainNode.gain.exponentialRampToValueAtTime(peak, start + 0.015);
    gainNode.gain.exponentialRampToValueAtTime(0.0001, start + durationSec);
    osc.connect(gainNode);
    gainNode.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + durationSec + 0.02);
  } catch {
    // Never crash UI on Web Audio restrictions
  }
}

/** Crisp tactile pop for card flips, word inspection, and chip taps */
export function playTapPop(): void {
  playTone(540, 0.06, { type: 'triangle', gain: 0.045, endFrequency: 660 });
}

/** Soft rising chime on correct answer — climbs gently with combo streak */
export function playCorrectChime(combo = 1): void {
  const stepSemitones = Math.min(Math.max(combo - 1, 0), 6);
  const multiplier = Math.pow(2, stepSemitones / 12);
  playTone(523.25 * multiplier, 0.14, { type: 'sine', gain: 0.075 });
  playTone(659.25 * multiplier, 0.18, { type: 'sine', gain: 0.07, delaySec: 0.07 });
}

/** Gentle low thud for retry / wrong selection (non-punitive) */
export function playRetryThud(): void {
  playTone(195, 0.15, { type: 'triangle', gain: 0.07, endFrequency: 145 });
}

/** Celebratory ascending triad arpeggio on mission completion / 60s win */
export function playCelebrationFanfare(): void {
  const notes = [523.25, 659.25, 783.99, 1046.5];
  notes.forEach((freq, idx) => {
    playTone(freq, 0.22, { type: 'sine', gain: 0.075, delaySec: idx * 0.085 });
  });
}

export function useSoundFx() {
  const [muted, setMuted] = useState<boolean>(() => isSoundFxMuted());

  useEffect(() => {
    const handler = (ev: Event) => {
      const detail = (ev as CustomEvent<{ muted: boolean }>).detail;
      if (detail && typeof detail.muted === 'boolean') {
        setMuted(detail.muted);
      } else {
        setMuted(isSoundFxMuted());
      }
    };
    window.addEventListener(SOUND_MUTE_EVENT, handler);
    return () => window.removeEventListener(SOUND_MUTE_EVENT, handler);
  }, []);

  const toggleMuted = useCallback(() => {
    const next = !isSoundFxMuted();
    setSoundFxMuted(next);
    setMuted(next);
    if (!next) {
      playTapPop();
    }
  }, []);

  return {
    muted,
    toggleMuted,
    playTapPop,
    playCorrectChime,
    playRetryThud,
    playCelebrationFanfare,
  };
}
