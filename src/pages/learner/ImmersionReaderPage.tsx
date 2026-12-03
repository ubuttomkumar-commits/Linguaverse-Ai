import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BookOpen,
  BookmarkPlus,
  CheckCircle2,
  Eye,
  EyeOff,
  Pause,
  Play,
  RefreshCw,
  Trophy,
  Volume2,
  XCircle,
} from 'lucide-react';
import { LearnerShell } from '../../components/layout/LearnerShell';
import { ConfettiBurst } from '../../components/gamification/ConfettiBurst';
import { useLanguage } from '../../i18n/LanguageContext';
import { useAuth } from '../../context/AuthContext';
import {
  IMMERSION_PASSAGES,
  calculatePassageComprehension,
  getWordKnowledgeState,
  loadKnownWords,
  lookupReaderWord,
  normalizeReaderWord,
  saveKnownWords,
  selectHighValueSpotlightWords,
  tokenizePassageSentence,
  type ReaderCefrLevel,
  type ReaderLexiconEntry,
  type ReaderPassage,
} from '../../domain/immersionReaderEngine';
import {
  buildStoryBossQuiz,
  selectFreshStory,
} from '../../domain/infiniteContentEngine';
import { addVocabularyCard, fetchVocabularyDeck } from '../../services/p3Api';
import {
  fetchFreshStory,
  fetchFreshTodayFeed,
  markFreshContentSeen,
} from '../../services/prd90Api';
import {
  playCelebrationFanfare,
  playCorrectChime,
  playRetryThud,
  playTapPop,
} from '../../utils/soundFx';

const CEFR_FILTERS: readonly ('ALL' | ReaderCefrLevel)[] = [
  'ALL',
  'Pre-A1',
  'A1',
  'A2',
  'B1',
  'B2',
];

export function ImmersionReaderPage() {
  const { lang } = useLanguage();
  const { user } = useAuth();

  const [cefrFilter, setCefrFilter] = useState<'ALL' | ReaderCefrLevel>('ALL');
  const [selectedPassageId, setSelectedPassageId] = useState<string>(IMMERSION_PASSAGES[0].id);
  const [playbackRate, setPlaybackRate] = useState<0.75 | 1>(1);
  const [showBanglaLines, setShowBanglaLines] = useState<boolean>(true);
  const [speakingSentenceId, setSpeakingSentenceId] = useState<string | null>(null);

  // Real user vocabulary bank + known words state
  const [savedDeckWords, setSavedDeckWords] = useState<Set<string>>(() => new Set());
  const [knownWords, setKnownWords] = useState<Set<string>>(
    () => new Set(loadKnownWords(user?.id))
  );
  const [selectedWord, setSelectedWord] = useState<{
    raw: string;
    normalized: string;
    contextSentence: string;
    entry: ReaderLexiconEntry;
  } | null>(null);
  const [savingToDeck, setSavingToDeck] = useState(false);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setKnownWords(new Set(loadKnownWords(user?.id)));
  }, [user?.id]);

  const loadSavedVocabulary = useCallback(async () => {
    try {
      const deck = await fetchVocabularyDeck();
      const nextSet = new Set<string>();
      for (const card of deck.cards) {
        const normalized = normalizeReaderWord(card.word);
        if (normalized) nextSet.add(normalized);
      }
      setSavedDeckWords(nextSet);
    } catch {
      // Keep local view functional if deck request fails
    }
  }, []);

  const [liveFreshPassage, setLiveFreshPassage] = useState<ReaderPassage | null>(null);
  const [freshStoryHash, setFreshStoryHash] = useState<string | null>(null);
  const [loadingFreshStory, setLoadingFreshStory] = useState(false);

  // Interactive 3-Question Story Boss Quiz state
  const [bossQuizAnswers, setBossQuizAnswers] = useState<Record<string, string>>({});
  const [bossQuizCelebrated, setBossQuizCelebrated] = useState(false);

  const handleLoadFreshStory = useCallback(async () => {
    setLoadingFreshStory(true);
    setError(null);
    playTapPop();
    try {
      const prevHash = freshStoryHash ?? undefined;
      if (prevHash) {
        await markFreshContentSeen([prevHash]).catch(() => {});
      }
      const res = await fetchFreshStory({ targetLang: 'en', excludeHash: prevHash });
      const st = res.story;
      if (st && st.sentences.length > 0) {
        const nextPassage: ReaderPassage = {
          id: `fresh_story_${st.id}_${Date.now()}`,
          cefr: st.cefr,
          format: 'story',
          titleEn: `Fresh Story: ${st.titleEn}`,
          titleBn: `নতুন গল্প: ${st.titleBn}`,
          summaryEn: st.summaryEn,
          summaryBn: st.summaryBn,
          estimatedMinutes: 3,
          sentences: st.sentences.map((s) => ({ id: s.id, en: s.en, bn: s.bn })),
        };
        setLiveFreshPassage(nextPassage);
        setFreshStoryHash(st.contentHash);
        setSelectedPassageId(nextPassage.id);
        setCefrFilter('ALL');
        setBossQuizAnswers({});
        setBossQuizCelebrated(false);
        playCorrectChime(2);
        return;
      }
    } catch {
      // Offline fallback to local story rotation
    } finally {
      setLoadingFreshStory(false);
    }
    const localStory = selectFreshStory({
      targetLang: 'en',
      excludeHashes: freshStoryHash ? [freshStoryHash] : [],
      seed: `reader:${Date.now()}`,
    });
    const fallbackPassage: ReaderPassage = {
      id: `fresh_story_${localStory.id}_${Date.now()}`,
      cefr: localStory.cefr,
      format: 'story',
      titleEn: `Fresh Story: ${localStory.titleEn}`,
      titleBn: `নতুন গল্প: ${localStory.titleBn}`,
      summaryEn: localStory.summaryEn,
      summaryBn: localStory.summaryBn,
      estimatedMinutes: 3,
      sentences: localStory.sentences.map((s) => ({ id: s.id, en: s.en, bn: s.bn })),
    };
    setLiveFreshPassage(fallbackPassage);
    setFreshStoryHash(localStory.contentHash);
    setSelectedPassageId(fallbackPassage.id);
    setCefrFilter('ALL');
    setBossQuizAnswers({});
    setBossQuizCelebrated(false);
  }, [freshStoryHash]);

  useEffect(() => {
    void loadSavedVocabulary();
    fetchFreshTodayFeed()
      .then((res) => {
        const story = res.feed?.dailyStory;
        if (!story || story.sentences.length === 0) return;
        setLiveFreshPassage({
          id: `fresh_${story.id}`,
          cefr: story.cefr,
          format: 'story',
          titleEn: `Fresh Today: ${story.titleEn}`,
          titleBn: `আজকের নতুন গল্প: ${story.titleBn}`,
          summaryEn: `${story.topic} · ${story.sourceAttribution}`,
          summaryBn: `${story.topic} · আজকের তাজা পঠন`,
          estimatedMinutes: 3,
          sentences: story.sentences.map((s) => ({
            id: s.id,
            en: s.targetText,
            bn: s.nativeTranslationBn,
          })),
        });
      })
      .catch(() => {});
  }, [loadSavedVocabulary]);

  const allPassages = useMemo(
    () => (liveFreshPassage ? [liveFreshPassage, ...IMMERSION_PASSAGES] : IMMERSION_PASSAGES),
    [liveFreshPassage]
  );

  const filteredPassages = useMemo(
    () =>
      cefrFilter === 'ALL'
        ? allPassages
        : allPassages.filter((p) => p.cefr === cefrFilter),
    [allPassages, cefrFilter]
  );

  const activePassage = useMemo(
    () =>
      filteredPassages.find((p) => p.id === selectedPassageId) ??
      filteredPassages[0] ??
      allPassages[0],
    [filteredPassages, selectedPassageId, allPassages]
  );

  const comprehension = useMemo(
    () => calculatePassageComprehension(activePassage, knownWords, savedDeckWords),
    [activePassage, knownWords, savedDeckWords]
  );

  const spotlightWords = useMemo(
    () => selectHighValueSpotlightWords(activePassage, knownWords, savedDeckWords, 5),
    [activePassage, knownWords, savedDeckWords]
  );
  const spotlightSet = useMemo(
    () => new Set(spotlightWords.map((w) => w.normalized)),
    [spotlightWords]
  );
  const storyBossQuiz = useMemo(
    () => buildStoryBossQuiz(activePassage, spotlightWords),
    [activePassage, spotlightWords]
  );

  const bossQuizScore = useMemo(
    () =>
      storyBossQuiz.reduce(
        (acc, q) => (bossQuizAnswers[q.id] === q.correctAnswer ? acc + 1 : acc),
        0
      ),
    [storyBossQuiz, bossQuizAnswers]
  );
  const bossQuizCompleted =
    storyBossQuiz.length > 0 &&
    storyBossQuiz.every((q) => Boolean(bossQuizAnswers[q.id]));

  const speakText = useCallback(
    (text: string, sentenceId: string | null = null) => {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(text);
        utter.lang = 'en-US';
        utter.rate = playbackRate;
        utter.onstart = () => setSpeakingSentenceId(sentenceId);
        utter.onend = () => setSpeakingSentenceId(null);
        utter.onerror = () => setSpeakingSentenceId(null);
        window.speechSynthesis.speak(utter);
      } catch {
        setSpeakingSentenceId(null);
      }
    },
    [playbackRate]
  );

  const stopAudio = useCallback(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setSpeakingSentenceId(null);
  }, []);

  useEffect(() => {
    return () => stopAudio();
  }, [stopAudio]);

  const handleSelectWord = (raw: string, normalized: string, contextSentence: string) => {
    playTapPop();
    setError(null);
    setStatusNotice(null);
    const entry = lookupReaderWord(normalized, contextSentence);
    setSelectedWord({ raw, normalized, contextSentence, entry });
  };

  const handleSaveWordToDeck = async () => {
    if (!selectedWord || savingToDeck) return;
    setSavingToDeck(true);
    setError(null);
    setStatusNotice(null);
    try {
      const { entry, normalized, contextSentence } = selectedWord;
      await addVocabularyCard({
        word: entry.lemma,
        phoneticHint: `${entry.phonetic} · ${entry.banglaPronunciation}`,
        meaningEn: entry.meaningEn,
        meaningBn: entry.meaningBn,
        exampleSentence: contextSentence || entry.exampleEn,
        difficulty: entry.cefr === 'Pre-A1' || entry.cefr === 'A1' ? 'easy' : entry.cefr === 'B2' || entry.cefr === 'C1' ? 'hard' : 'medium',
        sourceType: 'manual',
        sourceId: activePassage.id,
      });
      playCorrectChime(2);
      setSavedDeckWords((prev) => {
        const next = new Set(prev);
        next.add(normalized);
        next.add(normalizeReaderWord(entry.lemma));
        return next;
      });
      setStatusNotice(
        lang === 'bn'
          ? `"${entry.lemma}" আপনার স্পেসড-রিপিটিশন ভোকাবুলারি ডেকে সংরক্ষিত হয়েছে।`
          : `Saved "${entry.lemma}" to your spaced-repetition Vocabulary Bank.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save word to Vocabulary Bank.');
    } finally {
      setSavingToDeck(false);
    }
  };

  const handleToggleKnownWord = () => {
    if (!selectedWord) return;
    const { normalized, entry } = selectedWord;
    setKnownWords((prev) => {
      const next = new Set(prev);
      if (next.has(normalized)) {
        next.delete(normalized);
      } else {
        next.add(normalized);
      }
      saveKnownWords(user?.id, Array.from(next));
      return next;
    });
    setStatusNotice(
      knownWords.has(normalized)
        ? lang === 'bn'
          ? `"${entry.lemma}" পরিচিত শব্দের তালিকা থেকে সরানো হয়েছে।`
          : `Removed "${entry.lemma}" from Known Words.`
        : lang === 'bn'
          ? `"${entry.lemma}" পরিচিত শব্দ হিসেবে চিহ্নিত হয়েছে।`
          : `Marked "${entry.lemma}" as a Known Word.`
    );
  };

  const selectedWordState = selectedWord
    ? getWordKnowledgeState(selectedWord.normalized, knownWords, savedDeckWords)
    : null;

  return (
    <LearnerShell
      title={lang === 'bn' ? 'ইমার্সন রিডার' : 'Immersion Reader'}
      subtitle={
        lang === 'bn'
          ? 'যেকোনো ইংরেজি শব্দে ট্যাপ করুন — সাথে সাথে বাংলা অর্থ, উচ্চারণ দেখুন এবং ভোকাবুলারি ডেকে সংরক্ষণ করুন।'
          : 'Click any word inside graded stories, dialogues, and podcasts to see instant translations, save to SRS, and track real known words.'
      }
    >
      <div className="space-y-6">
        {/* Top Real Comprehension Metrics Strip (Zero-pill, tabular-nums) */}
        <section
          aria-label="Reading comprehension summary"
          className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
        >
          <div className="lv-portal-panel rounded-2xl p-4">
            <p className="text-xs text-slate-400">
              {lang === 'bn' ? 'পরিচিত শব্দ (মোট)' : 'Total Known Words'}
            </p>
            <p className="mt-1 font-portal text-2xl font-bold text-white tabular-nums">
              {knownWords.size}
            </p>
            <p className="mt-1 text-xs text-slate-400">
              {lang === 'bn' ? 'আপনার চিহ্নিত বাস্তব শব্দ' : 'Verified by your clicks'}
            </p>
          </div>
          <div className="lv-portal-panel rounded-2xl p-4">
            <p className="text-xs text-slate-400">
              {lang === 'bn' ? 'ভোকাবুলারি ডেকে সংরক্ষিত' : 'Saved Learning Words'}
            </p>
            <p className="mt-1 font-portal text-2xl font-bold text-[#38BDF8] tabular-nums">
              {savedDeckWords.size}
            </p>
            <p className="mt-1 text-xs text-slate-400">
              <Link to="/app/vocabulary" className="text-cyan-300 underline hover:text-cyan-200">
                {lang === 'bn' ? 'SRS ডেকে অনুশীলন করুন' : 'Review in SRS Deck'}
              </Link>
            </p>
          </div>
          <div className="lv-portal-panel rounded-2xl p-4">
            <p className="text-xs text-slate-400">
              {lang === 'bn' ? 'এই অনুচ্ছেদে পরিচিতি' : 'Passage Known Rate'}
            </p>
            <p className="mt-1 font-portal text-2xl font-bold text-emerald-300 tabular-nums">
              {comprehension.knownPercent}%
            </p>
            <p className="mt-1 text-xs text-slate-400 tabular-nums">
              {comprehension.knownWordsCount} / {comprehension.totalUniqueWords}{' '}
              {lang === 'bn' ? 'অনন্য শব্দ' : 'unique words'}
            </p>
          </div>
          <div className="lv-portal-panel rounded-2xl p-4">
            <p className="text-xs text-slate-400">
              {lang === 'bn' ? 'এখনও অজানা শব্দ' : 'New Words Here'}
            </p>
            <p className="mt-1 font-portal text-2xl font-bold text-amber-300 tabular-nums">
              {comprehension.unknownWordsCount}
            </p>
            <p className="mt-1 text-xs text-slate-400 tabular-nums">
              {comprehension.learningWordsCount}{' '}
              {lang === 'bn' ? 'টি শেখার তালিকায়' : 'currently learning'}
            </p>
          </div>
        </section>

        {/* Passage Filter & Selector Bar */}
        <section className="lv-portal-panel rounded-2xl p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1 rounded-xl bg-[#070E26] p-1 border border-slate-800">
              {CEFR_FILTERS.map((level) => (
                <button
                  key={level}
                  type="button"
                  onClick={() => setCefrFilter(level)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                    cefrFilter === level
                      ? 'bg-[#1D4ED8] text-white'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {level === 'ALL' ? (lang === 'bn' ? 'সব স্তর' : 'All Levels') : level}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div
                className="inline-flex items-center gap-1 rounded-xl bg-[#070E26] p-1 border border-slate-800"
                role="group"
                aria-label="Audio playback speed"
              >
                <button
                  type="button"
                  onClick={() => setPlaybackRate(0.75)}
                  className={`rounded-lg px-2.5 py-1.5 text-xs font-medium whitespace-nowrap cursor-pointer ${
                    playbackRate === 0.75
                      ? 'bg-[#1D4ED8] text-white'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  0.75x {lang === 'bn' ? 'ধীরে' : 'Slow'}
                </button>
                <button
                  type="button"
                  onClick={() => setPlaybackRate(1)}
                  className={`rounded-lg px-2.5 py-1.5 text-xs font-medium whitespace-nowrap cursor-pointer ${
                    playbackRate === 1
                      ? 'bg-[#1D4ED8] text-white'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  1.0x {lang === 'bn' ? 'স্বাভাবিক' : 'Natural'}
                </button>
              </div>

              <button
                type="button"
                disabled={loadingFreshStory}
                data-testid="reader-load-fresh-story-btn"
                onClick={() => void handleLoadFreshStory()}
                className="lv-glow-cta inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-white whitespace-nowrap disabled:opacity-50 cursor-pointer"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${loadingFreshStory ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                <span>{lang === 'bn' ? 'নতুন গল্প আনুন' : 'Load Fresh Story'}</span>
              </button>

              <button
                type="button"
                onClick={() => setShowBanglaLines((prev) => !prev)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-[#0A1330] px-3 py-2 text-xs font-medium text-slate-200 hover:border-cyan-400/40 whitespace-nowrap cursor-pointer"
              >
                {showBanglaLines ? (
                  <Eye className="h-3.5 w-3.5 text-cyan-300" aria-hidden="true" />
                ) : (
                  <EyeOff className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                )}
                <span>
                  {showBanglaLines
                    ? lang === 'bn'
                      ? 'বাংলা অনুবাদ চালু'
                      : 'Bangla Lines On'
                    : lang === 'bn'
                      ? 'শুধু ইংরেজি'
                      : 'English Only'}
                </span>
              </button>
            </div>
          </div>

          {/* Curated Passage Picker */}
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {filteredPassages.map((passage) => {
              const isSelected = passage.id === activePassage.id;
              return (
                <button
                  key={passage.id}
                  type="button"
                  onClick={() => {
                    stopAudio();
                    setSelectedPassageId(passage.id);
                    setSelectedWord(null);
                    setStatusNotice(null);
                    setBossQuizAnswers({});
                    setBossQuizCelebrated(false);
                  }}
                  className={`rounded-xl border p-3.5 text-left transition-colors cursor-pointer ${
                    isSelected
                      ? 'border-cyan-400/60 bg-[#0F1E4A]'
                      : 'border-slate-800 bg-[#070E26] hover:border-slate-700'
                  }`}
                >
                  <p className="text-xs text-slate-400">
                    {passage.cefr} · {passage.format} · {passage.estimatedMinutes} min
                  </p>
                  <p className="mt-1 font-portal text-sm font-semibold text-white">
                    {lang === 'bn' ? passage.titleBn : passage.titleEn}
                  </p>
                  <p className="mt-1 text-xs text-slate-400 line-clamp-2">
                    {lang === 'bn' ? passage.summaryBn : passage.summaryEn}
                  </p>
                </button>
              );
            })}
          </div>
        </section>

        {/* Two-Zone Educational Sandbox: Left Interactive Reader (65%) + Right Word Inspector (35%) */}
        <div className="grid gap-6 lg:grid-cols-12 items-start">
          {/* Interactive Reader Stage */}
          <article className="lv-portal-panel rounded-2xl p-6 lg:col-span-8 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-800 pb-4">
              <div>
                <p className="text-xs text-slate-400">
                  {activePassage.cefr} · {activePassage.format} · {activePassage.estimatedMinutes}{' '}
                  {lang === 'bn' ? 'মিনিট পড়া' : 'min read'}
                </p>
                <h2 className="mt-1 font-portal text-xl font-bold text-white">
                  {lang === 'bn' ? activePassage.titleBn : activePassage.titleEn}
                </h2>
                <p className="mt-1 text-xs text-slate-400">
                  {lang === 'bn'
                    ? 'সোনালি আন্ডারলাইন = শীর্ষ ৩–৫ নতুন শব্দ, নীল = শেখার শব্দ, সবুজ = পরিচিত শব্দ।'
                    : 'Amber underline = Top 3–5 Focus Unknown Words · Blue = Saved · Emerald = Known.'}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {activePassage.format === 'dialogue' && (
                  <Link
                    to="/app/transfer-lab"
                    data-testid="reader-dialogue-transfer-link"
                    className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-400/40 bg-[#0D1C46] px-3.5 py-2 text-xs font-semibold text-cyan-200 hover:bg-[#142964] whitespace-nowrap"
                  >
                    <span>
                      {lang === 'bn' ? 'ট্রান্সফার ল্যাবে অনুশীলন →' : 'Practice in Transfer Lab →'}
                    </span>
                  </Link>
                )}
                <button
                  type="button"
                  onClick={() =>
                    speakingSentenceId === 'FULL'
                      ? stopAudio()
                      : speakText(
                          activePassage.sentences.map((s) => s.en).join(' '),
                          'FULL'
                        )
                  }
                  className="lv-portal-btn inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold text-white whitespace-nowrap cursor-pointer"
                >
                  {speakingSentenceId === 'FULL' ? (
                    <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <Play className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>
                    {speakingSentenceId === 'FULL'
                      ? lang === 'bn'
                        ? 'অডিও থামান'
                        : 'Stop Audio'
                      : lang === 'bn'
                        ? 'পুরো অনুচ্ছেদ শুনুন'
                        : 'Listen Full Passage'}
                  </span>
                </button>
              </div>
            </div>

            {spotlightWords.length > 0 && (
              <div
                data-testid="reader-spotlight-strip"
                className="flex flex-wrap items-center gap-2 rounded-xl border border-amber-400/25 bg-[#0A132F] px-3.5 py-2.5"
              >
                <span className="text-xs font-semibold text-amber-200">
                  {lang === 'bn'
                    ? `শীর্ষ ${spotlightWords.length}টি গুরুত্বপূর্ণ নতুন শব্দ:`
                    : `Top ${spotlightWords.length} Focus Words:`}
                </span>
                {spotlightWords.map((item) => (
                  <button
                    key={item.normalized}
                    type="button"
                    onClick={() =>
                      handleSelectWord(item.raw, item.normalized, item.contextSentence)
                    }
                    className="rounded-lg border border-amber-400/35 bg-amber-500/10 px-2.5 py-1 text-xs font-medium text-amber-100 hover:bg-amber-500/20 cursor-pointer"
                  >
                    {item.entry.lemma}
                  </button>
                ))}
              </div>
            )}

            <div className="space-y-4">
              {activePassage.sentences.map((sentence) => {
                const tokens = tokenizePassageSentence(sentence.en);
                const isPlayingThis = speakingSentenceId === sentence.id;
                return (
                  <div
                    key={sentence.id}
                    className={`rounded-xl border p-4 transition-colors ${
                      isPlayingThis
                        ? 'border-cyan-400/60 bg-[#0E1E4A]'
                        : 'border-slate-800/90 bg-[#070E24]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex-1">
                        {sentence.speaker && (
                          <p className="mb-1 text-xs font-semibold text-cyan-300">
                            {sentence.speaker}
                          </p>
                        )}
                        <p className="text-base leading-8 text-slate-100">
                          {tokens.map((token, idx) => {
                            if (!token.isWord || !token.normalized) {
                              return <span key={`${sentence.id}-${idx}`}>{token.raw}</span>;
                            }
                            const state = getWordKnowledgeState(
                              token.normalized,
                              knownWords,
                              savedDeckWords
                            );
                            const isActive =
                              selectedWord?.normalized === token.normalized &&
                              selectedWord?.contextSentence === sentence.en;
                            const isSpotlight = state === 'unknown' && spotlightSet.has(token.normalized);

                            const stateClasses = isActive
                              ? 'bg-cyan-500/30 text-white underline decoration-cyan-300 decoration-2 underline-offset-4'
                              : state === 'known'
                                ? 'text-emerald-200 underline decoration-emerald-400/50 decoration-dotted underline-offset-4 hover:bg-emerald-500/15'
                                : state === 'learning'
                                  ? 'bg-sky-500/20 text-sky-200 underline decoration-sky-400 underline-offset-4 hover:bg-sky-500/30'
                                  : isSpotlight
                                    ? 'bg-amber-500/15 text-amber-100 underline decoration-amber-400/80 underline-offset-4 hover:bg-amber-500/25'
                                    : 'text-slate-100 hover:bg-slate-700/60 hover:text-white';

                            return (
                              <button
                                key={`${sentence.id}-${idx}`}
                                type="button"
                                onClick={() =>
                                  handleSelectWord(token.raw, token.normalized!, sentence.en)
                                }
                                className={`inline rounded px-0.5 py-0.5 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-cyan-400 ${stateClasses}`}
                              >
                                {token.raw}
                              </button>
                            );
                          })}
                        </p>
                        {showBanglaLines && (
                          <p className="mt-2 text-sm text-slate-400 leading-relaxed">
                            {sentence.bn}
                          </p>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          isPlayingThis ? stopAudio() : speakText(sentence.en, sentence.id)
                        }
                        aria-label={`Play sentence audio: ${sentence.en.slice(0, 40)}`}
                        className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-700 bg-[#0B1638] text-slate-200 hover:border-cyan-400/50 hover:text-cyan-200 cursor-pointer"
                      >
                        <Volume2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* LingQ Interactive 3-Question Story Boss Quiz */}
            <section
              aria-label="3-Question Story Boss Quiz"
              data-testid="reader-story-boss-quiz"
              className="relative mt-6 rounded-2xl border border-violet-500/35 bg-[#070E25] p-5 space-y-4"
            >
              <ConfettiBurst
                active={bossQuizCelebrated}
                xpLabel={lang === 'bn' ? '৩/৩ স্টোরি বস বিজয়ী!' : '3/3 Story Boss Cleared!'}
              />
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
                <div className="flex items-center gap-2">
                  <Trophy className="h-4 w-4 text-amber-400" aria-hidden="true" />
                  <h3 className="font-portal text-base font-bold text-white">
                    {lang === 'bn'
                      ? '৩-প্রশ্নের স্টোরি বস কুইজ (পড়া যাচাই)'
                      : '3-Question Story Boss Quiz'}
                  </h3>
                </div>
                <span
                  data-testid="reader-boss-quiz-score"
                  className="font-mono text-xs font-semibold text-cyan-300 tabular-nums"
                >
                  {bossQuizScore} / {storyBossQuiz.length}
                </span>
              </div>

              <div className="space-y-4">
                {storyBossQuiz.map((q, qIdx) => {
                  const picked = bossQuizAnswers[q.id];
                  const answered = Boolean(picked);
                  const isRight = picked === q.correctAnswer;
                  return (
                    <div
                      key={q.id}
                      className="rounded-xl border border-slate-800 bg-[#0A132F] p-3.5 space-y-2.5"
                    >
                      <p className="text-xs font-semibold text-white">
                        {qIdx + 1}. {lang === 'bn' ? q.promptBn : q.promptEn}
                      </p>
                      <div className="space-y-1.5">
                        {q.options.map((opt) => {
                          const selected = picked === opt;
                          const rightOpt = opt === q.correctAnswer;
                          let cls =
                            'border-slate-800 bg-[#060C20] text-slate-300 hover:border-cyan-400/50 hover:text-white';
                          if (answered && rightOpt) {
                            cls =
                              'border-emerald-400 bg-emerald-950/45 text-emerald-100 font-semibold';
                          } else if (answered && selected && !rightOpt) {
                            cls = 'border-rose-400 bg-rose-950/45 text-rose-100';
                          }
                          return (
                            <button
                              key={opt}
                              type="button"
                              data-testid={`boss-quiz-opt-${qIdx}`}
                              disabled={answered}
                              onClick={() => {
                                const next = { ...bossQuizAnswers, [q.id]: opt };
                                setBossQuizAnswers(next);
                                if (rightOpt) {
                                  const nextScore = storyBossQuiz.reduce(
                                    (sum, item) =>
                                      next[item.id] === item.correctAnswer ? sum + 1 : sum,
                                    0
                                  );
                                  if (nextScore === storyBossQuiz.length) {
                                    playCelebrationFanfare();
                                    setBossQuizCelebrated(true);
                                    window.setTimeout(() => setBossQuizCelebrated(false), 1600);
                                  } else {
                                    playCorrectChime(2);
                                  }
                                } else {
                                  playRetryThud();
                                }
                              }}
                              className={`flex w-full items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left text-xs transition-colors cursor-pointer disabled:cursor-default ${cls}`}
                            >
                              <span>{opt}</span>
                              {answered && rightOpt && (
                                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-300" />
                              )}
                              {answered && selected && !rightOpt && (
                                <XCircle className="h-3.5 w-3.5 shrink-0 text-rose-300" />
                              )}
                            </button>
                          );
                        })}
                      </div>
                      {answered && (
                        <p className={`text-[11px] ${isRight ? 'text-emerald-300' : 'text-amber-200'}`}>
                          {lang === 'bn' ? q.explanationBn : q.explanationEn}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>

              {bossQuizCompleted && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/35 bg-emerald-950/25 px-4 py-3 text-xs">
                  <span className="font-semibold text-emerald-200">
                    {bossQuizScore === storyBossQuiz.length
                      ? lang === 'bn'
                        ? 'অসাধারণ! ৩/৩ স্টোরি বস সম্পন্ন — পরের নতুন গল্পে যান!'
                        : 'Perfect 3/3 Story Boss! Ready for your next fresh story!'
                      : lang === 'bn'
                        ? `আপনার স্কোর ${bossQuizScore}/${storyBossQuiz.length} — নতুন গল্প দিয়ে আরও চর্চা করুন।`
                        : `Scored ${bossQuizScore}/${storyBossQuiz.length} — load another fresh story to keep sharpening.`}
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleLoadFreshStory()}
                    className="font-semibold text-cyan-300 hover:text-white cursor-pointer"
                  >
                    {lang === 'bn' ? 'পরবর্তী নতুন গল্প →' : 'Next Fresh Story →'}
                  </button>
                </div>
              )}
            </section>
          </article>

          {/* Word Inspector & SRS Saver Panel */}
          <aside
            aria-label="Selected word inspector"
            className="lv-portal-panel rounded-2xl p-5 lg:col-span-4 lg:sticky lg:top-6 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="font-portal text-base font-bold text-white flex items-center gap-2">
                <BookOpen className="h-4 w-4 text-cyan-300" aria-hidden="true" />
                <span>{lang === 'bn' ? 'শব্দ বিশ্লেষক' : 'Word Inspector'}</span>
              </h3>
              {selectedWordState && (
                <span className="text-xs font-medium text-slate-300">
                  {selectedWordState === 'known'
                    ? lang === 'bn'
                      ? 'পরিচিত'
                      : 'Known'
                    : selectedWordState === 'learning'
                      ? lang === 'bn'
                        ? 'শেখা চলছে'
                        : 'Saved in Deck'
                      : lang === 'bn'
                        ? 'নতুন শব্দ'
                        : 'New Word'}
                </span>
              )}
            </div>

            {!selectedWord ? (
              <div className="rounded-xl border border-slate-800 bg-[#070E24] p-5 text-center space-y-2">
                <p className="text-sm font-semibold text-white">
                  {lang === 'bn'
                    ? 'বাম দিকের যেকোনো ইংরেজি শব্দে ক্লিক করুন'
                    : 'Click any word in the passage'}
                </p>
                <p className="text-xs text-slate-400 leading-relaxed">
                  {lang === 'bn'
                    ? 'প্রতিটি শব্দের বাংলা অর্থ, উচ্চারণ ও উদাহরণ দেখুন এবং এক ক্লিকে ভোকাবুলারি ডেকে যোগ করুন।'
                    : 'Inspect instant bilingual meaning, phonetic pronunciation, CEFR level, and save directly to your SRS deck.'}
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h4 className="font-portal text-2xl font-bold text-white capitalize">
                      {selectedWord.entry.lemma}
                    </h4>
                    <p className="mt-1 text-xs text-slate-400">
                      {selectedWord.entry.cefr} · {selectedWord.entry.partOfSpeech} ·{' '}
                      <span className="font-mono">{selectedWord.entry.phonetic}</span>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => speakText(selectedWord.entry.lemma, null)}
                    aria-label={`Pronounce ${selectedWord.entry.lemma}`}
                    className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-cyan-400/40 bg-[#0D1C46] text-cyan-200 hover:bg-[#142964] cursor-pointer"
                  >
                    <Volume2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>

                <div className="rounded-xl border border-slate-800 bg-[#070E24] p-3.5 space-y-2">
                  <div>
                    <p className="text-xs text-slate-400">
                      {lang === 'bn' ? 'বাংলা অর্থ' : 'Bangla Meaning'}
                    </p>
                    <p className="mt-0.5 text-sm font-semibold text-cyan-200">
                      {selectedWord.entry.meaningBn}
                    </p>
                  </div>
                  <div className="border-t border-slate-800/80 pt-2">
                    <p className="text-xs text-slate-400">
                      {lang === 'bn' ? 'বাংলায় উচ্চারণ সহায়তা' : 'Bangla Pronunciation Guide'}
                    </p>
                    <p className="mt-0.5 text-sm text-amber-200">
                      {selectedWord.entry.banglaPronunciation}
                    </p>
                  </div>
                  <div className="border-t border-slate-800/80 pt-2">
                    <p className="text-xs text-slate-400">
                      {lang === 'bn' ? 'ইংরেজি ব্যাখ্যা' : 'English Explanation'}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-200 leading-relaxed">
                      {selectedWord.entry.meaningEn}
                    </p>
                  </div>
                </div>

                <div className="rounded-xl border border-slate-800 bg-[#070E24] p-3.5">
                  <p className="text-xs text-slate-400">
                    {lang === 'bn' ? 'প্রসঙ্গ বাক্য' : 'Context Sentence'}
                  </p>
                  <p className="mt-1 text-xs text-slate-200 leading-relaxed">
                    “{selectedWord.contextSentence}”
                  </p>
                </div>

                {error && (
                  <p role="alert" className="text-xs text-rose-300">
                    {error}
                  </p>
                )}
                {statusNotice && (
                  <p role="status" className="text-xs text-emerald-300">
                    {statusNotice}
                  </p>
                )}

                <div className="flex flex-col gap-2">
                  <button
                    type="button"
                    disabled={savingToDeck}
                    onClick={() => void handleSaveWordToDeck()}
                    className="lv-portal-btn inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold text-white disabled:opacity-60 cursor-pointer"
                  >
                    <BookmarkPlus className="h-4 w-4" aria-hidden="true" />
                    <span>
                      {savingToDeck
                        ? lang === 'bn'
                          ? 'সংরক্ষণ হচ্ছে...'
                          : 'Saving...'
                        : savedDeckWords.has(selectedWord.normalized)
                          ? lang === 'bn'
                            ? 'ভোকাবুলারি ডেকে পুনরায় আপডেট করুন'
                            : 'Saved — Update in Vocabulary Bank'
                          : lang === 'bn'
                            ? 'ভোকাবুলারি ডেকে সংরক্ষণ করুন'
                            : 'Save to Vocabulary Bank'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={handleToggleKnownWord}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-700 bg-[#0A1330] px-4 py-2.5 text-xs font-semibold text-slate-200 hover:border-emerald-400/50 hover:text-emerald-200 cursor-pointer"
                  >
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    <span>
                      {knownWords.has(selectedWord.normalized)
                        ? lang === 'bn'
                          ? 'পরিচিত চিহ্ন সরান'
                          : 'Unmark as Known'
                        : lang === 'bn'
                          ? 'পরিচিত শব্দ হিসেবে চিহ্নিত করুন'
                          : 'Mark as Known Word'}
                    </span>
                  </button>
                </div>
              </div>
            )}
          </aside>
        </div>
      </div>
    </LearnerShell>
  );
}
