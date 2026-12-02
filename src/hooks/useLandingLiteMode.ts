import { useCallback, useEffect, useState } from 'react';
import { resolveInitialLiteMode } from '../domain/flagshipLandingShowcase';

const LITE_MODE_STORAGE_KEY = 'lv_landing_lite_mode_v1';
const LITE_MODE_EVENT = 'lv:landing-lite-mode-changed';

function computeInitialLiteMode(): boolean {
  if (typeof window === 'undefined') return false;
  let stored: string | null = null;
  try {
    stored = window.localStorage.getItem(LITE_MODE_STORAGE_KEY);
  } catch {
    stored = null;
  }
  const prefersReducedMotion = Boolean(
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  );
  const nav = navigator as Navigator & {
    connection?: { saveData?: boolean };
    deviceMemory?: number;
  };
  return resolveInitialLiteMode({
    storedPreference: stored,
    prefersReducedMotion,
    saveData: Boolean(nav.connection?.saveData),
    hardwareConcurrency: typeof nav.hardwareConcurrency === 'number' ? nav.hardwareConcurrency : undefined,
    deviceMemory: typeof nav.deviceMemory === 'number' ? nav.deviceMemory : undefined,
  });
}

export function useLandingLiteMode() {
  const [liteMode, setLiteModeState] = useState<boolean>(() => computeInitialLiteMode());

  useEffect(() => {
    const onSync = (event: Event) => {
      const custom = event as CustomEvent<{ liteMode: boolean }>;
      if (custom.detail && typeof custom.detail.liteMode === 'boolean') {
        setLiteModeState(custom.detail.liteMode);
      }
    };
    window.addEventListener(LITE_MODE_EVENT, onSync);
    return () => window.removeEventListener(LITE_MODE_EVENT, onSync);
  }, []);

  const setLiteMode = useCallback((next: boolean) => {
    setLiteModeState(next);
    try {
      window.localStorage.setItem(LITE_MODE_STORAGE_KEY, next ? 'true' : 'false');
    } catch {
      // Ignore storage quota restrictions
    }
    window.dispatchEvent(new CustomEvent(LITE_MODE_EVENT, { detail: { liteMode: next } }));
  }, []);

  const toggleLiteMode = useCallback(() => {
    setLiteMode(!liteMode);
  }, [liteMode, setLiteMode]);

  return { liteMode, setLiteMode, toggleLiteMode };
}
