import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Flame,
  RefreshCw,
  Shield,
  Sparkles,
  Volume2,
  XCircle,
  Zap,
} from 'lucide-react';
import type { UILanguage } from '../../types/domain';
import {
  computeComboState,
  selectFreshUnseenSentences,
  type FreshSentenceItem,
  type InfiniteTargetLang,
} from '../../domain/infiniteContentEngine';
import { shuffleItemsWithSeed } from '../../domain/freshContentEngine';
import { fetchFreshSentences, markFreshContentSeen } from '../../services/prd90Api';
import { ConfettiBurst } from '../gamification/ConfettiBurst';
import {
  playCelebrationFanfare,
  playCorrectChime,
  playRetryThud,
  playTapPop,
} from '../../utils/soundFx';

interface InfiniteSentenceSprintWidgetProps {
  lang: UILanguage;
  initialTargetLang?: InfiniteTargetLang;
}

const TARGET_LANG_TABS: ReadonlyArray<{
  code: InfiniteTargetLang;
  short: string;
  bcp47: string;
}> = [
  { code: 'en', short: 'EN', bcp47: 'en-US' },
  { code: 'es', short: 'ES', bcp47: 'es-ES' },
  { code: 'fr', short: 'FR', bcp47: 'fr-FR' },
  { code: 'de', short: 'DE', bcp47: 'de-DE' },
  { code: 'ja', short: 'JA', bcp47: 'ja-JP' },
  { code: 'ko', short: 'KO', bcp47: 'ko-KR' },
  { code: 'ar', short: 'AR', bcp47: 'ar-SA' },
  { code: 'bn', short: 'BN', bcp47: 'bn-BD' },
];

const SCENARIO_LABELS: Record<FreshSentenceItem['scenarioTag'], { en: string; bn: string }> = {
  street_food: { en: 'Street Food', bn: 'স্ট্রিট ফুড' },
  travel_surprise: { en: 'Travel Surprise', bn: 'ভ্রমণ টুইস্ট' },
  remote_work: { en: 'Remote Call', bn: 'রিমোট মিটিং' },
  job_interview: { en: 'Interview', bn: 'ইন্টারভিউ' },
  cafe_social: { en: 'Cafe Social', bn: 'ক্যাফে আড্ডা' },
  movie_idiom: { en: 'Real Idiom', bn: 'বাস্তব বাগধারা' },
  negotiation: { en: 'Smart Deal', bn: 'দরদাম' },
  everyday_life: { en: 'Everyday Life', bn: 'দৈনন্দিন জীবন' },
};

export function InfiniteSentenceSprintWidget({
  lang,
  initialTargetLang = 'en',
}: InfiniteSentenceSprintWidgetProps) {
  const [targetLang, setTargetLang] = useState<InfiniteTargetLang>(initialTargetLang);
  const [items, setItems] = useState<FreshSentenceItem[]>(
    () => selectFreshUnseenSentences({ targetLang: initialTargetLang, count: 4 }).items
  );
  const [activeIndex, setActiveIndex] = useState(0);
  const [loading, setLoading] = useState(false);
  const [seenHashesLocal, setSeenHashesLocal] = useState<string[]>([]);
  const [serverSeenCount, setServerSeenCount] = useState(0);
  const [aiGeneratedCount, setAiGeneratedCount] = useState(0);

  // Fun-First Combo & Gamification State
  const [comboCount, setComboCount] = useState(0);
  const [sprintPoints, setSprintPoints] = useState(0);
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [showXray, setShowXray] = useState(false);
  const [showTwist, setShowTwist] = useState(false);
  const [celebrateBurst, setCelebrateBurst] = useState(false);

  const loadBatch = useCallback(
    async (
      code: InfiniteTargetLang,
      forceRefresh = false,
      markCurrentHashes: string[] = []
    ) => {
      setLoading(true);
      setSelectedOption(null);
      setShowXray(false);
      setShowTwist(false);
      try {
        if (markCurrentHashes.length > 0) {
          await markFreshContentSeen(markCurrentHashes).catch(() => {});
        }
        const res = await fetchFreshSentences({
          targetLang: code,
          count: 4,
          refresh: forceRefresh,
        });
        if (res.items && res.items.length > 0) {
          setItems(res.items);
          setActiveIndex(0);
          setServerSeenCount(res.seenCount);
          setAiGeneratedCount(res.aiGeneratedCount);
          return;
        }
      } catch {
        // Offline or network hiccup — seamlessly fall back to deduplicated local pool
      } finally {
        setLoading(false);
      }
      const nextSeen = new Set([...seenHashesLocal, ...markCurrentHashes]);
      const local = selectFreshUnseenSentences({
        targetLang: code,
        excludeHashes: nextSeen,
        count: 4,
        seed: `${code}:${Date.now()}`,
      });
      setItems(local.items);
      setActiveIndex(0);
    },
    [seenHashesLocal]
  );

  useEffect(() => {
    void loadBatch(targetLang, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [targetLang]);

  const currentItem = items[activeIndex] ?? items[0] ?? null;

  const shuffledOptions = useMemo(() => {
    if (!currentItem) return [];
    return shuffleItemsWithSeed(
      [currentItem.canonicalAnswer, ...currentItem.distractors.slice(0, 3)],
      `opt:${currentItem.contentHash}`
    );
  }, [currentItem]);

  const comboState = useMemo(() => computeComboState(comboCount), [comboCount]);

  const speakCurrent = (rate = 0.94) => {
    if (!currentItem) return;
    playTapPop();
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(currentItem.targetText);
      const langMeta = TARGET_LANG_TABS.find((t) => t.code === currentItem.targetLang);
      utter.lang = langMeta?.bcp47 ?? 'en-US';
      utter.rate = rate;
      window.speechSynthesis.speak(utter);
    } catch {
      // Headless or restricted speech synthesis
    }
  };

  const handleChooseOption = (option: string) => {
    if (!currentItem || selectedOption !== null) return;
    setSelectedOption(option);
    const isCorrect = option === currentItem.canonicalAnswer;

    if (isCorrect) {
      const nextCombo = comboCount + 1;
      const nextState = computeComboState(nextCombo);
      setComboCount(nextCombo);
      setSprintPoints((prev) => prev + 10 * nextState.multiplier);
      setSeenHashesLocal((prev) =>
        prev.includes(currentItem.contentHash) ? prev : [...prev, currentItem.contentHash]
      );
      void markFreshContentSeen([currentItem.contentHash])
        .then((res) => setServerSeenCount(res.seenCount))
        .catch(() => {});

      if (nextCombo === 5 || nextCombo === 6) {
        playCelebrationFanfare();
        setCelebrateBurst(true);
        window.setTimeout(() => setCelebrateBurst(false), 1600);
      } else {
        playCorrectChime(Math.min(4, nextState.multiplier));
      }
    } else {
      setComboCount(0);
      playRetryThud();
    }
  };

  const handleNextFreshSentence = () => {
    playTapPop();
    const playedHash = currentItem?.contentHash;
    if (playedHash && !seenHashesLocal.includes(playedHash)) {
      setSeenHashesLocal((prev) => [...prev, playedHash]);
    }
    if (activeIndex + 1 < items.length) {
      setActiveIndex((idx) => idx + 1);
      setSelectedOption(null);
      setShowXray(false);
      setShowTwist(false);
    } else {
      const hashes = items.map((i) => i.contentHash);
      void loadBatch(targetLang, true, hashes);
    }
  };

  const isAnsweredCorrectly =
    currentItem !== null && selectedOption === currentItem.canonicalAnswer;

  return (
    <section
      aria-label={lang === 'bn' ? 'অসীম ফ্রেশ সেন্টেন্স স্প্রিন্ট' : 'Infinite Fresh Sentence Sprint'}
      data-testid="infinite-sentence-sprint"
      className="lv-glass-stage relative overflow-hidden rounded-2xl p-5 sm:p-6"
    >
      <ConfettiBurst
        active={celebrateBurst}
        xpLabel={
          comboState.mysteryShieldUnlocked
            ? lang === 'bn'
              ? 'স্ট্রিক শিল্ড আনলক! ৫x কম্বো'
              : 'Mystery Streak Shield Unlocked!'
            : null
        }
      />

      {/* Header & Live Combo HUD */}
      <div className="flex flex-col gap-4 border-b border-white/10 pb-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-cyan-300">
            <Sparkles className="h-4 w-4 text-cyan-300" aria-hidden="true" />
            <span className="font-semibold">
              {lang === 'bn'
                ? 'অসীম অটো-ফ্রেশ সেন্টেন্স ইঞ্জিন (কখনো পুরোনো হয় না)'
                : 'Infinite Auto-Fresh Sentence Sprint (Zero Repeat Engine)'}
            </span>
            {aiGeneratedCount > 0 && (
              <span className="font-mono text-[11px] text-violet-300">
                · +{aiGeneratedCount} Live AI
              </span>
            )}
          </div>
          <h2 className="mt-1 font-portal text-lg font-bold text-white sm:text-xl">
            {lang === 'bn'
              ? 'মজার বাস্তব পরিস্থিতিতে খেলতে খেলতে নতুন বাক্য আয়ত্ত করুন'
              : 'Master fresh, funny real-life sentences — never repeat mastered drills'}
          </h2>
        </div>

        {/* Live Combo Multiplier + Mystery Streak Shield Meter */}
        <div className="flex flex-wrap items-center gap-3">
          <div
            data-testid="infinite-combo-hud"
            className="flex items-center gap-3 rounded-xl border border-cyan-400/30 bg-[#070E24]/90 px-3.5 py-2"
          >
            <div className="flex items-center gap-1.5">
              <Flame
                className={`h-4 w-4 ${
                  comboState.multiplier >= 3 ? 'text-amber-400' : 'text-cyan-300'
                }`}
                aria-hidden="true"
              />
              <span className="font-mono text-sm font-bold text-white tabular-nums">
                {comboState.multiplier}x
              </span>
            </div>
            <div className="h-4 w-px bg-slate-700" aria-hidden="true" />
            <div className="min-w-[108px]">
              <div className="flex items-center justify-between text-[10px] text-slate-300">
                <span className="inline-flex items-center gap-1">
                  <Shield className="h-3 w-3 text-emerald-400" aria-hidden="true" />
                  {lang === 'bn' ? 'শিল্ড' : 'Shield'}
                </span>
                <span className="font-mono tabular-nums">{comboState.shieldProgressPercent}%</span>
              </div>
              <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-cyan-400 via-indigo-400 to-emerald-400 transition-all duration-300"
                  style={{ width: `${comboState.shieldProgressPercent}%` }}
                />
              </div>
            </div>
            <div className="h-4 w-px bg-slate-700" aria-hidden="true" />
            <span className="font-mono text-xs font-semibold text-emerald-300 tabular-nums">
              {sprintPoints} pts
            </span>
          </div>
        </div>
      </div>

      {/* 8-Language Instant Switcher + Load Fresh Batch */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
        <div
          role="tablist"
          aria-label="Infinite sentence target language"
          className="flex flex-wrap items-center gap-1 rounded-xl border border-slate-800 bg-[#060B1D] p-1"
        >
          {TARGET_LANG_TABS.map((t) => {
            const active = t.code === targetLang;
            return (
              <button
                key={t.code}
                type="button"
                role="tab"
                aria-selected={active}
                data-testid={`infinite-lang-${t.code}`}
                onClick={() => {
                  playTapPop();
                  setTargetLang(t.code);
                }}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold cursor-pointer transition-colors ${
                  active
                    ? 'bg-gradient-to-r from-cyan-500 to-violet-600 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {t.short}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 text-xs text-slate-400">
          <span className="font-mono tabular-nums">
            {lang === 'bn'
              ? `সম্পন্ন: ${Math.max(serverSeenCount, seenHashesLocal.length)}`
              : `Seen unique: ${Math.max(serverSeenCount, seenHashesLocal.length)}`}
          </span>
          <button
            type="button"
            disabled={loading}
            data-testid="infinite-refresh-batch-btn"
            onClick={() => void loadBatch(targetLang, true, items.map((i) => i.contentHash))}
            className="lv-tactile-btn inline-flex items-center gap-1.5 rounded-xl border border-cyan-400/35 bg-[#0A1434] px-3 py-1.5 text-xs font-semibold text-cyan-200 hover:border-cyan-300 disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>{lang === 'bn' ? 'নতুন ফ্রেশ ব্যাচ আনুন' : 'Load Fresh Batch'}</span>
          </button>
        </div>
      </div>

      {/* Active Fresh Sentence Play Card */}
      {currentItem && (
        <div
          key={currentItem.contentHash}
          data-content-hash={currentItem.contentHash}
          data-testid="infinite-sentence-card"
          className="mt-4 rounded-2xl border border-cyan-400/25 bg-[#070E24]/95 p-4 sm:p-5 space-y-4"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <p className="font-mono text-[11px] uppercase tracking-wider text-cyan-300">
                {currentItem.cefr} · {SCENARIO_LABELS[currentItem.scenarioTag][lang]} · #
                {activeIndex + 1}/{items.length}
                {currentItem.idiomSpotlight ? ` · ${currentItem.idiomSpotlight}` : ''}
              </p>
              <p className="text-base font-bold leading-relaxed text-white sm:text-lg">
                “{currentItem.targetText}”
              </p>
              <p className="font-mono text-xs text-slate-400">{currentItem.phonetic}</p>
              <p className="text-xs leading-relaxed text-cyan-200">
                {lang === 'bn' ? currentItem.nativeGlossBn : currentItem.nativeGlossEn}
              </p>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => speakCurrent(0.95)}
                className="lv-tactile-btn inline-flex items-center gap-1.5 rounded-xl border border-cyan-400/40 bg-cyan-500/10 px-3 py-2 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/20 cursor-pointer"
              >
                <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>1.0x</span>
              </button>
              <button
                type="button"
                onClick={() => speakCurrent(0.74)}
                className="lv-tactile-btn inline-flex items-center gap-1 rounded-xl border border-slate-700 bg-[#0B1433] px-2.5 py-2 text-xs font-semibold text-violet-200 hover:border-violet-400 cursor-pointer"
              >
                <span>0.75x</span>
              </button>
            </div>
          </div>

          {/* Interactive Micro-Challenge */}
          <div className="rounded-xl border border-slate-800 bg-[#050A1C] p-3.5 space-y-3">
            <p className="text-xs font-semibold text-slate-100">
              {lang === 'bn' ? currentItem.quizPromptBn : currentItem.quizPromptEn}
            </p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {shuffledOptions.map((opt) => {
                const isPicked = selectedOption === opt;
                const isRight = opt === currentItem.canonicalAnswer;
                const reveal = selectedOption !== null;
                let cls =
                  'border-slate-800 bg-[#0A132F] text-slate-200 hover:border-cyan-400/50 hover:text-white';
                if (reveal && isRight) {
                  cls = 'border-emerald-400 bg-emerald-950/50 text-emerald-100 font-semibold';
                } else if (reveal && isPicked && !isRight) {
                  cls = 'border-rose-400 bg-rose-950/50 text-rose-100';
                }
                return (
                  <button
                    key={opt}
                    type="button"
                    data-testid="infinite-quiz-option"
                    disabled={reveal}
                    onClick={() => handleChooseOption(opt)}
                    className={`lv-tactile-btn flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-left text-xs transition-colors cursor-pointer disabled:cursor-default ${cls}`}
                  >
                    <span>{opt}</span>
                    {reveal && isRight && (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-300" aria-hidden="true" />
                    )}
                    {reveal && isPicked && !isRight && (
                      <XCircle className="h-4 w-4 shrink-0 text-rose-300" aria-hidden="true" />
                    )}
                  </button>
                );
              })}
            </div>

            {selectedOption !== null && (
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
                <span
                  className={
                    isAnsweredCorrectly
                      ? 'font-semibold text-emerald-300'
                      : 'font-semibold text-amber-300'
                  }
                >
                  {isAnsweredCorrectly
                    ? lang === 'bn'
                      ? `চমৎকার! ${comboState.tierLabelBn}`
                      : `Awesome! ${comboState.tierLabelEn}`
                    : lang === 'bn'
                      ? `সঠিক উত্তর: "${currentItem.canonicalAnswer}"`
                      : `Natural answer: "${currentItem.canonicalAnswer}"`}
                </span>
                <button
                  type="button"
                  data-testid="infinite-next-sentence-btn"
                  onClick={handleNextFreshSentence}
                  className="lv-glow-cta inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-white cursor-pointer"
                >
                  <Zap className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {lang === 'bn' ? 'পরবর্তী নতুন বাক্য →' : 'Next Fresh Sentence →'}
                  </span>
                </button>
              </div>
            )}
          </div>

          {/* Interactive Grammar X-Ray & Plot-Twist Bonus Controls */}
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <button
              type="button"
              onClick={() => {
                playTapPop();
                setShowXray((v) => !v);
              }}
              className="inline-flex items-center gap-1 font-semibold text-violet-300 hover:text-violet-200 cursor-pointer"
            >
              <span>{lang === 'bn' ? 'গ্রামার এক্স-রে (বাংলা ↔ টার্গেট)' : 'Grammar X-Ray (Bangla ↔ Target)'}</span>
              {showXray ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            </button>
            <button
              type="button"
              onClick={() => {
                playTapPop();
                setShowTwist((v) => !v);
              }}
              className="inline-flex items-center gap-1 font-semibold text-amber-300 hover:text-amber-200 cursor-pointer"
            >
              <span>{lang === 'bn' ? 'প্লট-টুইস্ট চ্যালেঞ্জ দেখুন' : 'Reveal Real-Life Plot Twist'}</span>
              {showTwist ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            </button>
          </div>

          {showXray && currentItem.grammarXray.length > 0 && (
            <div className="grid grid-cols-1 gap-2 rounded-xl border border-violet-500/30 bg-violet-950/25 p-3 sm:grid-cols-3">
              {currentItem.grammarXray.map((chunk, idx) => (
                <div key={`${chunk.token}-${idx}`} className="rounded-lg border border-violet-400/20 bg-[#080E25] p-2.5">
                  <div className="font-mono text-[10px] uppercase tracking-wider text-violet-300">
                    {chunk.role}
                  </div>
                  <div className="mt-0.5 text-xs font-bold text-white">{chunk.token}</div>
                  <div className="mt-0.5 text-[11px] text-cyan-200">{chunk.banglaMirror}</div>
                  <p className="mt-1 text-[11px] text-slate-400">{chunk.tipEn}</p>
                </div>
              ))}
            </div>
          )}

          {showTwist && (
            <div className="rounded-xl border border-amber-400/30 bg-amber-950/25 px-3.5 py-2.5 text-xs text-amber-100">
              <p className="font-semibold text-amber-300">
                {lang === 'bn' ? 'অপ্রত্যাশিত বাস্তব টুইস্ট:' : 'Unscripted Real-Life Twist:'}
              </p>
              <p className="mt-1 leading-relaxed">
                {lang === 'bn' ? currentItem.twistPromptBn : currentItem.twistPromptEn}
              </p>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
