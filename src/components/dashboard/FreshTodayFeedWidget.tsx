import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  BookmarkPlus,
  CheckCircle2,
  Flame,
  Globe2,
  MessageSquare,
  RefreshCw,
  Swords,
  Volume2,
} from 'lucide-react';
import type { UILanguage } from '../../types/domain';
import {
  buildFreshTodayFeed,
  type FreshDailyVocabDrop,
  type FreshTodayFeedBundle,
} from '../../domain/freshContentEngine';
import {
  MULTI_LANGUAGE_ZERO_TRACKS,
  type ZeroStartTargetLangCode,
} from '../../domain/multiLanguageZeroStartEngine';
import { fetchFreshTodayFeed } from '../../services/prd90Api';
import { addVocabularyCard } from '../../services/p3Api';
import { playCorrectChime, playTapPop } from '../../utils/soundFx';

interface FreshTodayFeedWidgetProps {
  lang: UILanguage;
  initialTargetLang?: string;
  onSelectTargetLang?: (code: ZeroStartTargetLangCode) => void;
}

export function FreshTodayFeedWidget({
  lang,
  initialTargetLang = 'en',
  onSelectTargetLang,
}: FreshTodayFeedWidgetProps) {
  const safeInitial = (['en', 'es', 'fr', 'de', 'ja', 'ko', 'ar'].includes(
    initialTargetLang.toLowerCase().slice(0, 2)
  )
    ? initialTargetLang.toLowerCase().slice(0, 2)
    : 'en') as ZeroStartTargetLangCode;

  const [targetLang, setTargetLang] = useState<ZeroStartTargetLangCode>(safeInitial);
  const [feed, setFeed] = useState<FreshTodayFeedBundle>(() =>
    buildFreshTodayFeed({ targetLang: safeInitial })
  );
  const [loading, setLoading] = useState(false);
  const [savedVocabIds, setSavedVocabIds] = useState<Record<string, boolean>>({});
  const [savingVocabId, setSavingVocabId] = useState<string | null>(null);
  const [pickedReplyId, setPickedReplyId] = useState<string | null>(null);

  const loadFeed = useCallback(async (code: ZeroStartTargetLangCode) => {
    setLoading(true);
    try {
      const res = await fetchFreshTodayFeed({ targetLang: code });
      if (res.feed) setFeed(res.feed);
    } catch {
      setFeed(buildFreshTodayFeed({ targetLang: code }));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadFeed(targetLang);
  }, [loadFeed, targetLang]);

  const handleLanguageChange = (code: ZeroStartTargetLangCode) => {
    playTapPop();
    setTargetLang(code);
    setPickedReplyId(null);
    onSelectTargetLang?.(code);
  };

  const speakPhrase = (text: string) => {
    playTapPop();
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = 'en-US';
      utter.rate = 0.94;
      window.speechSynthesis.speak(utter);
    } catch {
      // Ignore if speech synthesis is unavailable
    }
  };

  const handleSaveVocabDrop = async (drop: FreshDailyVocabDrop) => {
    if (savingVocabId || savedVocabIds[drop.id]) return;
    setSavingVocabId(drop.id);
    try {
      await addVocabularyCard({
        word: drop.word,
        phoneticHint: drop.ipa,
        meaningEn: drop.meaningEn,
        meaningBn: drop.meaningBn,
        exampleSentence: drop.exampleSentence,
        difficulty: drop.cefr === 'B2' ? 'hard' : drop.cefr === 'B1' ? 'medium' : 'easy',
        sourceType: 'manual',
      });
      playCorrectChime(2);
      setSavedVocabIds((prev) => ({ ...prev, [drop.id]: true }));
    } catch {
      // Keep UI responsive even if deck already contains word
      setSavedVocabIds((prev) => ({ ...prev, [drop.id]: true }));
    } finally {
      setSavingVocabId(null);
    }
  };

  const pickedReply = feed.trendingDialogue.suggestedReplies.find((r) => r.id === pickedReplyId);

  return (
    <section
      aria-label={lang === 'bn' ? 'আজকের নতুন কন্টেন্ট ফিড' : 'Fresh Today Live Content Feed'}
      className="lv-glass-stage rounded-2xl p-5 sm:p-6"
    >
      {/* Header & Multi-Language Quick Switcher */}
      <div className="flex flex-col gap-4 border-b border-white/10 pb-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-sky-300">
            <Flame className="h-4 w-4 text-amber-400" aria-hidden="true" />
            <span className="font-semibold">
              {lang === 'bn' ? 'আজকের ফ্রেশ চ্যালেঞ্জ ফিড' : 'Fresh Today Live Feed'}
            </span>
            <span aria-hidden="true" className="text-slate-500">·</span>
            <span className="font-mono text-slate-400 tabular-nums">{feed.dateKey}</span>
          </div>
          <h2 className="mt-1 text-lg font-bold tracking-tight text-white text-balance">
            {lang === 'bn'
              ? 'প্রতিদিন নতুন গল্প, বাস্তব ডায়ালগ ও লাইভ গেম চ্যালেঞ্জ'
              : 'New daily stories, real-world dialogues & rotating challenges'}
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            {lang === 'bn' ? feed.freshBannerNoteBn : feed.freshBannerNoteEn}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Target language quick selector"
            className="flex flex-wrap items-center gap-1 rounded-xl border border-slate-800 bg-[#070B14]/90 p-1"
          >
            {MULTI_LANGUAGE_ZERO_TRACKS.map((track) => {
              const active = track.code === targetLang;
              return (
                <button
                  key={track.code}
                  type="button"
                  onClick={() => handleLanguageChange(track.code)}
                  className={`lv-tactile-btn rounded-lg px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-sky-600 text-white shadow-sm'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {track.shortTag}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            onClick={() => void loadFeed(targetLang)}
            disabled={loading}
            aria-label="Refresh daily feed"
            className="lv-tactile-btn inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-[#0A1128] px-3 py-2 text-xs font-semibold text-slate-200 hover:border-sky-500 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>{lang === 'bn' ? 'রিফ্রেশ' : 'Refresh'}</span>
          </button>
        </div>
      </div>

      {/* 3-Column Live Fresh Content Grid */}
      <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Card 1: Fresh Daily Story -> Immersion Reader */}
        <article className="flex flex-col justify-between rounded-xl border border-slate-800/90 bg-[#090F22]/90 p-4">
          <div>
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span className="inline-flex items-center gap-1.5 font-semibold text-sky-300">
                <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                {lang === 'bn' ? 'আজকের মিনি গল্প' : 'Daily Mini-Story'}
              </span>
              <span className="font-mono text-[11px]">{feed.dailyStory.cefr} · {feed.dailyStory.topic}</span>
            </div>
            <h3 className="mt-2.5 text-sm font-bold text-white">
              {lang === 'bn' ? feed.dailyStory.titleBn : feed.dailyStory.titleEn}
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-slate-300">
              {feed.dailyStory.sentences[0]?.targetText}
            </p>
            <p className="mt-1.5 text-[11px] text-slate-400">
              {feed.dailyStory.sentences[0]?.nativeTranslationBn}
            </p>
            <p className="mt-2.5 text-[11px] text-slate-500">
              {lang === 'bn' ? 'হাইলাইট শব্দ:' : 'Spotlight words:'}{' '}
              <span className="text-sky-300">
                {feed.dailyStory.spotlightWords.map((w) => w.word).join(' · ')}
              </span>
            </p>
          </div>
          <div className="mt-4 flex items-center justify-between border-t border-slate-800/80 pt-3">
            <span className="text-[11px] text-slate-500 truncate max-w-[160px]">
              {feed.dailyStory.sourceAttribution}
            </span>
            <Link
              to="/app/reader"
              className="inline-flex items-center gap-1 text-xs font-semibold text-sky-300 hover:text-sky-200 whitespace-nowrap"
            >
              <span>{lang === 'bn' ? 'রিডারে পড়ুন' : 'Read Story'}</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </article>

        {/* Card 2: Interactive Trending Real-World Dialogue */}
        <article className="flex flex-col justify-between rounded-xl border border-slate-800/90 bg-[#090F22]/90 p-4">
          <div>
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span className="inline-flex items-center gap-1.5 font-semibold text-violet-300">
                <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                {lang === 'bn' ? 'ট্রেন্ডিং রোলপ্লে' : 'Trending Dialogue'}
              </span>
              <span className="font-mono text-[11px]">{feed.trendingDialogue.cefr}</span>
            </div>
            <h3 className="mt-2.5 text-sm font-bold text-white">
              {lang === 'bn' ? feed.trendingDialogue.titleBn : feed.trendingDialogue.titleEn}
            </h3>
            <div className="mt-2.5 rounded-lg border border-slate-800 bg-[#0D1530] p-2.5">
              <div className="text-[11px] font-semibold text-violet-300">
                {feed.trendingDialogue.speakerName}
              </div>
              <p className="mt-1 text-xs text-slate-100">“{feed.trendingDialogue.openingLine}”</p>
            </div>
            <div className="mt-2.5 space-y-1.5">
              {feed.trendingDialogue.suggestedReplies.map((reply) => {
                const chosen = pickedReplyId === reply.id;
                return (
                  <button
                    key={reply.id}
                    type="button"
                    onClick={() => {
                      setPickedReplyId(reply.id);
                      if (reply.natural) playCorrectChime(2);
                      else playTapPop();
                    }}
                    className={`lv-tactile-btn w-full rounded-lg border px-2.5 py-2 text-left text-[11px] leading-snug cursor-pointer ${
                      chosen
                        ? reply.natural
                          ? 'border-emerald-500/70 bg-emerald-950/40 text-emerald-100'
                          : 'border-amber-500/70 bg-amber-950/40 text-amber-100'
                        : 'border-slate-800 bg-[#070C1D] text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    {reply.text}
                  </button>
                );
              })}
            </div>
            {pickedReply && (
              <p className="mt-2 text-[11px] text-slate-300">
                <span className={pickedReply.natural ? 'font-semibold text-emerald-300' : 'font-semibold text-amber-300'}>
                  {pickedReply.natural ? 'Natural · ' : 'Tip · '}
                </span>
                {lang === 'bn' ? pickedReply.feedbackBn : pickedReply.feedbackEn}
              </p>
            )}
          </div>
          <div className="mt-4 flex items-center justify-end border-t border-slate-800/80 pt-3">
            <Link
              to="/app/transfer"
              className="inline-flex items-center gap-1 text-xs font-semibold text-violet-300 hover:text-violet-200 whitespace-nowrap"
            >
              <span>{lang === 'bn' ? 'ট্রান্সফার ল্যাবে প্র্যাকটিস' : 'Open Roleplay Stage'}</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </article>

        {/* Card 3: Daily Vocab Drop + Rotating Boss Challenge + Zero-Start Track */}
        <article className="flex flex-col justify-between rounded-xl border border-slate-800/90 bg-[#090F22]/90 p-4">
          <div>
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-300">
                <Swords className="h-3.5 w-3.5" aria-hidden="true" />
                {lang === 'bn' ? 'ডেইলি ভোকাব ও বস মিশন' : 'Vocab Drop & Boss Quest'}
              </span>
              <span className="font-mono text-[11px]">{feed.vocabDrops.length} chunks</span>
            </div>

            <div className="mt-2.5 space-y-2">
              {feed.vocabDrops.map((drop) => {
                const isSaved = Boolean(savedVocabIds[drop.id]);
                return (
                  <div
                    key={drop.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-[#070C1D] px-2.5 py-2"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-bold text-white truncate">{drop.word}</span>
                        <span className="font-mono text-[10px] text-slate-400">{drop.ipa}</span>
                      </div>
                      <p className="text-[11px] text-slate-400 truncate">
                        {lang === 'bn' ? drop.meaningBn : drop.meaningEn}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => speakPhrase(drop.word)}
                        aria-label={`Listen to ${drop.word}`}
                        className="rounded-md border border-slate-700 p-1.5 text-slate-300 hover:border-sky-400 hover:text-white cursor-pointer"
                      >
                        <Volume2 className="h-3 w-3" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        disabled={isSaved || savingVocabId === drop.id}
                        onClick={() => void handleSaveVocabDrop(drop)}
                        aria-label={`Save ${drop.word} to SRS deck`}
                        className={`rounded-md border p-1.5 cursor-pointer ${
                          isSaved
                            ? 'border-emerald-500/60 bg-emerald-950/40 text-emerald-300'
                            : 'border-slate-700 text-sky-300 hover:border-sky-400'
                        }`}
                      >
                        {isSaved ? (
                          <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                        ) : (
                          <BookmarkPlus className="h-3 w-3" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 pt-3">
            <Link
              to={`/app/beginner?target=${targetLang}`}
              className="inline-flex items-center gap-1 text-xs font-semibold text-amber-300 hover:text-amber-200 whitespace-nowrap"
            >
              <Globe2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {lang === 'bn'
                  ? `৬০ সেকেন্ডে ${targetLang.toUpperCase()} শুরু`
                  : `60s Zero-Start (${targetLang.toUpperCase()})`}
              </span>
            </Link>
            <Link
              to="/app/games"
              className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-300 hover:text-emerald-200 whitespace-nowrap"
            >
              <span>{lang === 'bn' ? feed.rotatingBossTitleBn : feed.rotatingBossTitleEn}</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </article>
      </div>
    </section>
  );
}
