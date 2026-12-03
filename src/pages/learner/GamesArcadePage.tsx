import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  Compass,
  FileText,
  Gamepad2,
  Play,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Star,
  Trophy,
  Volume2,
  XCircle,
} from 'lucide-react';
import { LearnerShell } from '../../components/layout/LearnerShell';
import { useLanguage } from '../../i18n/LanguageContext';
import { useAuth } from '../../context/AuthContext';
import {
  GAME_SKILL_CATEGORIES,
  evaluateStreakProtection,
  type DailyQuestItem,
  type GameSkillCategory,
  type PublicGameQuestionView,
  type PublicLearningGameView,
  type ServerGradedGameResult,
} from '../../domain/learningGameEngine';
import { LEARNING_WORLD_REALMS } from '../../domain/learningWorldEngine';
import {
  fetchLearnerGameCatalog,
  startLearnerGameSession,
  submitLearnerGameById,
  type LearnerGameCatalogItem,
} from '../../services/prd90Api';
import { ConfettiBurst } from '../../components/gamification/ConfettiBurst';
import { InfiniteSentenceSprintWidget } from '../../components/games/InfiniteSentenceSprintWidget';
import {
  computeComboState,
  resolveAdaptiveDifficultyStage,
} from '../../domain/infiniteContentEngine';
import {
  playCelebrationFanfare,
  playCorrectChime,
  playRetryThud,
  playTapPop,
} from '../../utils/soundFx';

const SKILL_LABELS: Record<'all' | GameSkillCategory, { en: string; bn: string }> = {
  all: { en: 'All Skills', bn: 'সব দক্ষতা' },
  vocabulary: { en: 'Vocabulary', bn: 'ভোকাবুলারি' },
  grammar: { en: 'Grammar', bn: 'গ্রামার' },
  listening: { en: 'Listening', bn: 'লিসেনিং' },
  reading: { en: 'Reading', bn: 'রিডিং' },
  writing: { en: 'Writing', bn: 'রাইটিং' },
  speaking: { en: 'Speaking', bn: 'স্পিকিং' },
  mixed: { en: 'Mixed Boss', bn: 'মিশ্র বস' },
};

export function GamesArcadePage() {
  const { lang } = useLanguage();
  const { xpLedger, retryHydration } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const realmFilter = searchParams.get('realm') || '';

  const streakProtection = useMemo(
    () =>
      evaluateStreakProtection(
        xpLedger.map((entry) => entry.verifiedAt),
        new Date().toISOString().slice(0, 10)
      ),
    [xpLedger]
  );

  const [games, setGames] = useState<LearnerGameCatalogItem[]>([]);
  const [dailyQuests, setDailyQuests] = useState<DailyQuestItem[]>([]);
  const [weeklyQuests, setWeeklyQuests] = useState<DailyQuestItem[]>([]);
  const [questCadence, setQuestCadence] = useState<'daily' | 'weekly'>('daily');
  const [totalVerifiedXp, setTotalVerifiedXp] = useState(0);
  const [completedSessions, setCompletedSessions] = useState(0);
  const [selectedSkill, setSelectedSkill] = useState<'all' | GameSkillCategory>('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Active Game Session State
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [activeGame, setActiveGame] = useState<PublicLearningGameView | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [showTranscriptIds, setShowTranscriptIds] = useState<Record<string, boolean>>({});
  const [startingGameId, setStartingGameId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [gradedResult, setGradedResult] = useState<ServerGradedGameResult | null>(null);

  const loadCatalog = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchLearnerGameCatalog();
      setGames(res.games);
      setDailyQuests(res.dailyQuests);
      setWeeklyQuests(res.weeklyQuests ?? []);
      setTotalVerifiedXp(res.totalVerifiedGameXp);
      setCompletedSessions(res.completedSessionsCount);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load learning games.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadCatalog();
  }, [loadCatalog]);

  const filteredGames = useMemo(() => {
    return games.filter((g) => {
      if (selectedSkill !== 'all' && g.skill !== selectedSkill) return false;
      if (realmFilter && g.realmId !== realmFilter) return false;
      return true;
    });
  }, [games, selectedSkill, realmFilter]);

  const activeRealmMeta = useMemo(
    () => LEARNING_WORLD_REALMS.find((r) => r.id === realmFilter) ?? null,
    [realmFilter]
  );

  const adaptiveStage = useMemo(() => {
    const avgBest =
      games.length > 0
        ? Math.round(
            games.reduce((acc, g) => acc + g.personalBest.bestAccuracyPercent, 0) /
              Math.max(1, games.filter((g) => g.personalBest.attempts > 0).length)
          )
        : 0;
    return resolveAdaptiveDifficultyStage(completedSessions, avgBest);
  }, [completedSessions, games]);

  const activeAnsweredCount = useMemo(
    () => Object.values(answers).filter((v) => v.trim().length > 0).length,
    [answers]
  );

  const liveSessionCombo = useMemo(
    () => computeComboState(activeAnsweredCount),
    [activeAnsweredCount]
  );

  const handleStartGame = async (gameId: string) => {
    setStartingGameId(gameId);
    setError(null);
    setGradedResult(null);
    try {
      const res = await startLearnerGameSession(gameId);
      setActiveSessionId(res.session.id);
      setActiveGame(res.game);
      setAnswers({});
      setShowTranscriptIds({});
      playCorrectChime(1);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not start game session.');
    } finally {
      setStartingGameId(null);
    }
  };

  const handleSelectToken = (q: PublicGameQuestionView, token: string) => {
    playTapPop();
    const current = (answers[q.id] ?? '').trim();
    const next = current ? `${current} ${token}` : token;
    setAnswers((prev) => ({ ...prev, [q.id]: next }));
  };

  const handleSpeakAudio = (text: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = 'en-US';
      utter.rate = 0.94;
      window.speechSynthesis.speak(utter);
    } catch {
      // SpeechSynthesis unavailable in headless browser; transcript toggle always available
    }
  };

  const handleSubmitGame = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSessionId || !activeGame) return;
    setSubmitting(true);
    setError(null);
    try {
      const payload = activeGame.questions.map((q) => ({
        questionId: q.id,
        response: answers[q.id] ?? '',
      }));
      const res = await submitLearnerGameById(activeGame.id, activeSessionId, payload);
      setGradedResult(res.result);
      if (res.result.passed) {
        playCelebrationFanfare();
      } else {
        playRetryThud();
      }
      await loadCatalog();
      void retryHydration();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to grade game submission.');
    } finally {
      setSubmitting(false);
    }
  };

  const closePlayer = () => {
    setActiveSessionId(null);
    setActiveGame(null);
    setGradedResult(null);
    setAnswers({});
  };

  return (
    <LearnerShell
      title={lang === 'bn' ? 'লার্নিং গেমস আর্কেড' : 'Learning Games'}
      subtitle={
        lang === 'bn'
          ? 'প্রতিটি গেম বাস্তব CEFR দক্ষতার সাথে যুক্ত এবং সার্ভার-ভেরিফাইড XP প্রদান করে'
          : 'Skill-mapped English missions with server-verified grading and World progress'
      }
    >
      <div className="mx-auto max-w-6xl space-y-6 pb-10">
        {error && (
          <div
            role="alert"
            className="rounded-xl border border-rose-500/40 bg-rose-950/40 px-4 py-3 text-sm text-rose-200"
          >
            {error}
          </div>
        )}

        {/* Active Game Player View */}
        {activeGame ? (
          <section
            aria-label={activeGame.titleEn}
            className="rounded-2xl border border-slate-800 bg-[#0D1429] p-5 sm:p-7"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
              <div className="space-y-1">
                <button
                  type="button"
                  onClick={closePlayer}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-sky-400 hover:text-sky-300 cursor-pointer"
                >
                  <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{lang === 'bn' ? 'সব গেমে ফিরুন' : 'Back to Games Catalog'}</span>
                </button>
                <h2 className="text-xl font-bold text-white">
                  {lang === 'bn' ? activeGame.titleBn : activeGame.titleEn}
                </h2>
                <p className="text-xs text-slate-400">
                  {activeGame.cefrLevel} · {SKILL_LABELS[activeGame.skill][lang]} ·{' '}
                  {lang === 'bn' ? `সর্বোচ্চ ${activeGame.maxXpReward} XP` : `Up to ${activeGame.maxXpReward} verified XP`}
                </p>
              </div>
              <div className="text-right text-xs text-slate-400 space-y-1">
                <div className="inline-flex items-center gap-1.5 text-emerald-400">
                  <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                  <span>{lang === 'bn' ? 'সার্ভার-ভেরিফাইড স্কোরিং' : 'Server-Verified Grading'}</span>
                </div>
                <div className="font-mono text-[11px] text-cyan-300 tabular-nums">
                  {lang === 'bn' ? adaptiveStage.labelBn : adaptiveStage.labelEn} ·{' '}
                  {liveSessionCombo.multiplier}x {lang === 'bn' ? 'ছন্দ' : 'Momentum'}
                </div>
              </div>
            </div>

            {gradedResult ? (
              <div className="relative mt-6 space-y-6" data-testid="game-result-panel">
                <ConfettiBurst
                  active={gradedResult.passed}
                  xpLabel={
                    gradedResult.serverVerifiedXp > 0
                      ? `+${gradedResult.serverVerifiedXp} Verified XP`
                      : null
                  }
                />
                <div className="grid grid-cols-1 gap-4 rounded-xl border border-slate-700/80 bg-[#090F22] p-5 sm:grid-cols-4">
                  <div>
                    <p className="text-xs uppercase tracking-wider text-slate-400">
                      {lang === 'bn' ? 'নির্ভুলতা' : 'Accuracy'}
                    </p>
                    <p className="mt-1 text-2xl font-bold text-white">
                      {gradedResult.accuracyPercent}%
                    </p>
                    <p className="text-xs text-slate-400">
                      {gradedResult.correctCount} / {gradedResult.totalQuestions}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs uppercase tracking-wider text-slate-400">
                      {lang === 'bn' ? 'ভেরিফাইড XP' : 'Verified XP'}
                    </p>
                    <p className="mt-1 text-2xl font-bold text-emerald-400" data-testid="game-verified-xp">
                      +{gradedResult.serverVerifiedXp} XP
                    </p>
                    <p className="text-xs text-slate-400">
                      {gradedResult.passed
                        ? lang === 'bn'
                          ? 'মিশন সফল'
                          : 'Mission passed'
                        : lang === 'bn'
                          ? 'পুনরায় অনুশীলন করুন'
                          : 'Keep practicing'}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs uppercase tracking-wider text-slate-400">
                      {lang === 'bn' ? 'অর্জিত স্টার' : 'Realm Stars'}
                    </p>
                    <div className="mt-1 flex items-center gap-1">
                      {[1, 2, 3].map((n) => (
                        <Star
                          key={n}
                          className={`h-5 w-5 ${
                            n <= gradedResult.starsEarned
                              ? 'fill-amber-400 text-amber-400'
                              : 'text-slate-700'
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                  <div className="flex flex-col justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleStartGame(activeGame.id)}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-sky-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-sky-500 cursor-pointer"
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{lang === 'bn' ? 'আবার খেলুন' : 'Play New Round'}</span>
                    </button>
                    <Link
                      to="/app/world"
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-700 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:border-sky-500/60"
                    >
                      <Compass className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{lang === 'bn' ? '৩ডি ওয়ার্ল্ড দেখুন' : 'View 3D World'}</span>
                    </Link>
                  </div>
                </div>

                {gradedResult.antiCheatFlags.length > 0 && (
                  <div className="rounded-xl border border-amber-500/40 bg-amber-950/30 px-4 py-3 text-xs text-amber-200">
                    {lang === 'bn'
                      ? 'অস্বাভাবিক দ্রুত সাবমিশন শনাক্ত হওয়ায় XP সুরক্ষার জন্য ০ রাখা হয়েছে। স্বাভাবিক গতিতে অনুশীলন করুন।'
                      : 'Server anti-cheat flagged unusually fast completion; XP was held at 0 to protect fair progression.'}
                  </div>
                )}

                <div className="space-y-3">
                  <h3 className="text-sm font-semibold text-white">
                    {lang === 'bn' ? 'উত্তর বিশ্লেষণ ও ব্যাখ্যা' : 'Answer Review & Explanations'}
                  </h3>
                  {gradedResult.questionResults.map((qr, idx) => (
                    <div
                      key={qr.questionId}
                      className={`rounded-xl border p-4 ${
                        qr.correct
                          ? 'border-emerald-500/30 bg-emerald-950/20'
                          : 'border-rose-500/30 bg-rose-950/20'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="space-y-1 text-sm">
                          <div className="flex items-center gap-2 font-semibold text-white">
                            {qr.correct ? (
                              <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                            ) : (
                              <XCircle className="h-4 w-4 text-rose-400 shrink-0" />
                            )}
                            <span>
                              #{idx + 1} — {qr.correct ? (lang === 'bn' ? 'সঠিক' : 'Correct') : lang === 'bn' ? 'সংশোধন প্রয়োজন' : 'Needs Review'}
                            </span>
                          </div>
                          <p className="text-xs text-slate-300">
                            {lang === 'bn' ? 'আপনার উত্তর:' : 'Your answer:'}{' '}
                            <span className="font-medium text-white">{qr.submitted || '—'}</span>
                            {!qr.correct && (
                              <>
                                {' · '}
                                {lang === 'bn' ? 'সঠিক উত্তর:' : 'Expected:'}{' '}
                                <span className="font-medium text-emerald-300">
                                  {qr.canonicalAnswer}
                                </span>
                              </>
                            )}
                          </p>
                          <p className="text-xs leading-relaxed text-slate-300">
                            {lang === 'bn' ? qr.explanationBn : qr.explanationEn}
                          </p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmitGame} className="mt-6 space-y-6">
                <p className="text-sm text-slate-300">
                  {lang === 'bn' ? activeGame.instructionsBn : activeGame.instructionsEn}
                </p>

                <div className="space-y-5">
                  {activeGame.questions.map((q, idx) => {
                    const currentVal = answers[q.id] ?? '';
                    const transcriptVisible = Boolean(showTranscriptIds[q.id]);
                    return (
                      <fieldset
                        key={q.id}
                        className="rounded-xl border border-slate-800 bg-[#090F22] p-4 sm:p-5"
                      >
                        <legend className="px-1 text-xs font-semibold uppercase tracking-wider text-sky-400">
                          {lang === 'bn' ? `প্রশ্ন ${idx + 1}` : `Challenge ${idx + 1}`}
                        </legend>

                        {q.contextPassageEn && (
                          <div className="mt-2 rounded-lg border border-slate-800 bg-[#0D1429] p-3.5 text-sm leading-relaxed text-slate-200 max-w-[65ch]">
                            {q.contextPassageEn}
                          </div>
                        )}

                        {q.spokenAudioTextEn && (
                          <div className="mt-3 flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleSpeakAudio(q.spokenAudioTextEn!)}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-sky-500/40 bg-sky-500/10 px-3 py-1.5 text-xs font-semibold text-sky-300 hover:bg-sky-500/20 cursor-pointer"
                            >
                              <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>{lang === 'bn' ? 'অডিও শুনুন' : 'Play Audio Clip'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setShowTranscriptIds((prev) => ({ ...prev, [q.id]: !prev[q.id] }))
                              }
                              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-300 hover:text-white cursor-pointer"
                            >
                              <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>
                                {transcriptVisible
                                  ? lang === 'bn'
                                    ? 'ট্রান্সক্রিপ্ট লুকান'
                                    : 'Hide Transcript'
                                  : lang === 'bn'
                                    ? 'ট্রান্সক্রিপ্ট দেখুন'
                                    : 'Show Transcript'}
                              </span>
                            </button>
                            {transcriptVisible && (
                              <p className="mt-2 w-full rounded-lg border border-slate-800 bg-[#0D1429] p-3 text-xs leading-relaxed text-slate-300">
                                {q.spokenAudioTextEn}
                              </p>
                            )}
                          </div>
                        )}

                        <p className="mt-3 text-sm font-medium text-white">
                          {lang === 'bn' ? q.promptBn : q.promptEn}
                        </p>

                        {q.options && q.options.length > 0 ? (
                          <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                            {q.options.map((opt) => {
                              const selected = currentVal === opt;
                              return (
                                <button
                                  key={opt}
                                  type="button"
                                  data-testid={`game-opt-${q.id}`}
                                  onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: opt }))}
                                  className={`rounded-xl border px-3.5 py-2.5 text-left text-sm transition-colors cursor-pointer ${
                                    selected
                                      ? 'border-sky-500 bg-sky-500/15 font-semibold text-white'
                                      : 'border-slate-800 bg-[#0D1429] text-slate-300 hover:border-slate-600 hover:text-white'
                                  }`}
                                >
                                  {opt}
                                </button>
                              );
                            })}
                          </div>
                        ) : q.format === 'sentence_order' && q.scrambledTokens ? (
                          <div className="mt-3 space-y-3">
                            <div className="flex flex-wrap gap-2">
                              {q.scrambledTokens.map((tok, tIdx) => (
                                <button
                                  key={`${tok}_${tIdx}`}
                                  type="button"
                                  onClick={() => handleSelectToken(q, tok)}
                                  className="rounded-lg border border-slate-700 bg-[#0D1429] px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-sky-500 cursor-pointer"
                                >
                                  {tok}
                                </button>
                              ))}
                              {currentVal && (
                                <button
                                  type="button"
                                  onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: '' }))}
                                  className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-rose-300 hover:border-rose-500/50 cursor-pointer"
                                >
                                  {lang === 'bn' ? 'মুছুন' : 'Clear'}
                                </button>
                              )}
                            </div>
                            <input
                              type="text"
                              value={currentVal}
                              onChange={(e) =>
                                setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))
                              }
                              placeholder={
                                lang === 'bn'
                                  ? 'শব্দগুলো সাজান বা সরাসরি টাইপ করুন...'
                                  : 'Tap tiles in order or type the full English sentence...'
                              }
                              className="w-full rounded-xl border border-slate-700 bg-[#0D1429] px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-sky-500 focus:outline-none"
                            />
                          </div>
                        ) : (
                          <div className="mt-3">
                            <input
                              type="text"
                              value={currentVal}
                              onChange={(e) =>
                                setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))
                              }
                              placeholder={
                                lang === 'bn' ? 'সঠিক শব্দ বা অংশ লিখুন...' : 'Type your repaired word or phrase...'
                              }
                              className="w-full rounded-xl border border-slate-700 bg-[#0D1429] px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-sky-500 focus:outline-none"
                            />
                          </div>
                        )}
                      </fieldset>
                    );
                  })}
                </div>

                {/* Live Completion Progress Bar */}
                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800/90">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-sky-400 via-violet-500 to-emerald-400 transition-all duration-300"
                    style={{
                      width: `${Math.round(
                        (Object.values(answers).filter((v) => v.trim().length > 0).length /
                          Math.max(1, activeGame.questions.length)) *
                          100
                      )}%`,
                    }}
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 pt-4">
                  <p className="text-xs text-slate-400 tabular-nums">
                    {lang === 'bn'
                      ? `${Object.values(answers).filter((v) => v.trim().length > 0).length} / ${activeGame.questions.length} উত্তর দেওয়া হয়েছে · ফ্রেশ শাফেলড রাউন্ড`
                      : `${Object.values(answers).filter((v) => v.trim().length > 0).length} of ${activeGame.questions.length} answered · Dynamic shuffled round`}
                  </p>
                  <button
                    type="submit"
                    disabled={submitting}
                    data-testid="game-submit-btn"
                    className="inline-flex items-center gap-2 rounded-xl bg-sky-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-sky-500 disabled:opacity-50 cursor-pointer"
                  >
                    <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                    <span>
                      {submitting
                        ? lang === 'bn'
                          ? 'সার্ভারে যাচাই হচ্ছে...'
                          : 'Grading on server...'
                        : lang === 'bn'
                          ? 'উত্তর জমা দিন ও XP অর্জন করুন'
                          : 'Submit for Verified Grading'}
                    </span>
                  </button>
                </div>
              </form>
            )}
          </section>
        ) : (
          <>
            {/* Top Summary & Daily Quests */}
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
              <div className="rounded-2xl border border-slate-800 bg-[#0D1429] p-5 lg:col-span-1">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    {lang === 'bn' ? 'ভেরিফাইড গেম অগ্রগতি' : 'Verified Game Progress'}
                  </span>
                  <Trophy className="h-4 w-4 text-amber-400" aria-hidden="true" />
                </div>
                <div className="mt-3 flex items-baseline gap-2">
                  <span className="text-3xl font-bold text-white" data-testid="arcade-total-xp">
                    {totalVerifiedXp}
                  </span>
                  <span className="text-sm font-medium text-emerald-400">XP</span>
                </div>
                <p className="mt-1 text-xs text-slate-400">
                  {completedSessions === 0
                    ? lang === 'bn'
                      ? 'এখনো কোনো গেম সম্পন্ন হয়নি — নিচের যেকোনো মিশন দিয়ে শুরু করুন।'
                      : 'No completed runs yet — launch any mission below to earn verified XP.'
                    : lang === 'bn'
                      ? `${completedSessions}টি সার্ভার-ভেরিফাইড রাউন্ড সম্পন্ন হয়েছে।`
                      : `${completedSessions} server-verified session${completedSessions === 1 ? '' : 's'} completed.`}
                </p>
                <div className="mt-3 rounded-xl border border-slate-800 bg-[#090F22] p-3 text-xs space-y-1">
                  <div className="flex items-center justify-between text-slate-300">
                    <span>{lang === 'bn' ? 'ভেরিফাইড স্ট্রিক' : 'Verified Streak'}</span>
                    <span className="font-semibold text-white tabular-nums">
                      {streakProtection.currentStreakDays}{' '}
                      {lang === 'bn' ? 'দিন' : streakProtection.currentStreakDays === 1 ? 'day' : 'days'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-slate-400">
                    <span>{lang === 'bn' ? 'স্ট্রিক ফ্রিজ সুরক্ষা' : 'Streak Freeze Bank'}</span>
                    <span className="font-medium text-cyan-300 tabular-nums">
                      {streakProtection.freezesAvailable} / 2{' '}
                      {lang === 'bn' ? 'সক্রিয়' : 'ready'}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500">
                    {streakProtection.freezesAvailable >= 2
                      ? lang === 'bn'
                        ? 'সর্বোচ্চ ২টি স্ট্রিক ফ্রিজ প্রস্তুত রয়েছে।'
                        : 'Max 2 streak freezes banked from verified days.'
                      : lang === 'bn'
                        ? `পরবর্তী ফ্রিজের জন্য আরও ${streakProtection.daysUntilNextFreeze}টি সক্রিয় দিন প্রয়োজন।`
                        : `${streakProtection.daysUntilNextFreeze} more verified active day${streakProtection.daysUntilNextFreeze === 1 ? '' : 's'} to earn a freeze.`}
                  </p>
                  <div className="flex items-center justify-between border-t border-slate-800/80 pt-1.5 text-slate-300">
                    <span>{lang === 'bn' ? 'অ্যাডাপটিভ স্তর' : 'Adaptive Mastery Tier'}</span>
                    <span className="font-mono font-semibold text-violet-300">
                      {adaptiveStage.stepNumber}/4
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400">
                    {lang === 'bn' ? adaptiveStage.labelBn : adaptiveStage.labelEn}
                  </p>
                </div>
                <div className="mt-4">
                  <Link
                    to="/app/world"
                    className="inline-flex items-center gap-2 rounded-xl border border-sky-500/40 bg-sky-500/10 px-3.5 py-2 text-xs font-semibold text-sky-300 hover:bg-sky-500/20"
                  >
                    <Compass className="h-4 w-4" aria-hidden="true" />
                    <span>{lang === 'bn' ? '৩ডি লার্নিং ইউনিভার্স খুলুন' : 'Explore 3D Learning Universe'}</span>
                  </Link>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-800 bg-[#0D1429] p-5 lg:col-span-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-sky-400" aria-hidden="true" />
                    <h2 className="text-sm font-semibold text-white">
                      {questCadence === 'daily'
                        ? lang === 'bn'
                          ? 'দৈনিক কুয়েস্ট (সার্ভার-ভেরিফাইড)'
                          : 'Daily Quests (Server-Verified)'
                        : lang === 'bn'
                          ? 'সাপ্তাহিক কুয়েস্ট (সার্ভার-ভেরিফাইড)'
                          : 'Weekly Quests (Server-Verified)'}
                    </h2>
                  </div>
                  <div
                    className="inline-flex rounded-lg border border-slate-800 bg-[#090F22] p-0.5"
                    role="tablist"
                    aria-label={lang === 'bn' ? 'কুয়েস্ট সময়কাল' : 'Quest cadence'}
                  >
                    <button
                      type="button"
                      role="tab"
                      data-testid="quest-tab-daily"
                      aria-selected={questCadence === 'daily'}
                      onClick={() => setQuestCadence('daily')}
                      className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                        questCadence === 'daily'
                          ? 'bg-sky-600 text-white'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {lang === 'bn' ? 'দৈনিক' : 'Daily'}
                    </button>
                    <button
                      type="button"
                      role="tab"
                      data-testid="quest-tab-weekly"
                      aria-selected={questCadence === 'weekly'}
                      onClick={() => setQuestCadence('weekly')}
                      className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                        questCadence === 'weekly'
                          ? 'bg-sky-600 text-white'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {lang === 'bn' ? 'সাপ্তাহিক' : 'Weekly'}
                    </button>
                  </div>
                </div>
                <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
                  {(questCadence === 'daily' ? dailyQuests : weeklyQuests).map((quest) => {
                    const pct =
                      quest.targetCount > 0
                        ? Math.min(100, Math.round((quest.currentCount / quest.targetCount) * 100))
                        : 0;
                    return (
                      <div
                        key={quest.id}
                        className={`rounded-xl border p-3.5 ${
                          quest.completed
                            ? 'border-emerald-500/40 bg-emerald-950/20'
                            : 'border-slate-800 bg-[#090F22]'
                        }`}
                      >
                        <p className="text-xs font-medium text-slate-200">
                          {lang === 'bn' ? quest.titleBn : quest.titleEn}
                        </p>
                        <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                          <div
                            className={`h-full rounded-full transition-all ${
                              quest.completed ? 'bg-emerald-400' : 'bg-sky-500'
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <div className="mt-2 flex items-center justify-between text-xs tabular-nums">
                          <span className={quest.completed ? 'font-semibold text-emerald-400' : 'text-slate-400'}>
                            {quest.currentCount} / {quest.targetCount}
                          </span>
                          <span className="font-semibold text-sky-400">+{quest.xpBonus} XP</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Infinite Auto-Fresh 8-Language Sentence Sprint (Zero Boredom Engine) */}
            <InfiniteSentenceSprintWidget lang={lang} />

            {/* Active Realm Filter Notice */}
            {activeRealmMeta && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-sky-500/30 bg-sky-950/25 px-4 py-3 text-sm text-sky-100">
                <span>
                  {lang === 'bn'
                    ? `রেলম ফিল্টার চালু: ${activeRealmMeta.nameBn}`
                    : `Filtered by 3D World realm: ${activeRealmMeta.nameEn}`}
                </span>
                <button
                  type="button"
                  onClick={() => setSearchParams({})}
                  className="text-xs font-semibold text-sky-300 underline hover:text-white cursor-pointer"
                >
                  {lang === 'bn' ? 'সব রেলম দেখুন' : 'Show all realms'}
                </button>
              </div>
            )}

            {/* Skill Filter Tabs with Live Category Counts */}
            <div className="flex flex-wrap gap-2" role="tablist" aria-label="Game skill filter">
              {(['all', ...GAME_SKILL_CATEGORIES] as const).map((skill) => {
                const active = selectedSkill === skill;
                const count =
                  skill === 'all'
                    ? games.filter((g) => !realmFilter || g.realmId === realmFilter).length
                    : games.filter(
                        (g) => g.skill === skill && (!realmFilter || g.realmId === realmFilter)
                      ).length;
                return (
                  <button
                    key={skill}
                    type="button"
                    role="tab"
                    data-testid={`skill-tab-${skill}`}
                    aria-selected={active}
                    onClick={() => setSelectedSkill(skill)}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                      active
                        ? 'border-sky-500 bg-sky-600 text-white'
                        : 'border-slate-800 bg-[#0D1429] text-slate-300 hover:border-slate-700 hover:text-white'
                    }`}
                  >
                    {SKILL_LABELS[skill][lang]}{' '}
                    <span className={active ? 'text-sky-100' : 'text-slate-500'}>({count})</span>
                  </button>
                );
              })}
            </div>

            {/* Games Grid */}
            {loading ? (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {[1, 2, 3, 4].map((n) => (
                  <div
                    key={n}
                    className="h-44 animate-pulse rounded-2xl border border-slate-800 bg-[#0D1429]"
                  />
                ))}
              </div>
            ) : filteredGames.length === 0 ? (
              <div className="rounded-2xl border border-slate-800 bg-[#0D1429] p-8 text-center">
                <p className="text-sm text-slate-300">
                  {lang === 'bn'
                    ? 'এই ফিল্টারে কোনো গেম পাওয়া যায়নি।'
                    : 'No learning games match the active filter.'}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {filteredGames.map((game) => (
                  <article
                    key={game.id}
                    className="flex flex-col justify-between rounded-2xl border border-slate-800 bg-[#0D1429] p-5 transition-colors hover:border-sky-500/40"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-xs font-semibold uppercase tracking-wider text-sky-400">
                            {SKILL_LABELS[game.skill][lang]} · {game.cefrLevel} · {game.questionCount}{' '}
                            {lang === 'bn' ? 'ধাপ' : 'stages'}
                          </p>
                          <h3 className="mt-1 text-base font-bold text-white">
                            {lang === 'bn' ? game.titleBn : game.titleEn}
                          </h3>
                        </div>
                        <div className="flex items-center gap-0.5" aria-label={`${game.personalBest.bestStars} of 3 stars`}>
                          {[1, 2, 3].map((s) => (
                            <Star
                              key={s}
                              className={`h-4 w-4 ${
                                s <= game.personalBest.bestStars
                                  ? 'fill-amber-400 text-amber-400'
                                  : 'text-slate-700'
                              }`}
                            />
                          ))}
                        </div>
                      </div>
                      <p className="mt-2 text-sm leading-relaxed text-slate-300">
                        {lang === 'bn' ? game.descriptionBn : game.descriptionEn}
                      </p>
                      <p className="mt-2 text-xs text-slate-400">
                        {lang === 'bn' ? 'লক্ষ্য:' : 'Objective:'} {game.learningObjectives[0]}
                      </p>
                    </div>

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-800/80 pt-3">
                      <div className="text-xs text-slate-400">
                        {game.personalBest.attempts > 0
                          ? lang === 'bn'
                            ? `সেরা স্কোর: ${game.personalBest.bestAccuracyPercent}% · ${game.personalBest.attempts} বার খেলা হয়েছে`
                            : `Best: ${game.personalBest.bestAccuracyPercent}% · ${game.personalBest.attempts} run${game.personalBest.attempts === 1 ? '' : 's'}`
                          : lang === 'bn'
                            ? `সর্বোচ্চ +${game.maxXpReward} ভেরিফাইড XP`
                            : `Up to +${game.maxXpReward} verified XP`}
                      </div>
                      <button
                        type="button"
                        data-testid={`play-game-${game.id}`}
                        disabled={startingGameId === game.id}
                        onClick={() => void handleStartGame(game.id)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-500 disabled:opacity-50 cursor-pointer"
                      >
                        {startingGameId === game.id ? (
                          <Gamepad2 className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : (
                          <Play className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                        <span>
                          {startingGameId === game.id
                            ? lang === 'bn'
                              ? 'চালু হচ্ছে...'
                              : 'Starting...'
                            : lang === 'bn'
                              ? 'মিশন শুরু করুন'
                              : 'Start Mission'}
                        </span>
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </LearnerShell>
  );
}
