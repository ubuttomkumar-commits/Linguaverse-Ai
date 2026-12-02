import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Mic, PencilLine, Sparkles, Volume2, XCircle } from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';
import { useCms } from '../../context/CmsContext';
import { useLandingLiteMode } from '../../hooks/useLandingLiteMode';
import { GlobeStaticFallback } from './GlobeStaticFallback';
import { SafeFeatureBoundary } from '../common/RootErrorBoundary';
import { playCorrectChime, playTapPop } from '../../utils/soundFx';

const ThreeLanguageGlobe = lazy(() => import('./ThreeLanguageGlobe'));

const WAVE_HEIGHTS = [
  16, 26, 20, 38, 28, 46, 32, 54, 36, 48, 24, 42, 30, 56, 40, 50, 28, 36, 22, 30, 18, 26, 14,
];

const SPARKLINE_BARS = [24, 32, 30, 44, 52, 64, 72, 86];

interface HeroPreviewSample {
  badge: string;
  phrase: string;
  locale: string;
  phonetic: string;
  feedbackEn: string;
  feedbackBn: string;
  ringPercent: number;
  deltaLabel: string;
  emblemLeft: string;
  emblemRight: string;
}

const LANGUAGE_PREVIEW_SAMPLES: Record<string, HeroPreviewSample[]> = {
  en: [
    {
      badge: 'EN ⇄ বাংলা · AI Coach',
      phrase: 'Could we review the timeline together?',
      locale: 'en-US',
      phonetic: 'Natural workplace request · B1→B2',
      feedbackEn: 'Great! Your pronunciation is clear!',
      feedbackBn: 'দারুণ! আপনার উচ্চারণ খুব স্পষ্ট হয়েছে!',
      ringPercent: 78,
      deltaLabel: '+12%',
      emblemLeft: 'A',
      emblemRight: '文',
    },
    {
      badge: 'EN ⇄ বাংলা · AI Coach',
      phrase: 'I submitted the proposal yesterday morning.',
      locale: 'en-US',
      phonetic: 'Clean past tense · Zero L1 trap',
      feedbackEn: 'Clean past tense! Natural workplace phrasing.',
      feedbackBn: 'পাস্ট টেন্স একদম ঠিক আছে! স্বাভাবিক অফিস ইংরেজি।',
      ringPercent: 84,
      deltaLabel: '+16%',
      emblemLeft: 'A',
      emblemRight: '文',
    },
    {
      badge: 'EN ⇄ বাংলা · AI Coach',
      phrase: 'Let us discuss the launch plan briefly.',
      locale: 'en-US',
      phonetic: 'Fixed "discuss about" → "discuss the plan"',
      feedbackEn: 'Fixed "discuss about" → "discuss the plan".',
      feedbackBn: '"discuss about" ভুলটি ঠিক করে স্বাভাবিক বাক্য তৈরি হয়েছে।',
      ringPercent: 81,
      deltaLabel: '+14%',
      emblemLeft: 'A',
      emblemRight: '文',
    },
  ],
  bn: [
    {
      badge: 'বাংলা ⇄ EN · Bilingual Coach',
      phrase: 'আমি গতকাল মিটিংয়ে উপস্থিত ছিলাম।',
      locale: 'bn-BD',
      phonetic: '→ "I attended the meeting yesterday."',
      feedbackEn: 'Great! Natural Bangla-to-English bridge active!',
      feedbackBn: 'দারুণ! বাংলা থেকে স্বাভাবিক ইংরেজি অনুবাদ সক্রিয়!',
      ringPercent: 82,
      deltaLabel: '+15%',
      emblemLeft: 'অ',
      emblemRight: 'A',
    },
  ],
  es: [
    {
      badge: 'ES ⇄ EN · Zero-to-Fluency',
      phrase: '¿Podemos revisar el plan hoy?',
      locale: 'es-ES',
      phonetic: 'Can we review the plan today?',
      feedbackEn: 'Great! Clear Spanish rhythm and stress!',
      feedbackBn: 'দারুণ! স্প্যানিশ উচ্চারণ ও ছন্দ স্পষ্ট হয়েছে!',
      ringPercent: 76,
      deltaLabel: '+11%',
      emblemLeft: 'Ñ',
      emblemRight: 'A',
    },
  ],
  fr: [
    {
      badge: 'FR ⇄ EN · Zero-to-Fluency',
      phrase: 'Bonjour, je voudrais un café.',
      locale: 'fr-FR',
      phonetic: 'Hello, I would like a coffee.',
      feedbackEn: 'Great! Smooth French nasal vowel clarity!',
      feedbackBn: 'দারুণ! ফরাসি স্বরধ্বনি খুব পরিষ্কার হয়েছে!',
      ringPercent: 79,
      deltaLabel: '+13%',
      emblemLeft: 'É',
      emblemRight: 'A',
    },
  ],
  de: [
    {
      badge: 'DE ⇄ EN · Zero-to-Fluency',
      phrase: 'Können wir das Projekt besprechen?',
      locale: 'de-DE',
      phonetic: 'Can we discuss the project?',
      feedbackEn: 'Great! Accurate German verb placement!',
      feedbackBn: 'দারুণ! জার্মান ক্রিয়ার অবস্থান একদম সঠিক!',
      ringPercent: 77,
      deltaLabel: '+12%',
      emblemLeft: 'Ü',
      emblemRight: 'A',
    },
  ],
  ja: [
    {
      badge: 'JA ⇄ EN · Zero-to-Fluency',
      phrase: 'こんにちは、はじめまして。',
      locale: 'ja-JP',
      phonetic: 'Konnichiwa, hajimemashite (Nice to meet you)',
      feedbackEn: 'Great! Clear Japanese pitch cadence!',
      feedbackBn: 'দারুণ! জাপানি উচ্চারণের সুর খুব পরিষ্কার!',
      ringPercent: 80,
      deltaLabel: '+14%',
      emblemLeft: 'あ',
      emblemRight: 'A',
    },
  ],
  ko: [
    {
      badge: 'KO ⇄ EN · Zero-to-Fluency',
      phrase: '안녕하세요, 만나서 반갑습니다.',
      locale: 'ko-KR',
      phonetic: 'Annyeonghaseyo, mannaseo bangapseumnida',
      feedbackEn: 'Great! Crisp Korean polite phrasing!',
      feedbackBn: 'দারুণ! কোরিয়ান ভদ্র সম্বোধন একদম স্পষ্ট!',
      ringPercent: 79,
      deltaLabel: '+13%',
      emblemLeft: '한',
      emblemRight: 'A',
    },
  ],
};

function speakPreviewPhrase(text: string, locale: string) {
  if (
    typeof window === 'undefined' ||
    !('speechSynthesis' in window) ||
    typeof SpeechSynthesisUtterance === 'undefined'
  ) {
    return;
  }
  try {
    window.speechSynthesis.cancel();
    const utt = new SpeechSynthesisUtterance(text);
    utt.lang = locale;
    utt.rate = 0.94;
    window.speechSynthesis.speak(utt);
  } catch {
    // Graceful no-op when SpeechSynthesis is unavailable
  }
}

interface HeroCommunicationCoreProps {
  previewLangCode?: string;
}

export function HeroCommunicationCore({ previewLangCode = 'en' }: HeroCommunicationCoreProps) {
  const { lang } = useLanguage();
  const { config } = useCms();
  const { liteMode } = useLandingLiteMode();
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [globeReady, setGlobeReady] = useState(false);
  const [promptIndex, setPromptIndex] = useState(0);
  const [listenedCount, setListenedCount] = useState(0);

  useEffect(() => {
    setPromptIndex(0);
  }, [previewLangCode]);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setReducedMotion(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  // Defer heavy WebGL Three.js chunk until after first paint on desktop,
  // and keep the crisp static SVG fallback on narrow mobile / Lite Mode / Save-Data.
  useEffect(() => {
    if (typeof window === 'undefined' || liteMode) {
      setGlobeReady(false);
      return;
    }
    const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    if (conn?.saveData || window.innerWidth < 768) {
      setGlobeReady(false);
      return;
    }
    const w = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (typeof w.requestIdleCallback === 'function') {
      const id = w.requestIdleCallback(() => setGlobeReady(true), { timeout: 1200 });
      return () => w.cancelIdleCallback?.(id);
    }
    const timer = window.setTimeout(() => setGlobeReady(true), 450);
    return () => window.clearTimeout(timer);
  }, [liteMode]);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (reducedMotion || liteMode || !stageRef.current) return;
    if (typeof window !== 'undefined' && window.innerWidth < 1024) return;
    const rect = stageRef.current.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    stageRef.current.style.setProperty('--px', `${(nx * 5.2).toFixed(2)}deg`);
    stageRef.current.style.setProperty('--py', `${(-ny * 4.0).toFixed(2)}deg`);
  };

  const handlePointerLeave = () => {
    if (!stageRef.current) return;
    stageRef.current.style.setProperty('--px', '0deg');
    stageRef.current.style.setProperty('--py', '0deg');
  };

  const langSamples = LANGUAGE_PREVIEW_SAMPLES[previewLangCode] ?? LANGUAGE_PREVIEW_SAMPLES.en;
  const activeSample = langSamples[promptIndex % langSamples.length];
  const ringCircumference = 2 * Math.PI * 24;
  const ringDashOffset = ringCircumference * (1 - activeSample.ringPercent / 100);
  const showThree =
    !liteMode && globeReady && config.settings.featureFlags.showThreeGlobe && !reducedMotion;

  const handleListen = () => {
    playTapPop();
    speakPreviewPhrase(activeSample.phrase, activeSample.locale);
    setListenedCount((c) => c + 1);
  };

  const handleContinue = () => {
    playCorrectChime();
    setPromptIndex((prev) => prev + 1);
  };

  return (
    <div
      data-testid="hero-3d-hud-cluster"
      data-preview-lang={previewLangCode}
      className="relative mx-auto w-full max-w-[610px] select-none"
      aria-label={
        lang === 'bn'
          ? 'LINGUAVERSE AI থ্রিডি স্পিকিং স্টুডিও, মিস্টেক মেমোরি ও প্রোগ্রেস প্রিভিউ'
          : 'LINGUAVERSE AI 3D Speaking Studio, Mistake Memory, and Progress interactive preview'
      }
    >
      {/* Ambient Cyan & Violet Volumetric Halo behind 3D Product Scene */}
      <div
        aria-hidden="true"
        className="lv-cosmic-orb pointer-events-none absolute -inset-6 rounded-[40px] bg-[radial-gradient(circle_at_58%_32%,rgba(6,182,212,0.28),rgba(99,102,241,0.20)_42%,rgba(168,85,247,0.18)_70%,transparent_82%)] blur-2xl"
      />

      {/* Glowing 3D Three.js Language Globe Backdrop (Zero backdrop-filter over canvas) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-10 right-2 z-0 h-[250px] w-[250px] opacity-95 sm:right-5 sm:h-[290px] sm:w-[290px]"
      >
        {showThree ? (
          <SafeFeatureBoundary fallback={<GlobeStaticFallback ariaLabel="3D Language Globe" />}>
            <Suspense fallback={<GlobeStaticFallback ariaLabel="3D Language Globe" />}>
              <ThreeLanguageGlobe
                activeFocusIndex={promptIndex % 3}
                pointerX={0}
                pointerY={0}
                ariaLabel="Interactive 3D Language Globe"
              />
            </Suspense>
          </SafeFeatureBoundary>
        ) : (
          <GlobeStaticFallback ariaLabel="3D Language Globe" />
        )}
      </div>

      {/* Glowing Neon Orbital Rings wrapping the Dashboard */}
      <div
        aria-hidden="true"
        className="lv-perspective pointer-events-none absolute inset-0 z-0 flex items-center justify-center overflow-hidden"
      >
        <div className="lv-orbit-ring-outer h-[320px] w-[440px] rounded-full border border-[#06B6D4]/32 shadow-[0_0_26px_rgba(6,182,212,0.22)] sm:w-[520px]" />
        <div className="lv-orbit-ring-rev absolute h-[240px] w-[360px] rounded-full border border-[#A855F7]/32 shadow-[0_0_24px_rgba(168,85,247,0.22)] sm:w-[440px]" />
      </div>

      {/* Main 3D Perspective Product Stage */}
      <div
        ref={stageRef}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        className="lv-parallax-stage relative z-10 pt-8 pb-6 sm:pt-10"
      >
        {/* Tilted Luminous 3D Frosted Glass Workspace Frame */}
        <div className="rounded-[26px] bg-gradient-to-br from-[#06B6D4]/65 via-[#6366F1]/45 to-[#A855F7]/62 p-[1.5px] shadow-[0_28px_72px_rgba(2,5,18,0.88),0_0_42px_rgba(99,102,241,0.28)] lg:[transform:rotateY(-7deg)_rotateX(3.5deg)]">
          <div className="rounded-[24.5px] bg-[linear-gradient(155deg,rgba(13,21,48,0.88)_0%,rgba(5,8,20,0.95)_100%)] p-3.5 sm:p-4">
            {/* Top Honest Interactive Sample Label */}
            {config.hero.showInteractivePreviewLabel && (
              <div className="mb-3 flex items-center justify-between gap-2 px-1">
                <span className="inline-flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[#7dd3fc]">
                  <Sparkles className="h-3 w-3 text-[#06B6D4]" aria-hidden="true" />
                  <span>
                    {lang === 'bn'
                      ? 'ইন্টারঅ্যাক্টিভ স্যাম্পল প্রিভিউ'
                      : 'Interactive Sample Preview'}
                  </span>
                </span>
                <span
                  data-testid="hero-preview-lang-badge"
                  className="font-mono text-[10px] text-[#a5b4fc]"
                >
                  {activeSample.badge}
                </span>
              </div>
            )}

            {/* 2-Column Floating Glass HUD Grid: Left = Speaking Studio | Right = Mistake Memory + Your Progress */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1.08fr_0.92fr]">
              {/* LEFT PANEL: Speaking Studio Card */}
              <div className="flex flex-col justify-between rounded-[18px] border border-[#38bdf8]/32 bg-[linear-gradient(160deg,rgba(13,21,48,0.82)_0%,rgba(11,18,43,0.92)_100%)] p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.16)]">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="grid h-8.5 w-8.5 shrink-0 place-items-center rounded-full border border-[#06B6D4]/55 bg-[#06B6D4]/20 text-[#38BDF8] shadow-[0_0_18px_rgba(6,182,212,0.38)]">
                        <Mic className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <h2 className="font-display whitespace-nowrap text-[14px] font-bold text-white">
                        {lang === 'bn' ? 'স্পিকিং স্টুডিও' : 'Speaking Studio'}
                      </h2>
                    </div>
                    <button
                      type="button"
                      onClick={handleListen}
                      data-testid="hero-hud-listen-btn"
                      aria-label={lang === 'bn' ? 'বাক্যটি শুনুন' : 'Listen to sample phrase'}
                      className="inline-flex h-7.5 shrink-0 items-center gap-1 rounded-full border border-cyan-400/35 bg-cyan-500/12 px-2.5 text-[10.5px] font-semibold text-cyan-200 transition-colors hover:border-cyan-300 hover:bg-cyan-500/20 cursor-pointer whitespace-nowrap"
                    >
                      <Volume2 className="h-3 w-3" aria-hidden="true" />
                      <span>{lang === 'bn' ? 'শুনুন' : 'Listen'}</span>
                    </button>
                  </div>

                  {/* Active Target Phrase Preview */}
                  <div className="mt-3 rounded-xl border border-cyan-400/20 bg-[#050814]/75 px-3 py-2">
                    <p
                      data-testid="hero-hud-phrase"
                      className="text-[12.5px] font-semibold leading-snug text-white"
                    >
                      “{activeSample.phrase}”
                    </p>
                    <p className="mt-0.5 text-[10.5px] text-[#94B3DB]">
                      {activeSample.phonetic}
                      {listenedCount > 0 ? ' · Audio played' : ''}
                    </p>
                  </div>

                  {/* Animated Cyan Audio Frequency Waveform */}
                  <div
                    aria-hidden="true"
                    className="mt-3 flex h-[54px] items-center justify-between gap-[3px] rounded-xl border border-[#06B6D4]/20 bg-[#050814]/75 px-3 py-2"
                  >
                    {WAVE_HEIGHTS.map((height, idx) => (
                      <span
                        key={idx}
                        className="lv-wave-bar w-[3px] rounded-full bg-gradient-to-t from-[#6366F1] via-[#06B6D4] to-[#e0f2fe] shadow-[0_0_8px_rgba(6,182,212,0.55)]"
                        style={{
                          height: `${Math.round(height * 0.78)}px`,
                          animationDelay: `${(idx % 7) * 110}ms`,
                        }}
                      />
                    ))}
                  </div>

                  {/* Emerald Positive Feedback Row */}
                  <div className="mt-3 flex items-start gap-2.5 rounded-xl border border-[#10B981]/30 bg-[#071836]/80 p-2.5">
                    <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-[#10B981]/20 text-[#10B981] shadow-[0_0_14px_rgba(16,185,129,0.4)]">
                      <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <p className="text-[12px] font-medium leading-snug text-[#e2eeff]">
                      {lang === 'bn' ? activeSample.feedbackBn : activeSample.feedbackEn}
                    </p>
                  </div>
                </div>

                {/* Interactive Continue Button (cycles live preview prompt) */}
                <div className="mt-3.5 flex justify-end">
                  <button
                    type="button"
                    onClick={handleContinue}
                    data-testid="hero-hud-continue-btn"
                    className="lv-glow-cta inline-flex min-h-[34px] items-center justify-center rounded-full px-5 py-1.5 text-[12px] font-bold text-white cursor-pointer"
                  >
                    {lang === 'bn' ? 'পরবর্তী' : 'Continue'}
                  </button>
                </div>
              </div>

              {/* RIGHT STACK: Mistake Memory + Your Progress */}
              <div className="flex flex-col gap-3">
                {/* Mistake Memory Card */}
                <div className="rounded-[18px] border border-[#A855F7]/36 bg-[linear-gradient(160deg,rgba(22,24,72,0.82)_0%,rgba(11,18,43,0.92)_100%)] p-3.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.14)]">
                  <div className="flex items-center gap-2">
                    <span className="grid h-6 w-6 place-items-center rounded-full bg-[#8B5CF6]/30 text-[#d8b4fe]">
                      <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                    <h2 className="font-display text-[13.5px] font-bold text-white">
                      {lang === 'bn' ? 'মিস্টেক মেমোরি' : 'Mistake Memory'}
                    </h2>
                  </div>

                  <ul className="mt-2.5 space-y-1.5 text-[11.5px]">
                    <li className="flex items-center gap-2 rounded-lg border border-rose-400/25 bg-[#050814]/85 px-2.5 py-1.5 text-[#edf2ff]">
                      <XCircle className="h-3.5 w-3.5 shrink-0 text-rose-400" aria-hidden="true" />
                      <span className="truncate">Grammar: Past Tense</span>
                    </li>
                    <li className="flex items-center gap-2 rounded-lg border border-amber-400/25 bg-[#050814]/85 px-2.5 py-1.5 text-[#edf2ff]">
                      <PencilLine className="h-3.5 w-3.5 shrink-0 text-amber-400" aria-hidden="true" />
                      <span className="truncate">Vocabulary: Business</span>
                    </li>
                    <li className="flex items-center gap-2 rounded-lg border border-fuchsia-400/25 bg-[#050814]/85 px-2.5 py-1.5 text-[#edf2ff]">
                      <Mic className="h-3.5 w-3.5 shrink-0 text-fuchsia-400" aria-hidden="true" />
                      <span className="truncate">Pronunciation: Vowel</span>
                    </li>
                  </ul>

                  <div className="mt-2.5 flex justify-end">
                    <a
                      href="#live-demo"
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#7dd3fc] hover:text-white"
                    >
                      <span>{lang === 'bn' ? 'রিভিউ করুন' : 'Review Now'}</span>
                      <ArrowRight className="h-3 w-3" aria-hidden="true" />
                    </a>
                  </div>
                </div>

                {/* Your Progress Card */}
                <div className="rounded-[18px] border border-[#06B6D4]/32 bg-[linear-gradient(160deg,rgba(13,26,68,0.85)_0%,rgba(11,18,43,0.94)_100%)] p-3.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.14)]">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-display text-[13.5px] font-bold text-white">
                      {lang === 'bn' ? 'আপনার অগ্রগতি' : 'Your Progress'}
                    </h2>
                    <span className="font-mono text-[10px] text-[#7dd3fc]">Sample</span>
                  </div>

                  <div className="mt-2.5 flex items-center justify-between gap-3">
                    {/* Circular Neon Progress Ring */}
                    <div className="relative grid h-[60px] w-[60px] shrink-0 place-items-center">
                      <svg viewBox="0 0 60 60" className="h-full w-full -rotate-90">
                        <defs>
                          <linearGradient id="lv-hero-ring" x1="0%" y1="0%" x2="100%" y2="100%">
                            <stop offset="0%" stopColor="#06B6D4" />
                            <stop offset="55%" stopColor="#10B981" />
                            <stop offset="100%" stopColor="#A855F7" />
                          </linearGradient>
                        </defs>
                        <circle
                          cx="30"
                          cy="30"
                          r="24"
                          stroke="rgba(148,163,184,0.18)"
                          strokeWidth="5"
                          fill="none"
                        />
                        <circle
                          cx="30"
                          cy="30"
                          r="24"
                          stroke="url(#lv-hero-ring)"
                          strokeWidth="5"
                          strokeLinecap="round"
                          strokeDasharray={ringCircumference}
                          strokeDashoffset={ringDashOffset}
                          fill="none"
                        />
                      </svg>
                      <span className="absolute font-mono text-[13px] font-extrabold text-white tabular-nums">
                        {activeSample.ringPercent}%
                      </span>
                    </div>

                    {/* Rising Bar Chart */}
                    <div className="flex flex-1 flex-col items-end">
                      <div className="flex h-[38px] w-full items-end justify-end gap-1.5">
                        {SPARKLINE_BARS.map((val, i) => (
                          <span
                            key={i}
                            className="w-2 rounded-t-sm bg-gradient-to-t from-[#6366F1]/80 to-[#06B6D4] shadow-[0_0_8px_rgba(6,182,212,0.45)]"
                            style={{ height: `${Math.round((val / 100) * 38)}px` }}
                          />
                        ))}
                      </div>
                      <div className="mt-1.5 flex items-baseline gap-1.5">
                        <span className="font-mono text-[12px] font-bold text-[#10B981] tabular-nums">
                          {activeSample.deltaLabel}
                        </span>
                        <span className="text-[10px] text-[#9eb4dc]">
                          {lang === 'bn' ? 'এই সপ্তাহে' : 'This Week'}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Floating Bottom-Left Glowing A⇄文 3D Translation Cube */}
        <Link
          to="/app/speaking"
          aria-label="Open Bilingual Speaking Studio"
          className="lv-float-slow absolute -bottom-1 left-2 z-20 inline-flex items-center gap-1.5 rounded-2xl border border-[#06B6D4]/60 bg-[linear-gradient(135deg,#06B6D4_0%,#6366F1_55%,#A855F7_100%)] px-4 py-2.5 text-white shadow-[0_12px_34px_rgba(99,102,241,0.55),0_0_26px_rgba(6,182,212,0.4)] sm:left-4"
        >
          <span className="font-display text-[20px] font-black leading-none">
            {activeSample.emblemLeft}
          </span>
          <span className="text-[14px] font-bold text-[#e0f2fe]">⇄</span>
          <span className="font-bn text-[19px] font-bold leading-none">
            {activeSample.emblemRight}
          </span>
        </Link>
      </div>
    </div>
  );
}
