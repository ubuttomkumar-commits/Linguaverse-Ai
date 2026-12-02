import React, { Suspense, lazy, useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Compass,
  Gamepad2,
  Layers,
  Map as MapIcon,
  Star,
} from 'lucide-react';
import { LearnerShell } from '../../components/layout/LearnerShell';
import { useLanguage } from '../../i18n/LanguageContext';
import type { GameRealmId } from '../../domain/learningGameEngine';
import {
  LEARNING_WORLD_REALMS,
  detectPreferredWorldMode,
  hydrateWorldUniverseState,
  readLiteModePreference,
  saveLiteModePreference,
  type HydratedWorldRealm,
  type WorldRenderMode,
} from '../../domain/learningWorldEngine';
import { fetchWorldUniverseState, markWorldRealmVisited } from '../../services/prd90Api';
import { playTapPop } from '../../utils/soundFx';

const LazyWorld3DCanvas = lazy(() =>
  import('../../components/world/LearningWorld3DCanvas').then((m) => ({
    default: m.LearningWorld3DCanvas,
  }))
);

function detectClientRenderMode(): { mode: WorldRenderMode; reason: string } {
  if (typeof window === 'undefined') {
    return { mode: '2d_accessible', reason: 'ssr' };
  }
  const prefersReducedMotion =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let webglAvailable = false;
  try {
    const canvas = document.createElement('canvas');
    webglAvailable = Boolean(
      canvas.getContext('webgl2') || canvas.getContext('webgl')
    );
  } catch {
    webglAvailable = false;
  }
  const nav = navigator as Navigator & {
    deviceMemory?: number;
    connection?: { saveData?: boolean };
  };
  return detectPreferredWorldMode({
    prefersReducedMotion,
    webglAvailable,
    deviceMemoryGb: nav.deviceMemory,
    hardwareConcurrency: nav.hardwareConcurrency,
    saveDataEnabled: Boolean(nav.connection?.saveData),
    manualLiteMode: readLiteModePreference(),
  });
}

export function LearningWorldPage() {
  const { lang } = useLanguage();
  const initialMode = useMemo(() => detectClientRenderMode(), []);

  const [liteMode, setLiteMode] = useState<boolean>(() => readLiteModePreference());
  const [renderMode, setRenderMode] = useState<WorldRenderMode>(initialMode.mode);
  const [fallbackNote, setFallbackNote] = useState<string | null>(
    initialMode.mode === '2d_accessible' ? initialMode.reason : null
  );
  const [worldState, setWorldState] = useState(() => hydrateWorldUniverseState([]));
  const [selectedRealmId, setSelectedRealmId] = useState<GameRealmId>('word_island');
  const [dockExpanded, setDockExpanded] = useState(true);

  const loadWorld = useCallback(async () => {
    try {
      const res = await fetchWorldUniverseState();
      setWorldState(res.world);
    } catch {
      // Retain clean hydrated default structure if offline
    }
  }, []);

  useEffect(() => {
    void loadWorld();
  }, [loadWorld]);

  const selectedRealm: HydratedWorldRealm = useMemo(
    () =>
      worldState.realms.find((r) => r.id === selectedRealmId) ??
      worldState.realms[0],
    [worldState.realms, selectedRealmId]
  );

  const handleSelectRealm = useCallback((realmId: GameRealmId) => {
    playTapPop();
    setSelectedRealmId(realmId);
    setDockExpanded(true);
    void markWorldRealmVisited(realmId);
  }, []);

  const handleFallbackTo2D = useCallback((reason: string) => {
    setRenderMode('2d_accessible');
    setFallbackNote(reason);
  }, []);

  return (
    <LearnerShell
      title={lang === 'bn' ? '৩ডি লার্নিং ইউনিভার্স' : '3D Learning Universe'}
      subtitle={
        lang === 'bn'
          ? '৮টি ইন্টারেক্টিভ লার্নিং রেলম — প্রতিটি রেলম সরাসরি লেসন, গেম এবং ল্যাবের সাথে সংযুক্ত'
          : '8 interactive skill realms connected directly to live lessons, games, and labs'
      }
    >
      <div className="mx-auto max-w-6xl space-y-4 pb-10">
        {/* Compact Top Bar: Mode Switch + Honest World Progress */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-[#0D1429] px-4 py-3">
          <div className="flex flex-wrap items-center gap-4 text-xs text-slate-300">
            <span className="inline-flex items-center gap-1.5 font-semibold text-white">
              <Compass className="h-4 w-4 text-sky-400" aria-hidden="true" />
              <span>
                {worldState.totalStarsEarned} / {worldState.maxStarsAvailable}{' '}
                {lang === 'bn' ? 'স্টার অর্জিত' : 'Stars Earned'}
              </span>
            </span>
            <span className="text-slate-400">
              {worldState.totalMissionsCompleted}{' '}
              {lang === 'bn'
                ? 'মিশন সম্পন্ন'
                : worldState.totalMissionsCompleted === 1
                  ? 'Mission Completed'
                  : 'Missions Completed'}
            </span>
            <span className="text-slate-400">
              {worldState.visitedRealmCount} / {LEARNING_WORLD_REALMS.length}{' '}
              {lang === 'bn' ? 'রেলম পরিদর্শিত' : 'Realms Explored'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-testid="world-mode-3d"
              onClick={() => {
                setLiteMode(false);
                saveLiteModePreference(false);
                setRenderMode('3d_interactive');
                setFallbackNote(null);
              }}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                renderMode === '3d_interactive'
                  ? 'border-sky-500 bg-sky-600 text-white'
                  : 'border-slate-700 bg-[#090F22] text-slate-300 hover:text-white'
              }`}
            >
              <Layers className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{lang === 'bn' ? '৩ডি ভিউ' : '3D Interactive'}</span>
            </button>
            <button
              type="button"
              data-testid="world-mode-2d"
              onClick={() => setRenderMode('2d_accessible')}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                renderMode === '2d_accessible'
                  ? 'border-sky-500 bg-sky-600 text-white'
                  : 'border-slate-700 bg-[#090F22] text-slate-300 hover:text-white'
              }`}
            >
              <MapIcon className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{lang === 'bn' ? '২ডি ম্যাপ' : '2D Map'}</span>
            </button>
            <button
              type="button"
              data-testid="world-lite-mode-toggle"
              aria-pressed={liteMode}
              onClick={() => {
                const next = !liteMode;
                setLiteMode(next);
                saveLiteModePreference(next);
                if (next) {
                  setRenderMode('2d_accessible');
                  setFallbackNote('manual_lite_mode');
                }
              }}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                liteMode
                  ? 'border-emerald-400/60 bg-emerald-500/15 text-emerald-200'
                  : 'border-slate-700 bg-[#090F22] text-slate-300 hover:text-white'
              }`}
            >
              <span>
                {liteMode
                  ? lang === 'bn'
                    ? 'লাইট মোড: চালু'
                    : 'Lite Mode: On'
                  : lang === 'bn'
                    ? 'লাইট মোড'
                    : 'Lite Mode'}
              </span>
            </button>
          </div>
        </div>

        {/* Viewport Stage: 3D Canvas OR 2D/2.5D Accessible Map (Zero backdrop-blur over WebGL) */}
        <div className="relative overflow-hidden rounded-2xl border border-slate-800 bg-[#071029]">
          {renderMode === '3d_interactive' ? (
            <div className="h-[460px] w-full sm:h-[540px]">
              <Suspense
                fallback={
                  <div className="flex h-full items-center justify-center text-sm text-slate-300">
                    {lang === 'bn' ? '৩ডি ইউনিভার্স লোড হচ্ছে...' : 'Loading 3D Learning Universe...'}
                  </div>
                }
              >
                <LazyWorld3DCanvas
                  realms={worldState.realms}
                  selectedRealmId={selectedRealmId}
                  onSelectRealm={handleSelectRealm}
                  onFallbackTo2D={handleFallbackTo2D}
                />
              </Suspense>
            </div>
          ) : (
            <div
              data-testid="world-2d-map"
              className="relative min-h-[420px] w-full bg-[radial-gradient(ellipse_at_top,_#0f2454_0%,_#071029_70%)] p-4 sm:p-6"
            >
              {fallbackNote && (
                <p className="mb-4 rounded-lg border border-slate-700 bg-[#0D1429] px-3 py-2 text-xs text-slate-300">
                  {lang === 'bn'
                    ? 'দ্রুত ও সহজলভ্য অ্যাক্সেসের জন্য ২ডি ম্যাপ মোড চালু আছে। সব ৮টি রেলম ও মিশন সম্পূর্ণ সক্রিয়।'
                    : '2D Accessible Map mode is active for smooth, low-power performance. All 8 realms and missions remain fully accessible.'}
                </p>
              )}

              {/* Responsive 2.5D Floating Island Grid with SVG Orbital Mastery Rings */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {worldState.realms.map((realm, idx) => {
                  const isSelected = realm.id === selectedRealmId;
                  const masteryPct = Math.min(
                    100,
                    Math.max(
                      realm.progress.bestAccuracyPercent,
                      Math.round((realm.progress.starsEarned / 3) * 100)
                    )
                  );
                  const ringRadius = 18;
                  const ringCirc = 2 * Math.PI * ringRadius;
                  const ringOffset = ringCirc * (1 - masteryPct / 100);
                  return (
                    <button
                      key={realm.id}
                      type="button"
                      data-testid={`world-2d-realm-${realm.id}`}
                      onClick={() => handleSelectRealm(realm.id)}
                      className={`lv-tactile-btn group relative overflow-hidden rounded-2xl border p-4 text-left transition-transform cursor-pointer ${
                        isSelected
                          ? 'border-sky-400 bg-gradient-to-br from-[#122658] to-[#0B1432] shadow-[0_12px_32px_rgba(14,165,233,0.22)] -translate-y-0.5'
                          : 'border-slate-800/90 bg-gradient-to-br from-[#0E1838] to-[#091026] hover:border-sky-500/45 hover:-translate-y-0.5'
                      }`}
                    >
                      <div
                        className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full opacity-20 blur-2xl"
                        style={{ backgroundColor: realm.primaryColorHex }}
                        aria-hidden="true"
                      />

                      <div className="relative flex items-center justify-between gap-2">
                        {/* SVG Orbital Mastery Ring around Realm Beacon */}
                        <div className="relative flex h-11 w-11 items-center justify-center shrink-0">
                          <svg
                            viewBox="0 0 44 44"
                            className="h-11 w-11 -rotate-90"
                            aria-hidden="true"
                          >
                            <circle
                              cx="22"
                              cy="22"
                              r={ringRadius}
                              fill="none"
                              stroke="rgba(148,163,184,0.2)"
                              strokeWidth="3"
                            />
                            <circle
                              cx="22"
                              cy="22"
                              r={ringRadius}
                              fill="none"
                              stroke={realm.primaryColorHex}
                              strokeWidth="3"
                              strokeLinecap="round"
                              strokeDasharray={ringCirc}
                              strokeDashoffset={ringOffset}
                            />
                          </svg>
                          <span
                            className="absolute font-mono text-xs font-bold text-white"
                            aria-hidden="true"
                          >
                            {realm.order}
                          </span>
                        </div>

                        <div className="flex flex-col items-end gap-1">
                          <div className="flex items-center gap-0.5">
                            {[1, 2, 3].map((s) => (
                              <Star
                                key={s}
                                className={`h-3.5 w-3.5 ${
                                  s <= realm.progress.starsEarned
                                    ? 'fill-amber-400 text-amber-400'
                                    : 'text-slate-700'
                                }`}
                              />
                            ))}
                          </div>
                          <span className="font-mono text-[10px] font-semibold text-slate-300 tabular-nums">
                            {masteryPct}% · {realm.cefrSpan}
                          </span>
                        </div>
                      </div>

                      <h3 className="relative mt-3 text-sm font-bold text-white">
                        {lang === 'bn' ? realm.nameBn : realm.nameEn}
                      </h3>
                      <p className="relative mt-1.5 line-clamp-2 text-xs leading-relaxed text-slate-300">
                        {lang === 'bn' ? realm.taglineBn : realm.taglineEn}
                      </p>

                      {/* Luminous Journey Bridge Indicator */}
                      <div className="relative mt-3 flex items-center justify-between border-t border-white/5 pt-2 text-[11px]">
                        <span className="text-slate-400">
                          {realm.progress.missionsCompleted > 0
                            ? lang === 'bn'
                              ? `${realm.progress.missionsCompleted} মিশন সম্পন্ন`
                              : `${realm.progress.missionsCompleted} missions cleared`
                            : lang === 'bn'
                              ? `দ্বীপ ০${idx + 1} · আনলকড`
                              : `Island 0${idx + 1} · Ready`}
                        </span>
                        <span
                          className="font-semibold"
                          style={{ color: realm.primaryColorHex }}
                        >
                          {isSelected
                            ? lang === 'bn'
                              ? 'নির্বাচিত'
                              : 'Selected'
                            : lang === 'bn'
                              ? 'প্রবেশ →'
                              : 'Enter →'}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Collapsible Bottom Control Dock (Solid opaque surface — never backdrop-blur over WebGL) */}
          <div className="border-t border-slate-800 bg-[#0A1126]">
            <div className="flex items-start justify-between gap-2 px-4 py-2.5 sm:items-center">
              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 sm:flex-wrap sm:overflow-visible sm:pb-0">
                {worldState.realms.map((r) => {
                  const active = r.id === selectedRealmId;
                  return (
                    <button
                      key={r.id}
                      type="button"
                      data-testid={`realm-chip-${r.id}`}
                      onClick={() => handleSelectRealm(r.id)}
                      className={`shrink-0 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                        active
                          ? 'border-sky-500 bg-sky-600 text-white'
                          : 'border-slate-800 bg-[#0F1733] text-slate-300 hover:border-slate-600 hover:text-white'
                      }`}
                    >
                      {r.order}. {lang === 'bn' ? r.nameBn : r.nameEn}
                    </button>
                  );
                })}
              </div>
              <button
                type="button"
                onClick={() => setDockExpanded((v) => !v)}
                aria-expanded={dockExpanded}
                className="ml-2 shrink-0 rounded-lg border border-slate-700 p-1.5 text-slate-300 hover:text-white cursor-pointer"
                aria-label={dockExpanded ? 'Collapse realm details' : 'Expand realm details'}
              >
                {dockExpanded ? <ChevronDown className="h-4 w-4" /> : <ChevronUp className="h-4 w-4" />}
              </button>
            </div>

            {dockExpanded && selectedRealm && (
              <div
                data-testid="selected-realm-dock"
                className="grid grid-cols-1 gap-4 border-t border-slate-800/80 px-4 py-4 sm:grid-cols-3 sm:items-center"
              >
                <div className="sm:col-span-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className="inline-block h-2.5 w-2.5 rounded-sm"
                      style={{ backgroundColor: selectedRealm.primaryColorHex }}
                      aria-hidden="true"
                    />
                    <h2 className="text-base font-bold text-white">
                      {lang === 'bn' ? selectedRealm.nameBn : selectedRealm.nameEn}
                    </h2>
                    <span className="text-xs text-slate-400">· {selectedRealm.cefrSpan}</span>
                  </div>
                  <p className="mt-1 text-sm text-slate-300">
                    {lang === 'bn' ? selectedRealm.taglineBn : selectedRealm.taglineEn}
                  </p>
                  <p className="mt-1.5 text-xs text-slate-400">
                    {lang === 'bn'
                      ? `সম্পন্ন মিশন: ${selectedRealm.progress.missionsCompleted} · সেরা নির্ভুলতা: ${selectedRealm.progress.bestAccuracyPercent}% · স্টার: ${selectedRealm.progress.starsEarned}/3`
                      : `Completed missions: ${selectedRealm.progress.missionsCompleted} · Best accuracy: ${selectedRealm.progress.bestAccuracyPercent}% · Stars: ${selectedRealm.progress.starsEarned}/3`}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2 sm:justify-end">
                  <Link
                    to={selectedRealm.primaryGameRoute}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-500"
                  >
                    <Gamepad2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{lang === 'bn' ? 'রেলম গেম খেলুন' : 'Play Realm Game'}</span>
                  </Link>
                  <Link
                    to={selectedRealm.primaryCoreRoute}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-[#0F1733] px-4 py-2 text-xs font-semibold text-slate-200 hover:border-sky-500/60"
                  >
                    <span>
                      {lang === 'bn'
                        ? selectedRealm.primaryCoreLabelBn
                        : selectedRealm.primaryCoreLabelEn}
                    </span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </LearnerShell>
  );
}
