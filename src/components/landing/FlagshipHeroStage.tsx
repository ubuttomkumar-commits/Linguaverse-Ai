import React, { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  Coffee,
  Compass,
  Droplet,
  Hand,
  Heart,
  RefreshCw,
  Users,
  Volume2,
  XCircle,
} from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';
import { useAuth } from '../../context/AuthContext';
import { useCms } from '../../context/CmsContext';
import { useLandingLiteMode } from '../../hooks/useLandingLiteMode';
import { GlobeStaticFallback } from './GlobeStaticFallback';
import { SafeFeatureBoundary } from '../common/RootErrorBoundary';
import { resolveLandingRoutes } from '../../domain/suppliedLandingCopy';
import {
  MULTI_LANGUAGE_ZERO_TRACKS,
  type ZeroStartCardItem,
  type ZeroStartTargetLangCode,
} from '../../domain/multiLanguageZeroStartEngine';
import {
  buildHeroTryoutChallenge,
  evaluateHeroTryoutAnswer,
  type HeroTryoutEvaluation,
  type TryoutNativeLang,
} from '../../domain/flagshipLandingShowcase';
import {
  playCelebrationFanfare,
  playCorrectChime,
  playRetryThud,
  playTapPop,
} from '../../utils/soundFx';

const ThreeLanguageGlobe = lazy(() => import('./ThreeLanguageGlobe'));

function CardVisualGlyph({ icon }: { icon: ZeroStartCardItem['visualIcon'] }) {
  const cls = 'h-5 w-5 text-[#38BDF8]';
  switch (icon) {
    case 'wave':
      return <Hand className={cls} aria-hidden="true" />;
    case 'droplet':
      return <Droplet className={cls} aria-hidden="true" />;
    case 'heart':
      return <Heart className={cls} aria-hidden="true" />;
    case 'coffee':
      return <Coffee className={cls} aria-hidden="true" />;
    case 'compass':
      return <Compass className={cls} aria-hidden="true" />;
    case 'users':
      return <Users className={cls} aria-hidden="true" />;
  }
}

function speakLocalizedPhrase(text: string, locale: string, rate: number): void {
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
    utt.rate = rate;
    const voices = window.speechSynthesis.getVoices();
    const prefix = locale.split('-')[0].toLowerCase();
    const match =
      voices.find((v) => v.lang.toLowerCase() === locale.toLowerCase()) ??
      voices.find((v) => v.lang.toLowerCase().startsWith(prefix));
    if (match) utt.voice = match;
    window.speechSynthesis.speak(utt);
  } catch {
    // Graceful no-op when TTS is unavailable
  }
}

export function FlagshipHeroStage() {
  const { lang } = useLanguage();
  const { user, profile } = useAuth();
  const { config, trackEvent } = useCms();
  const { liteMode } = useLandingLiteMode();

  const stageRef = useRef<HTMLDivElement | null>(null);
  const [globeReady, setGlobeReady] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  // Interactive "Try in 15 Seconds" state
  const [targetLang, setTargetLang] = useState<ZeroStartTargetLangCode>('ja');
  const [nativeGuide, setNativeGuide] = useState<TryoutNativeLang>(lang === 'bn' ? 'bn' : 'en');
  const [cardIndex, setCardIndex] = useState(0);
  const [evaluation, setEvaluation] = useState<HeroTryoutEvaluation | null>(null);
  const [speakingRate, setSpeakingRate] = useState<number | null>(null);

  const routes = resolveLandingRoutes(user, profile);

  useEffect(() => {
    setNativeGuide(lang === 'bn' ? 'bn' : 'en');
  }, [lang]);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setReducedMotion(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    if (liteMode || reducedMotion || conn?.saveData || window.innerWidth < 768) {
      setGlobeReady(false);
      return;
    }
    const timer = window.setTimeout(() => setGlobeReady(true), 320);
    return () => window.clearTimeout(timer);
  }, [liteMode, reducedMotion]);

  const challenge = useMemo(
    () => buildHeroTryoutChallenge(targetLang, cardIndex),
    [targetLang, cardIndex]
  );

  const handleSelectLanguage = (code: ZeroStartTargetLangCode) => {
    playTapPop();
    setTargetLang(code);
    setCardIndex(0);
    setEvaluation(null);
  };

  const handlePlayAudio = (rate: 0.75 | 1.0) => {
    playTapPop();
    setSpeakingRate(rate);
    speakLocalizedPhrase(challenge.card.targetText, challenge.track.speechLocale, rate);
    window.setTimeout(() => setSpeakingRate(null), 900);
  };

  const handleChooseOption = (optionId: string) => {
    const result = evaluateHeroTryoutAnswer(challenge, optionId);
    setEvaluation(result);
    if (result.isCorrect) {
      playCorrectChime(2);
      window.setTimeout(() => playCelebrationFanfare(), 160);
      trackEvent('hero_tryout_completed', { targetLang, cardId: challenge.card.id });
    } else {
      playRetryThud();
    }
  };

  const handleNextPhrase = () => {
    playTapPop();
    setCardIndex((prev) => prev + 1);
    setEvaluation(null);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (liteMode || reducedMotion || !stageRef.current) return;
    if (typeof window !== 'undefined' && window.innerWidth < 1024) return;
    const rect = stageRef.current.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    stageRef.current.style.setProperty('--px', `${(nx * 4.5).toFixed(2)}deg`);
    stageRef.current.style.setProperty('--py', `${(-ny * 3.5).toFixed(2)}deg`);
  };

  const handlePointerLeave = () => {
    if (!stageRef.current) return;
    stageRef.current.style.setProperty('--px', '0deg');
    stageRef.current.style.setProperty('--py', '0deg');
  };

  const showThree =
    globeReady && !liteMode && !reducedMotion && config.settings.featureFlags.showThreeGlobe;

  const beginnerDestination = routes.isSignedIn
    ? '/app/beginner'
    : `/register?targetLang=${targetLang}&next=/app/beginner`;

  const displayNativeMeaning =
    nativeGuide === 'bn' ? challenge.card.meaningBn : challenge.card.meaningEn;

  return (
    <section
      id="home"
      aria-label={lang === 'bn' ? 'হিরো সেকশন ও ১৫ সেকেন্ডে ট্রাইআউট' : 'Hero and 15-second live tryout'}
      className="relative overflow-x-clip pb-12 pt-8 sm:pb-16 sm:pt-12 lg:pb-20 lg:pt-14"
    >
      {/* Subtle Architectural Radial Depth (disabled in Lite Mode) */}
      {!liteMode && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 right-[8%] h-[420px] w-[420px] rounded-full bg-[radial-gradient(circle,rgba(14,165,233,0.16)_0%,rgba(99,102,241,0.1)_46%,transparent_72%)] blur-3xl"
        />
      )}

      <div className="relative mx-auto grid max-w-[1240px] grid-cols-1 items-stretch gap-10 px-4 sm:px-6 lg:grid-cols-[1.02fr_0.98fr] lg:gap-12">
        {/* LEFT COLUMN: Dominant Editorial Statement + Primary Action */}
        <div className="flex flex-col justify-center">
          {/* Quiet unboxed metadata line (Zero-Pill Discipline) */}
          <p className="text-[12.5px] font-medium tracking-[0.01em] text-[#7DD3FC]">
            {lang === 'bn'
              ? 'CEFR A1–C2 · ৭টি ভাষা · বাংলা ও গ্লোবাল স্ক্যাফোল্ডিং'
              : 'CEFR A1–C2 · 7 Target Languages · Bangla + Global Scaffolding'}
          </p>

          <h1
            className={`font-display text-balance mt-4 max-w-[600px] text-[clamp(2.25rem,4.1vw,3.55rem)] font-extrabold tracking-[-0.03em] text-white ${
              lang === 'bn' ? 'leading-[1.18]' : 'leading-[1.08]'
            }`}
          >
            {lang === 'bn' ? (
              <>
                শুধু ইংরেজি পড়া নয়,{' '}
                <span className="bg-gradient-to-r from-[#38BDF8] via-[#60A5FA] to-[#A78BFA] bg-clip-text text-transparent">
                  বাস্তবে বলা শুরু করুন।
                </span>
              </>
            ) : (
              <>
                Stop studying languages.{' '}
                <span className="bg-gradient-to-r from-[#38BDF8] via-[#60A5FA] to-[#A78BFA] bg-clip-text text-transparent">
                  Start speaking them.
                </span>
              </>
            )}
          </h1>

          <p className="mt-5 max-w-[540px] text-[15.5px] leading-[1.68] text-[#B8C7E0] sm:text-[16.5px]">
            {lang === 'bn'
              ? 'LINGUAVERSE AI আপনার প্রতিটি পুনরাবৃত্তি ভুল মনে রাখে, বাংলায় কারণ ব্যাখ্যা করে, ৩১টি গেম ও ৮টি ৩ডি আইল্যান্ডে চর্চা করায় এবং বাস্তব কথোপকথনে আত্মবিশ্বাস তৈরি করে।'
              : 'LINGUAVERSE AI tracks your recurring mistakes with animated Memory Nodes, coaches you in Bangla or English, and turns lessons into confident real-world speech across 31 games, 8 interactive realms, and live daily stories.'}
          </p>

          {/* Single Primary CTA + Clean Secondary Anchor */}
          <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center">
            <Link
              to={routes.primaryAuthRoute}
              onClick={() => trackEvent('hero_cta_click', { location: 'hero_primary' })}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#2563EB] px-6 py-3 text-[15px] font-bold text-white shadow-[0_12px_32px_rgba(37,99,235,0.38)] transition-all duration-150 hover:-translate-y-0.5 hover:bg-[#1D4ED8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#38BDF8] whitespace-nowrap"
            >
              <span>
                {routes.isSignedIn
                  ? lang === 'bn'
                    ? 'ওয়ার্কস্পেস খুলুন'
                    : 'Open Workspace'
                  : lang === 'bn'
                    ? 'বিনামূল্যে শুরু করুন'
                    : 'Start Free'}
              </span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>

            <a
              href="#universe"
              onClick={(e) => {
                e.preventDefault();
                document.getElementById('universe')?.scrollIntoView({ behavior: 'smooth' });
              }}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/[0.04] px-5 py-3 text-[14.5px] font-semibold text-[#E2ECFF] transition-colors duration-150 hover:border-[#38BDF8]/50 hover:bg-white/[0.08] whitespace-nowrap"
            >
              <span>
                {lang === 'bn' ? '৮-আইল্যান্ড ইউনিভার্স দেখুন' : 'Explore 8-Island Universe'}
              </span>
            </a>
          </div>

          {/* Honest, Verifiable Architecture Summary Line */}
          <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[12.5px] text-[#94A8C9]">
            <span>{lang === 'bn' ? 'সার্ভার-ভ্যালিডেটেড অগ্রগতি' : 'Server-validated progress'}</span>
            <span aria-hidden="true">·</span>
            <span>{lang === 'bn' ? 'অপ্ট-ইন ভয়েস প্রাইভেসি' : 'Opt-in voice privacy'}</span>
            <span aria-hidden="true">·</span>
            <span>{lang === 'bn' ? 'কোনো ভুয়া রিভিউ নয়' : 'Zero fabricated reviews'}</span>
          </div>
        </div>

        {/* RIGHT COLUMN: 3D Glowing Universe Centerpiece + Playable "Try in 15 Seconds" HUD */}
        <div
          ref={stageRef}
          onPointerMove={handlePointerMove}
          onPointerLeave={handlePointerLeave}
          className="relative flex flex-col justify-center"
        >
          {/* Dedicated 3D Glowing Universe Orbital Dome crowning the HUD */}
          <div
            aria-hidden="true"
            className="relative z-0 mx-auto -mb-10 flex h-[175px] w-full max-w-[440px] items-center justify-center overflow-visible sm:-mb-12 sm:h-[205px]"
          >
            {/* Layered Glowing Orbital Rings */}
            {!liteMode && (
              <>
                <div className="pointer-events-none absolute h-[140px] w-[320px] rounded-full border border-[#38BDF8]/30 shadow-[0_0_28px_rgba(56,189,248,0.2)] sm:w-[390px] [transform:rotateX(70deg)_rotateZ(-10deg)]" />
                <div className="pointer-events-none absolute h-[120px] w-[270px] rounded-full border border-[#818CF8]/30 shadow-[0_0_24px_rgba(129,140,248,0.18)] sm:w-[330px] [transform:rotateX(72deg)_rotateZ(14deg)]" />
              </>
            )}
            <div className="h-[190px] w-[260px] sm:h-[215px] sm:w-[300px]">
              {showThree ? (
                <SafeFeatureBoundary fallback={<GlobeStaticFallback ariaLabel="3D Language Globe" />}>
                  <Suspense fallback={<GlobeStaticFallback ariaLabel="3D Language Globe" />}>
                    <ThreeLanguageGlobe
                      activeFocusIndex={
                        MULTI_LANGUAGE_ZERO_TRACKS.findIndex((t) => t.code === targetLang) % 3
                      }
                      pointerX={0}
                      pointerY={0}
                      ariaLabel="Interactive 3D Language Universe Globe"
                    />
                  </Suspense>
                </SafeFeatureBoundary>
              ) : (
                <GlobeStaticFallback ariaLabel="2.5D Language Universe Globe" />
              )}
            </div>
          </div>

          {/* Crisp Glassmorphic "Try in 15 Seconds" Interactive Tryout Card */}
          <div
            data-testid="hero-tryout-widget"
            className="relative z-10 rounded-2xl border border-white/[0.13] bg-[#0B1222]/84 p-5 shadow-[0_24px_64px_rgba(2,6,18,0.78)] backdrop-blur-xl sm:p-6"
          >
            {/* Header Row: Title + Native Explanation Language Toggle */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-4">
              <div>
                <p className="text-[12px] font-semibold text-[#38BDF8]">
                  {lang === 'bn' ? '১৫ সেকেন্ডে চেষ্টা করুন' : 'Try in 15 Seconds'}
                </p>
                <h2 className="font-display mt-0.5 text-[18px] font-bold text-white">
                  {lang === 'bn'
                    ? 'শূন্য থেকে আপনার প্রথম বাক্য শিখুন'
                    : 'Master your first phrase from zero'}
                </h2>
              </div>

              {/* Native Guide Segmented Switch */}
              <div
                role="group"
                aria-label={lang === 'bn' ? 'ব্যাখ্যার ভাষা' : 'Native explanation language'}
                className="inline-flex items-center rounded-lg border border-white/[0.1] bg-[#070B14] p-0.5"
              >
                <button
                  type="button"
                  onClick={() => {
                    playTapPop();
                    setNativeGuide('bn');
                  }}
                  aria-pressed={nativeGuide === 'bn'}
                  className={`min-h-[34px] rounded-md px-2.5 text-[12px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    nativeGuide === 'bn'
                      ? 'bg-[#2563EB] text-white'
                      : 'text-[#9FB2D1] hover:text-white'
                  }`}
                >
                  বাংলা Guide
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playTapPop();
                    setNativeGuide('en');
                  }}
                  aria-pressed={nativeGuide === 'en'}
                  className={`min-h-[34px] rounded-md px-2.5 text-[12px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    nativeGuide === 'en'
                      ? 'bg-[#2563EB] text-white'
                      : 'text-[#9FB2D1] hover:text-white'
                  }`}
                >
                  English Guide
                </button>
              </div>
            </div>

            {/* Target Language Picker (All 7 Real Languages) */}
            <div className="mt-4">
              <p className="text-[12px] font-medium text-[#94A8C9]">
                {nativeGuide === 'bn' ? 'শেখার ভাষা বেছে নিন:' : 'Pick a target language:'}
              </p>
              <div
                role="tablist"
                aria-label="Target languages"
                className="mt-2 flex flex-wrap gap-1.5"
              >
                {MULTI_LANGUAGE_ZERO_TRACKS.map((track) => {
                  const selected = track.code === targetLang;
                  return (
                    <button
                      key={track.code}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      onClick={() => handleSelectLanguage(track.code)}
                      className={`min-h-[36px] rounded-lg border px-2.5 py-1.5 text-[12.5px] font-semibold transition-all duration-150 cursor-pointer whitespace-nowrap ${
                        selected
                          ? 'border-[#38BDF8] bg-[#38BDF8]/15 text-white'
                          : 'border-white/[0.08] bg-white/[0.03] text-[#B8C7E0] hover:border-white/25 hover:text-white'
                      }`}
                    >
                      {track.englishName}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Active Audio / Visual Phrase Card */}
            <div className="mt-4 rounded-xl border border-white/[0.09] bg-[#070B14]/90 p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#0EA5E9]/14 border border-[#38BDF8]/25">
                    <CardVisualGlyph icon={challenge.card.visualIcon} />
                  </span>
                  <div className="min-w-0">
                    <p
                      dir={challenge.track.direction}
                      className="font-display text-[21px] font-extrabold leading-snug text-white sm:text-[23px]"
                    >
                      {challenge.card.targetText}
                    </p>
                    <p className="mt-0.5 text-[13px] font-medium text-[#7DD3FC]">
                      {challenge.card.romanization}
                      <span className="mx-1.5 text-[#526586]" aria-hidden="true">
                        ·
                      </span>
                      <span className="font-mono text-[12px] text-[#94A8C9]">
                        {challenge.card.ipa}
                      </span>
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handlePlayAudio(0.75)}
                    aria-label={`Listen slowly to ${challenge.card.targetText}`}
                    className={`inline-flex min-h-[38px] items-center gap-1 rounded-lg border px-2.5 text-[12px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      speakingRate === 0.75
                        ? 'border-[#38BDF8] bg-[#38BDF8]/20 text-white'
                        : 'border-white/12 bg-white/[0.04] text-[#CBD8EE] hover:border-[#38BDF8]/50 hover:text-white'
                    }`}
                  >
                    <Volume2 className="h-3.5 w-3.5 text-[#38BDF8]" aria-hidden="true" />
                    <span className="tabular-nums">0.75x</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handlePlayAudio(1.0)}
                    aria-label={`Listen at natural speed to ${challenge.card.targetText}`}
                    className={`inline-flex min-h-[38px] items-center gap-1 rounded-lg border px-2.5 text-[12px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      speakingRate === 1.0
                        ? 'border-[#38BDF8] bg-[#38BDF8]/20 text-white'
                        : 'border-white/12 bg-white/[0.04] text-[#CBD8EE] hover:border-[#38BDF8]/50 hover:text-white'
                    }`}
                  >
                    <Volume2 className="h-3.5 w-3.5 text-[#38BDF8]" aria-hidden="true" />
                    <span className="tabular-nums">1.0x</span>
                  </button>
                </div>
              </div>

              {/* 1-Tap Quick Meaning Check */}
              <div className="mt-4 border-t border-white/[0.07] pt-3.5">
                <p className="text-[12.5px] font-semibold text-[#D6E2F5]">
                  {nativeGuide === 'bn'
                    ? challenge.promptQuestionBn
                    : challenge.promptQuestionEn}
                </p>

                <div className="mt-2.5 grid grid-cols-1 gap-2">
                  {challenge.options.map((opt) => {
                    const isPicked = evaluation?.selectedId === opt.id;
                    const showRight = evaluation?.isCorrect && opt.isCorrect;
                    const showWrong = isPicked && !opt.isCorrect;

                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => handleChooseOption(opt.id)}
                        className={`flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-left text-[13.5px] font-semibold transition-all duration-150 cursor-pointer ${
                          showRight
                            ? 'border-[#10B981] bg-[#10B981]/15 text-[#D1FAE5]'
                            : showWrong
                              ? 'border-[#F59E0B] bg-[#F59E0B]/12 text-[#FEF3C7]'
                              : 'border-white/[0.1] bg-white/[0.03] text-[#E6EEFC] hover:border-[#38BDF8]/55 hover:bg-white/[0.06]'
                        }`}
                      >
                        <span>{nativeGuide === 'bn' ? opt.labelBn : opt.labelEn}</span>
                        {showRight && (
                          <CheckCircle2 className="h-4 w-4 shrink-0 text-[#10B981]" aria-hidden="true" />
                        )}
                        {showWrong && (
                          <XCircle className="h-4 w-4 shrink-0 text-[#F59E0B]" aria-hidden="true" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Feedback & Seamless Continuation */}
              {evaluation && (
                <div
                  role="status"
                  aria-live="polite"
                  className={`mt-3.5 rounded-xl border p-3.5 ${
                    evaluation.isCorrect
                      ? 'border-[#10B981]/40 bg-[#10B981]/10'
                      : 'border-[#F59E0B]/35 bg-[#F59E0B]/10'
                  }`}
                >
                  <p className="text-[13px] font-semibold leading-relaxed text-white">
                    {nativeGuide === 'bn' ? evaluation.feedbackBn : evaluation.feedbackEn}
                  </p>
                  <p className="mt-1.5 text-[12px] text-[#B8C7E0]">
                    <span className="font-semibold text-[#7DD3FC]">
                      {nativeGuide === 'bn' ? 'বাস্তব ব্যবহার:' : 'In context:'}
                    </span>{' '}
                    <span dir={challenge.track.direction}>{challenge.card.chunkExample}</span>
                    {nativeGuide === 'bn' && ` — ${displayNativeMeaning}`}
                  </p>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={handleNextPhrase}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.05] px-3 py-1.5 text-[12.5px] font-semibold text-white hover:border-[#38BDF8]/60 cursor-pointer whitespace-nowrap"
                    >
                      <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{nativeGuide === 'bn' ? 'আরেকটি বাক্য' : 'Next Phrase'}</span>
                    </button>

                    <Link
                      to={beginnerDestination}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#10B981] px-3.5 py-1.5 text-[12.5px] font-bold text-[#04120D] transition-colors hover:bg-[#34D399] whitespace-nowrap"
                    >
                      <span>
                        {nativeGuide === 'bn'
                          ? `${challenge.track.englishName} জিরো-স্টুডিও খুলুন`
                          : `Continue ${challenge.track.englishName} Free`}
                      </span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              )}
            </div>

            {/* Quiet footer cue */}
            <div className="mt-3.5 flex items-center justify-between gap-2 text-[12px] text-[#8DA2C4]">
              <span>
                {challenge.track.scriptFamily} script · {challenge.track.cards.length} starter cards
              </span>
              <Link
                to={beginnerDestination}
                className="font-semibold text-[#38BDF8] hover:text-[#7DD3FC] whitespace-nowrap"
              >
                {lang === 'bn' ? 'সব ৭টি ভাষা দেখুন →' : 'Open Zero-to-Fluency →'}
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
