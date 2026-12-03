import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BookOpen,
  CheckCircle2,
  Download,
  Layers,
  Plus,
  RotateCw,
  Search,
  Trash2,
  Volume2,
} from 'lucide-react';
import { LearnerShell } from '../../components/layout/LearnerShell';
import { playCorrectChime, playRetryThud, playTapPop } from '../../utils/soundFx';
import { useLanguage } from '../../i18n/LanguageContext';
import { useAuth } from '../../context/AuthContext';
import {
  addVocabularyCard,
  deleteVocabularyCard,
  fetchVocabularyDeck,
  reviewVocabularyCard,
} from '../../services/p3Api';
import {
  isVocabCardDue,
  validateActiveSentenceProduction,
  VOCAB_SRS_ALGORITHM_VERSION,
  type VocabDeckSummary,
  type VocabDifficulty,
  type VocabRecallRating,
  type VocabularyCardRecord,
} from '../../domain/vocabularyDeckEngine';
import {
  buildSpeedTapOptions,
  resolveVocab4StageProgress,
} from '../../domain/infiniteContentEngine';
import { loadUserSpeakingState } from '../../services/speakingStateStore';

export function VocabularyPage() {
  const { lang } = useLanguage();
  const { user, profile, mistakes } = useAuth();

  const [cards, setCards] = useState<VocabularyCardRecord[]>([]);
  const [summary, setSummary] = useState<VocabDeckSummary>({
    totalCards: 0,
    dueNowCount: 0,
    masteredCount: 0,
    learningCount: 0,
    retentionRatePercent: null,
    algorithmVersion: VOCAB_SRS_ALGORITHM_VERSION,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Review session state
  const [reviewingId, setReviewingId] = useState<string | null>(null);
  const [showAnswer, setShowAnswer] = useState(false);
  const [speedTapChoice, setSpeedTapChoice] = useState<string | null>(null);
  const [activeProductionSentence, setActiveProductionSentence] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  // Add card form
  const [showAddForm, setShowAddForm] = useState(false);
  const [word, setWord] = useState('');
  const [phoneticHint, setPhoneticHint] = useState('');
  const [meaningEn, setMeaningEn] = useState('');
  const [meaningBn, setMeaningBn] = useState('');
  const [exampleSentence, setExampleSentence] = useState('');
  const [difficulty, setDifficulty] = useState<VocabDifficulty>('medium');
  const [savingCard, setSavingCard] = useState(false);

  // Filter & search
  const [filterMode, setFilterMode] = useState<'all' | 'due' | 'mastered'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [importing, setImporting] = useState(false);

  const loadDeck = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchVocabularyDeck();
      setCards(data.cards);
      setSummary(data.summary);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load vocabulary deck.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDeck();
  }, [loadDeck]);

  const dueCards = useMemo(() => cards.filter((c) => isVocabCardDue(c)), [cards]);
  const activeReviewCard = useMemo(
    () => (reviewingId ? cards.find((c) => c.id === reviewingId) ?? null : null),
    [cards, reviewingId]
  );

  const filteredCards = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return cards.filter((card) => {
      if (filterMode === 'due' && !isVocabCardDue(card)) return false;
      if (filterMode === 'mastered' && card.masteryStatus !== 'mastered') return false;
      if (!q) return true;
      return (
        card.word.toLowerCase().includes(q) ||
        card.meaningEn.toLowerCase().includes(q) ||
        card.meaningBn.toLowerCase().includes(q) ||
        card.exampleSentence.toLowerCase().includes(q)
      );
    });
  }, [cards, filterMode, searchQuery]);

  const handleCreateCard = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setSavingCard(true);
    try {
      const res = await addVocabularyCard({
        word,
        phoneticHint,
        meaningEn,
        meaningBn: meaningBn.trim() || meaningEn,
        exampleSentence,
        difficulty,
        sourceType: 'manual',
      });
      setCards(res.cards);
      setSummary(res.summary);
      setWord('');
      setPhoneticHint('');
      setMeaningEn('');
      setMeaningBn('');
      setExampleSentence('');
      setShowAddForm(false);
      setNotice(
        lang === 'bn'
          ? `"${res.card.word}" আপনার ভোকাবুলারি ডেকে সংরক্ষিত হয়েছে।`
          : `Saved "${res.card.word}" to your spaced-repetition deck.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save vocabulary card.');
    } finally {
      setSavingCard(false);
    }
  };

  const handleImportFromWorkspace = async () => {
    if (!user || importing) return;
    setImporting(true);
    setError(null);
    setNotice(null);
    try {
      let importedCount = 0;
      const speakingState = loadUserSpeakingState(user.id);
      for (const item of speakingState.savedVocabulary.slice(0, 12)) {
        const res = await addVocabularyCard({
          word: item.phrase,
          meaningEn: item.contextSentence || 'Saved from Speaking Studio',
          meaningBn: item.contextSentence || 'স্পিকিং স্টুডিও থেকে সংরক্ষিত',
          exampleSentence:
            item.contextSentence || `I practiced using "${item.phrase}" in conversation.`,
          sourceType: 'speaking_studio',
          sourceId: item.id,
        });
        setCards(res.cards);
        setSummary(res.summary);
        importedCount += 1;
      }

      const vocabMistakes = mistakes
        .filter((m) => m.category === 'Vocabulary' || m.category === 'Collocation')
        .slice(0, 8);
      for (const m of vocabMistakes) {
        const res = await addVocabularyCard({
          word: m.correctedExample.slice(0, 70),
          meaningEn: m.explanationEn,
          meaningBn: m.explanationBn,
          exampleSentence: m.correctedExample,
          sourceType: 'mistake_memory',
          sourceId: m.id,
        });
        setCards(res.cards);
        setSummary(res.summary);
        importedCount += 1;
      }

      setNotice(
        importedCount > 0
          ? lang === 'bn'
            ? `${importedCount}টি শব্দ/ফ্রেজ স্পিকিং স্টুডিও ও মিস্টেক মেমোরি থেকে সিঙ্ক করা হয়েছে।`
            : `Synced ${importedCount} expressions from Speaking Studio and Mistake Memory.`
          : lang === 'bn'
            ? 'ইম্পোর্ট করার মতো কোনো নতুন সংরক্ষিত শব্দ এখনো পাওয়া যায়নি।'
            : 'No saved Speaking Studio phrases or Vocabulary mistakes found to import yet.'
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to import workspace vocabulary.');
    } finally {
      setImporting(false);
    }
  };

  const activeProductionCheck = useMemo(() => {
    if (!activeReviewCard) return null;
    return validateActiveSentenceProduction(activeReviewCard.word, activeProductionSentence);
  }, [activeReviewCard, activeProductionSentence]);

  const active4Stage = useMemo(
    () => (activeReviewCard ? resolveVocab4StageProgress(activeReviewCard) : null),
    [activeReviewCard]
  );

  const speedTapOptions = useMemo(
    () => (activeReviewCard ? buildSpeedTapOptions(activeReviewCard, cards) : []),
    [activeReviewCard, cards]
  );

  const requiresProductionForMastery = Boolean(
    activeReviewCard && activeReviewCard.consecutivePasses >= 2
  );

  const handleSubmitRating = async (rating: VocabRecallRating) => {
    if (!activeReviewCard || submittingReview) return;
    if (
      requiresProductionForMastery &&
      (rating === 'good' || rating === 'easy') &&
      !activeProductionCheck?.valid
    ) {
      setError(
        lang === 'bn'
          ? 'মাস্টারি আনলক করতে আগে এই শব্দ দিয়ে অন্তত ৪ শব্দের একটি নিজস্ব ইংরেজি বাক্য লিখুন।'
          : 'Write your own sentence (4+ words) using this expression before unlocking Mastery.'
      );
      return;
    }
    setSubmittingReview(true);
    setError(null);
    try {
      const preset = profile?.spacedRepetitionPreset ?? 'standard';
      const res = await reviewVocabularyCard(activeReviewCard.id, rating, preset);
      setCards(res.cards);
      setSummary(res.summary);
      setShowAnswer(false);
      setSpeedTapChoice(null);
      setActiveProductionSentence('');
      const nextDue = res.cards.find((c) => isVocabCardDue(c) && c.id !== activeReviewCard.id);
      setReviewingId(nextDue ? nextDue.id : null);
      setNotice(
        lang === 'bn'
          ? `রিভিউ সংরক্ষিত: "${res.card.word}" পরবর্তী রিভিউ ${res.card.intervalDays} দিন পর।`
          : `Review recorded: "${res.card.word}" scheduled in ${res.card.intervalDays} day(s).`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save review.');
    } finally {
      setSubmittingReview(false);
    }
  };

  const handleDeleteCard = async (card: VocabularyCardRecord) => {
    setError(null);
    try {
      const res = await deleteVocabularyCard(card.id);
      setCards(res.cards);
      setSummary(res.summary);
      if (reviewingId === card.id) {
        setReviewingId(null);
        setShowAnswer(false);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete card.');
    }
  };

  return (
    <LearnerShell
      title={lang === 'bn' ? 'ভোকাবুলারি স্পেসড-রিপিটিশন ডেক' : 'Vocabulary Deck'}
      subtitle={
        lang === 'bn'
          ? 'কনটেক্সট-ভিত্তিক শব্দভাণ্ডার ও বিলম্বিত স্মরণ (Delayed Recall) শিডিউলিং — একবারেই নয়, ধারাবাহিক সফল রিভিউয়ে মাস্টারি অর্জিত হয়।'
          : 'Context-grounded vocabulary with versioned spaced-repetition scheduling. Mastery requires 3+ consecutive spaced recalls.'
      }
    >
      <div className="space-y-6">
        {/* KPI Summary Strip */}
        <section
          aria-label="Vocabulary Deck Metrics"
          className="grid grid-cols-2 gap-4 lg:grid-cols-4"
        >
          <div className="rounded-xl border border-slate-800 bg-[#0B122C] p-4">
            <p className="text-xs text-slate-400">
              {lang === 'bn' ? 'মোট কার্ড' : 'Total Cards'}
            </p>
            <p
              data-testid="vocab-total-count"
              className="mt-1 font-mono text-2xl font-bold text-white tabular-nums"
            >
              {summary.totalCards}
            </p>
          </div>
          <div className="rounded-xl border border-slate-800 bg-[#0B122C] p-4">
            <p className="text-xs text-slate-400">
              {lang === 'bn' ? 'এখন রিভিউ বাকি' : 'Due Now'}
            </p>
            <p
              data-testid="vocab-due-count"
              className="mt-1 font-mono text-2xl font-bold text-[#00D9FF] tabular-nums"
            >
              {summary.dueNowCount}
            </p>
          </div>
          <div className="rounded-xl border border-slate-800 bg-[#0B122C] p-4">
            <p className="text-xs text-slate-400">
              {lang === 'bn' ? 'মাস্টার্ড (৩+ ধাপ)' : 'Verified Mastered'}
            </p>
            <p className="mt-1 font-mono text-2xl font-bold text-emerald-400 tabular-nums">
              {summary.masteredCount}
            </p>
          </div>
          <div className="rounded-xl border border-slate-800 bg-[#0B122C] p-4">
            <p className="text-xs text-slate-400">
              {lang === 'bn' ? 'রিটেনশন হার' : 'Recall Retention'}
            </p>
            <p className="mt-1 font-mono text-2xl font-bold text-white tabular-nums">
              {summary.retentionRatePercent === null ? '—' : `${summary.retentionRatePercent}%`}
            </p>
          </div>
        </section>

        {/* Action Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                if (dueCards.length > 0) {
                  setReviewingId(dueCards[0].id);
                  setShowAnswer(false);
                }
              }}
              disabled={dueCards.length === 0}
              className="lv-portal-btn inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold text-white whitespace-nowrap disabled:opacity-45 cursor-pointer"
            >
              <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {lang === 'bn'
                  ? `ডিউ রিভিউ শুরু করুন (${dueCards.length})`
                  : `Review Due Cards (${dueCards.length})`}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setShowAddForm((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-400/35 bg-[#0E1A42] px-4 py-2.5 text-xs font-semibold text-cyan-200 hover:bg-[#142459] whitespace-nowrap cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{lang === 'bn' ? 'নতুন শব্দ যোগ করুন' : 'Add Word Card'}</span>
            </button>

            <button
              type="button"
              onClick={() => void handleImportFromWorkspace()}
              disabled={importing}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-[#0B122C] px-3.5 py-2.5 text-xs font-medium text-slate-200 hover:border-slate-500 whitespace-nowrap disabled:opacity-50 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {importing
                  ? lang === 'bn'
                    ? 'সিঙ্ক হচ্ছে...'
                    : 'Syncing...'
                  : lang === 'bn'
                    ? 'স্পিকিং ও ভুল থেকে ইম্পোর্ট'
                    : 'Import from Studio & Mistakes'}
              </span>
            </button>
          </div>

          <p className="font-mono text-[11px] text-slate-400">
            {lang === 'bn' ? 'অ্যালগরিদম' : 'Scheduler'}: {summary.algorithmVersion} ·{' '}
            {profile?.spacedRepetitionPreset ?? 'standard'}
          </p>
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-xs text-rose-200"
          >
            {error}
          </div>
        )}
        {notice && (
          <div
            role="status"
            className="flex items-center gap-2 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-200"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{notice}</span>
          </div>
        )}

        {/* Active Spaced-Repetition Flashcard Session */}
        {activeReviewCard && (
          <section
            aria-label="Active Vocabulary Review"
            className="rounded-2xl border border-cyan-400/35 bg-[#09112B] p-6"
          >
            <div className="flex items-center justify-between gap-3 border-b border-slate-800 pb-3 text-xs text-slate-400">
              <span>
                {lang === 'bn' ? 'সক্রিয় স্পেসড রিভিউ' : 'Active Recall Session'} ·{' '}
                {activeReviewCard.masteryStatus} · {activeReviewCard.reviewCount}{' '}
                {lang === 'bn' ? 'বার রিভিউ' : 'reviews'}
              </span>
              <button
                type="button"
                onClick={() => {
                  setReviewingId(null);
                  setShowAnswer(false);
                  setSpeedTapChoice(null);
                }}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                {lang === 'bn' ? 'বন্ধ করুন' : 'Close'}
              </button>
            </div>

            {/* Memrise 4-Stage Active-Recall SRS Progress Stepper */}
            {active4Stage && (
              <div
                data-testid="vocab-4stage-stepper"
                className="mt-4 rounded-xl border border-slate-800 bg-[#060C22] p-3.5 space-y-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-cyan-200">
                    {lang === 'bn' ? active4Stage.labelBn : active4Stage.labelEn}
                  </span>
                  <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                    {active4Stage.completedStages}/4 {lang === 'bn' ? 'ধাপ সম্পন্ন' : 'stages verified'}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                  {[
                    { idx: 1, en: '1. Encode', bn: '১. এনকোড' },
                    { idx: 2, en: '2. Speed-Tap', bn: '২. স্পিড-ট্যাপ' },
                    { idx: 3, en: '3. Sentence', bn: '৩. নিজস্ব বাক্য' },
                    { idx: 4, en: '4. 48h Retest', bn: '৪. ৪৮ঘণ্টা রিট্রেস্ট' },
                  ].map((step) => {
                    const done = active4Stage.stageIndex > step.idx;
                    const current = active4Stage.stageIndex === step.idx;
                    return (
                      <div
                        key={step.idx}
                        className={`rounded-lg border px-2.5 py-1.5 text-center text-[11px] font-medium ${
                          done
                            ? 'border-emerald-500/40 bg-emerald-950/30 text-emerald-200'
                            : current
                              ? 'border-cyan-400/60 bg-cyan-500/15 font-semibold text-white'
                              : 'border-slate-800 bg-[#09102A] text-slate-500'
                        }`}
                      >
                        {lang === 'bn' ? step.bn : step.en}
                      </div>
                    );
                  })}
                </div>
                {active4Stage.requires48hWait && (
                  <p className="text-[11px] text-amber-300">
                    {lang === 'bn'
                      ? `৪৮ ঘণ্টার রিট্রেস্ট গেট সক্রিয় (~${active4Stage.hoursRemainingForRetest} ঘণ্টা বাকি) — দীর্ঘমেয়াদি স্মৃতি যাচাইয়ে মাস্টারি আনলক হয়।`
                      : `48h Delayed Retest Gate active (~${active4Stage.hoursRemainingForRetest}h left) — mastery locks in only after delayed retention.`}
                  </p>
                )}
              </div>
            )}

            <div className="py-5 text-center">
              {/* Memrise-Grade 3D Perspective Flip Flashcard */}
              <div className="lv-flip-card mx-auto max-w-xl">
                <div className={`lv-flip-inner ${showAnswer ? 'is-flipped' : ''}`}>
                  {/* Front Face */}
                  <div
                    className={`lv-flip-face rounded-2xl border border-cyan-400/30 bg-gradient-to-b from-[#0E193E] to-[#081028] p-6 shadow-lg ${
                      showAnswer ? 'pointer-events-none hidden' : 'block'
                    }`}
                  >
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-cyan-300">
                      {lang === 'bn' ? 'ফ্ল্যাশকার্ড সামনে' : 'Recall Prompt'}
                    </p>
                    <h2 className="font-portal mt-2 text-2xl font-bold text-white sm:text-3xl">
                      {activeReviewCard.word}
                    </h2>
                    {activeReviewCard.phoneticHint && (
                      <p className="mt-1 font-mono text-xs text-cyan-300">
                        {activeReviewCard.phoneticHint}
                      </p>
                    )}

                    <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          playTapPop();
                          if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
                            window.speechSynthesis.cancel();
                            const u = new SpeechSynthesisUtterance(activeReviewCard.word);
                            u.lang = 'en-US';
                            u.rate = 1.0;
                            window.speechSynthesis.speak(u);
                          }
                        }}
                        className="lv-tactile-btn inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#0A1330] px-3 py-1.5 text-xs font-semibold text-sky-200 hover:border-sky-400 cursor-pointer"
                      >
                        <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>1.0x</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          playTapPop();
                          if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
                            window.speechSynthesis.cancel();
                            const u = new SpeechSynthesisUtterance(activeReviewCard.word);
                            u.lang = 'en-US';
                            u.rate = 0.72;
                            window.speechSynthesis.speak(u);
                          }
                        }}
                        className="lv-tactile-btn inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#0A1330] px-3 py-1.5 text-xs font-semibold text-violet-200 hover:border-violet-400 cursor-pointer"
                      >
                        <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>0.7x Slow</span>
                      </button>
                    </div>

                    {/* Stage 2 Interactive Speed-Tap 4-Option Recall */}
                    <div className="mt-5 space-y-2 text-left">
                      <p className="text-center text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                        {lang === 'bn'
                          ? 'স্পিড-ট্যাপ যাচাই: সঠিক অর্থটি ট্যাপ করুন'
                          : 'Speed-Tap Recall: Pick the Matching Meaning'}
                      </p>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        {speedTapOptions.map((opt) => {
                          const picked = speedTapChoice === opt;
                          const isRight = opt === activeReviewCard.meaningEn;
                          const revealed = speedTapChoice !== null;
                          let btnCls =
                            'border-slate-700/80 bg-[#08102A] text-slate-200 hover:border-cyan-400/60';
                          if (revealed && isRight) {
                            btnCls = 'border-emerald-400 bg-emerald-950/50 text-emerald-100 font-semibold';
                          } else if (revealed && picked && !isRight) {
                            btnCls = 'border-rose-400 bg-rose-950/50 text-rose-100';
                          }
                          return (
                            <button
                              key={opt}
                              type="button"
                              data-testid="vocab-speed-tap-option"
                              onClick={() => {
                                setSpeedTapChoice(opt);
                                if (isRight) {
                                  playCorrectChime(2);
                                } else {
                                  playRetryThud();
                                }
                              }}
                              className={`lv-tactile-btn rounded-xl border px-3 py-2 text-left text-xs transition-colors cursor-pointer ${btnCls}`}
                            >
                              {opt}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        playTapPop();
                        setShowAnswer(true);
                      }}
                      className="lv-tactile-btn lv-portal-btn mt-4 rounded-xl px-6 py-2.5 text-xs font-semibold text-white cursor-pointer"
                    >
                      {lang === 'bn' ? '৩ডি কার্ড ফ্লিপ করুন ও রেট দিন' : 'Flip 3D Card & Rate Recall'}
                    </button>
                  </div>
                </div>
              </div>

              {showAnswer && (
                <div className="mx-auto mt-3 max-w-xl space-y-3 text-left">
                  <div className="rounded-2xl border border-emerald-500/35 bg-[#060C22] p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-base font-bold text-white">{activeReviewCard.word}</p>
                        <p className="mt-1 text-sm font-semibold text-slate-100">{activeReviewCard.meaningEn}</p>
                        <p className="mt-1 text-sm text-cyan-200">{activeReviewCard.meaningBn}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          playTapPop();
                          if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
                            window.speechSynthesis.cancel();
                            const u = new SpeechSynthesisUtterance(activeReviewCard.exampleSentence || activeReviewCard.word);
                            u.lang = 'en-US';
                            u.rate = 0.92;
                            window.speechSynthesis.speak(u);
                          }
                        }}
                        aria-label="Listen to example sentence"
                        className="rounded-lg border border-slate-700 bg-[#0B1430] p-2 text-sky-300 hover:border-sky-400 cursor-pointer shrink-0"
                      >
                        <Volume2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                    <p className="mt-3 border-t border-slate-800 pt-2.5 text-xs italic text-slate-300">
                      "{activeReviewCard.exampleSentence}"
                    </p>
                  </div>

                  {/* Memrise Weakness Solver: Active Sentence Production Gate */}
                  <div className="rounded-xl border border-cyan-400/25 bg-[#07102B] p-3.5 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label
                        htmlFor="active-sentence-production"
                        className="text-xs font-semibold text-cyan-200"
                      >
                        {requiresProductionForMastery
                          ? lang === 'bn'
                            ? 'সক্রিয় বাক্য তৈরি (মাস্টারির জন্য আবশ্যক)'
                            : 'Active Sentence Production (Required for Mastery)'
                          : lang === 'bn'
                            ? 'নিজস্ব বাক্যে ব্যবহার করুন (সক্রিয় অনুশীলন)'
                            : 'Use in Your Own Sentence (Active Recall)'}
                      </label>
                      <Link
                        to="/app/transfer-lab"
                        className="text-[11px] font-medium text-sky-300 underline hover:text-sky-200"
                      >
                        {lang === 'bn' ? 'ট্রান্সফার ল্যাবে বলুন →' : 'Speak in Transfer Lab →'}
                      </Link>
                    </div>
                    <input
                      id="active-sentence-production"
                      type="text"
                      value={activeProductionSentence}
                      onChange={(e) => setActiveProductionSentence(e.target.value)}
                      placeholder={
                        lang === 'bn'
                          ? `"${activeReviewCard.word}" ব্যবহার করে একটি ইংরেজি বাক্য লিখুন...`
                          : `Write your own sentence using "${activeReviewCard.word}"...`
                      }
                      className="lv-auth-input w-full rounded-xl px-3 py-2 text-xs text-white"
                    />
                    {activeProductionSentence.trim().length > 0 && activeProductionCheck && (
                      <p
                        className={`text-[11px] ${
                          activeProductionCheck.valid ? 'text-emerald-300' : 'text-amber-300'
                        }`}
                      >
                        {lang === 'bn'
                          ? activeProductionCheck.reasonBn
                          : activeProductionCheck.reasonEn}
                      </p>
                    )}
                  </div>

                  <div className="pt-2">
                    <p className="mb-2 text-center text-xs text-slate-400">
                      {lang === 'bn'
                        ? 'আপনি কতটা সঠিকভাবে মনে করতে পেরেছেন?'
                        : 'How accurately did you recall this expression?'}
                    </p>
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                      {(
                        [
                          { id: 'again', en: 'Again (1d)', bn: 'আবার (১ দিন)', tone: 'border-rose-500/40 text-rose-200 hover:bg-rose-500/15' },
                          { id: 'hard', en: 'Hard', bn: 'কঠিন', tone: 'border-amber-500/40 text-amber-200 hover:bg-amber-500/15' },
                          { id: 'good', en: 'Good', bn: 'ভালো', tone: 'border-cyan-400/40 text-cyan-200 hover:bg-cyan-400/15' },
                          { id: 'easy', en: 'Easy', bn: 'সহজ', tone: 'border-emerald-500/40 text-emerald-200 hover:bg-emerald-500/15' },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          disabled={submittingReview}
                          onClick={() => {
                            if (opt.id === 'again') playRetryThud();
                            else playCorrectChime(opt.id === 'easy' ? 3 : 1);
                            void handleSubmitRating(opt.id);
                          }}
                          className={`lv-tactile-btn rounded-xl border bg-[#0B122C] px-3 py-2.5 text-xs font-semibold transition-colors disabled:opacity-50 cursor-pointer ${opt.tone}`}
                        >
                          {lang === 'bn' ? opt.bn : opt.en}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </section>
        )}

        {/* Add Word Card Form */}
        {showAddForm && (
          <form
            onSubmit={handleCreateCard}
            className="rounded-2xl border border-slate-800 bg-[#0B122C] p-5 space-y-4"
          >
            <h2 className="font-portal text-base font-bold text-white">
              {lang === 'bn' ? 'নতুন ভোকাবুলারি কার্ড তৈরি করুন' : 'Add New Vocabulary Card'}
            </h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="vocab-word" className="block text-xs font-medium text-slate-300">
                  {lang === 'bn' ? 'ইংরেজি শব্দ বা ফ্রেজ' : 'English Word or Phrase'} *
                </label>
                <input
                  id="vocab-word"
                  type="text"
                  required
                  value={word}
                  onChange={(e) => setWord(e.target.value)}
                  placeholder="e.g., Clarify, Follow up"
                  className="lv-auth-input mt-1.5 w-full rounded-xl px-3 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label htmlFor="vocab-phonetic" className="block text-xs font-medium text-slate-300">
                  {lang === 'bn' ? 'উচ্চারণ নির্দেশিকা (ঐচ্ছিক)' : 'Pronunciation Guide (Optional)'}
                </label>
                <input
                  id="vocab-phonetic"
                  type="text"
                  value={phoneticHint}
                  onChange={(e) => setPhoneticHint(e.target.value)}
                  placeholder="e.g., KLAIR-uh-fy"
                  className="lv-auth-input mt-1.5 w-full rounded-xl px-3 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label htmlFor="vocab-meaning-en" className="block text-xs font-medium text-slate-300">
                  {lang === 'bn' ? 'ইংরেজি অর্থ' : 'English Meaning'} *
                </label>
                <input
                  id="vocab-meaning-en"
                  type="text"
                  required
                  value={meaningEn}
                  onChange={(e) => setMeaningEn(e.target.value)}
                  placeholder="To make something clearer and easier to understand"
                  className="lv-auth-input mt-1.5 w-full rounded-xl px-3 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label htmlFor="vocab-meaning-bn" className="block text-xs font-medium text-slate-300">
                  {lang === 'bn' ? 'বাংলা অর্থ' : 'Bangla Meaning'}
                </label>
                <input
                  id="vocab-meaning-bn"
                  type="text"
                  value={meaningBn}
                  onChange={(e) => setMeaningBn(e.target.value)}
                  placeholder="কোনো বিষয় স্পষ্ট করে বোঝানো"
                  className="lv-auth-input mt-1.5 w-full rounded-xl px-3 py-2 text-sm text-white"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label htmlFor="vocab-example" className="block text-xs font-medium text-slate-300">
                  {lang === 'bn' ? 'বাস্তব উদাহরণ বাক্য' : 'Real-World Example Sentence'} *
                </label>
                <input
                  id="vocab-example"
                  type="text"
                  required
                  value={exampleSentence}
                  onChange={(e) => setExampleSentence(e.target.value)}
                  placeholder="Could you clarify the deadline for this report?"
                  className="lv-auth-input mt-1.5 w-full rounded-xl px-3 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label htmlFor="vocab-difficulty" className="block text-xs font-medium text-slate-300">
                  {lang === 'bn' ? 'কঠিনতা' : 'Difficulty'}
                </label>
                <select
                  id="vocab-difficulty"
                  value={difficulty}
                  onChange={(e) => setDifficulty(e.target.value as VocabDifficulty)}
                  className="lv-auth-input mt-1.5 w-full rounded-xl px-3 py-2 text-sm text-white"
                >
                  <option value="easy">{lang === 'bn' ? 'সহজ' : 'Easy'}</option>
                  <option value="medium">{lang === 'bn' ? 'মাঝারি' : 'Medium'}</option>
                  <option value="hard">{lang === 'bn' ? 'কঠিন' : 'Hard'}</option>
                </select>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="rounded-xl border border-slate-700 px-4 py-2 text-xs font-semibold text-slate-300 hover:text-white cursor-pointer"
              >
                {lang === 'bn' ? 'বাতিল' : 'Cancel'}
              </button>
              <button
                type="submit"
                disabled={savingCard}
                className="lv-portal-btn rounded-xl px-5 py-2 text-xs font-semibold text-white disabled:opacity-50 cursor-pointer"
              >
                {savingCard
                  ? lang === 'bn'
                    ? 'সংরক্ষণ হচ্ছে...'
                    : 'Saving...'
                  : lang === 'bn'
                    ? 'কার্ড সংরক্ষণ করুন'
                    : 'Save Card'}
              </button>
            </div>
          </form>
        )}

        {/* Filter & Search Bar */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-1 rounded-xl border border-slate-800 bg-[#070D24] p-1">
            {(
              [
                { id: 'all', en: `All (${cards.length})`, bn: `সব (${cards.length})` },
                { id: 'due', en: `Due (${dueCards.length})`, bn: `বাকি (${dueCards.length})` },
                { id: 'mastered', en: `Mastered (${summary.masteredCount})`, bn: `মাস্টার্ড (${summary.masteredCount})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterMode(tab.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  filterMode === tab.id
                    ? 'bg-[#142459] text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {lang === 'bn' ? tab.bn : tab.en}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-64">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              aria-label={lang === 'bn' ? 'শব্দ খুঁজুন' : 'Search vocabulary cards'}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={lang === 'bn' ? 'শব্দ বা অর্থ খুঁজুন...' : 'Search words or meanings...'}
              className="lv-auth-input w-full rounded-xl py-2 pl-8 pr-3 text-xs text-white"
            />
          </div>
        </div>

        {/* Deck List */}
        {loading ? (
          <div className="rounded-2xl border border-slate-800 bg-[#0B122C] p-8 text-center text-xs text-slate-400">
            {lang === 'bn' ? 'ভোকাবুলারি ডেক লোড হচ্ছে...' : 'Loading your vocabulary deck...'}
          </div>
        ) : filteredCards.length === 0 ? (
          <div className="rounded-2xl border border-slate-800 bg-[#0B122C] p-8 text-center">
            <Layers className="mx-auto h-7 w-7 text-slate-500" aria-hidden="true" />
            <h3 className="mt-3 font-portal text-base font-bold text-white">
              {cards.length === 0
                ? lang === 'bn'
                  ? 'আপনার ভোকাবুলারি ডেক এখনো খালি'
                  : 'Your vocabulary deck has 0 cards yet'
                : lang === 'bn'
                  ? 'এই ফিল্টারে কোনো কার্ড পাওয়া যায়নি'
                  : 'No vocabulary cards match this filter'}
            </h3>
            <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-slate-400">
              {lang === 'bn'
                ? 'কোনো কাল্পনিক শব্দ যোগ করা হয়নি। নিজের শেখা বাস্তব শব্দ যোগ করুন অথবা স্পিকিং স্টুডিও ও মিস্টেক মেমোরি থেকে ইম্পোর্ট করুন।'
                : 'No synthetic starter words are fabricated. Add expressions from your real conversations or import them from Speaking Studio and Mistake Memory.'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {filteredCards.map((card) => {
              const due = isVocabCardDue(card);
              return (
                <article
                  key={card.id}
                  data-testid="vocab-card-item"
                  className="rounded-xl border border-slate-800 bg-[#0B122C] p-4 flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="font-portal text-base font-bold text-white">{card.word}</h3>
                        <p className="mt-0.5 text-xs text-slate-400">
                          {card.masteryStatus} · {card.reviewCount}{' '}
                          {lang === 'bn' ? 'রিভিউ' : 'reviews'} ·{' '}
                          {due
                            ? lang === 'bn'
                              ? 'এখন রিভিউ উপযুক্ত'
                              : 'Due now'
                            : lang === 'bn'
                              ? `${card.intervalDays} দিন ব্যবধান`
                              : `${card.intervalDays}d interval`}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleDeleteCard(card)}
                        aria-label={`Delete ${card.word}`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-rose-500/10 hover:text-rose-300 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                    <p className="mt-2.5 text-xs font-medium text-slate-200">{card.meaningEn}</p>
                    <p className="mt-0.5 text-xs text-cyan-200">{card.meaningBn}</p>
                    <p className="mt-2 text-xs italic text-slate-400">"{card.exampleSentence}"</p>
                  </div>

                    <div className="flex items-center justify-between border-t border-slate-800/80 pt-3 text-xs">
                      <span className="inline-flex items-center gap-1.5 text-[11px] text-slate-400">
                        <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>
                          {lang === 'bn'
                            ? resolveVocab4StageProgress(card).labelBn
                            : resolveVocab4StageProgress(card).labelEn}
                        </span>
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setReviewingId(card.id);
                          setShowAnswer(false);
                          setSpeedTapChoice(null);
                        }}
                        className="font-semibold text-[#00D9FF] hover:text-cyan-200 cursor-pointer shrink-0"
                      >
                        {lang === 'bn' ? 'এখন রিভিউ করুন →' : 'Practice Recall →'}
                      </button>
                    </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </LearnerShell>
  );
}
