import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowRightLeft,
  CheckCircle2,
  Globe2,
  Languages,
  Loader2,
  Sparkles,
} from 'lucide-react';
import {
  BANGLA_BRIDGE_EXERCISES,
  BANGLA_BRIDGE_PATTERNS,
  type BanglaBridgeEvaluationResult,
  type BanglaBridgeExercise,
  type BridgeExplanationMode,
  type BridgeRegister,
} from '../../domain/banglaBridgeEngine';
import { evaluateBanglaBridge } from '../../services/prd61Api';
import { useLanguage } from '../../i18n/LanguageContext';

export function BanglaBridgeLabPanel() {
  const { lang } = useLanguage();
  const [banglaText, setBanglaText] = useState<string>(BANGLA_BRIDGE_EXERCISES[0].banglaPrompt);
  const [learnerAttemptEn, setLearnerAttemptEn] = useState('');
  const [targetRegister, setTargetRegister] = useState<BridgeRegister>('workplace');
  const [explanationMode, setExplanationMode] = useState<BridgeExplanationMode>('bilingual');
  const [activeExerciseId, setActiveExerciseId] = useState<string | undefined>(
    BANGLA_BRIDGE_EXERCISES[0].id
  );
  const [showHint, setShowHint] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<BanglaBridgeEvaluationResult | null>(null);
  const [patternFilter, setPatternFilter] = useState<string>('all');

  const activeExercise: BanglaBridgeExercise | undefined = BANGLA_BRIDGE_EXERCISES.find(
    (ex) => ex.id === activeExerciseId
  );

  const handleLoadExercise = (exercise: BanglaBridgeExercise) => {
    setActiveExerciseId(exercise.id);
    setBanglaText(exercise.banglaPrompt);
    setLearnerAttemptEn('');
    setShowHint(false);
    setResult(null);
    setError(null);
  };

  const handleEvaluate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError(null);
    setSubmitting(true);
    try {
      const res = await evaluateBanglaBridge({
        banglaText,
        learnerAttemptEn: learnerAttemptEn.trim() || undefined,
        targetRegister,
        explanationMode,
        exerciseId: activeExerciseId,
      });
      setResult(res.result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to evaluate Bangla-to-English phrase.');
    } finally {
      setSubmitting(false);
    }
  };

  const filteredPatterns =
    patternFilter === 'all'
      ? BANGLA_BRIDGE_PATTERNS
      : BANGLA_BRIDGE_PATTERNS.filter((p) => p.cefr === patternFilter);

  const showBanglaExplanations = explanationMode === 'bilingual';

  return (
    <div className="space-y-6" data-testid="bangla-bridge-lab">
      {/* Honesty & Multi-Register Accuracy Banner (PRD §31.3) */}
      <div className="rounded-2xl border border-cyan-400/25 bg-[#0A1334] p-4 flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3 max-w-2xl">
          <Languages className="mt-0.5 h-5 w-5 shrink-0 text-[#00D9FF]" aria-hidden="true" />
          <div className="space-y-1">
            <h2 className="text-sm font-bold text-white">
              {lang === 'bn'
                ? 'বাংলা-টু-ইংরেজি লার্নিং ব্রিজ (অর্থভিত্তিক ও স্বাভাবিক ইংরেজি)'
                : 'Bangla-to-English Learning Bridge'}
            </h2>
            <p className="text-xs leading-relaxed text-slate-300">
              {lang === 'bn'
                ? 'প্রতিটি বাংলা বাক্যের একটিমাত্র ইংরেজি অনুবাদ হয় না। পরিস্থিতি অনুযায়ী স্বাভাবিক বিকল্প, SOV → SVO গঠন তুলনা এবং সাধারণ বাংলা-প্রভাবিত ভুলগুলো এখানে শিখুন।'
                : 'Every Bangla idea can be expressed naturally in multiple English ways depending on context and politeness. Compare SOV → SVO structure and respect valid regional style.'}
            </p>
          </div>
        </div>

        {/* Gradual English-Only Mode Toggle */}
        <div className="flex items-center gap-2 rounded-xl border border-slate-700 bg-[#060C24] p-1">
          <button
            type="button"
            onClick={() => setExplanationMode('bilingual')}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
              explanationMode === 'bilingual'
                ? 'bg-[#3B82F6] text-white'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            EN + বাংলা
          </button>
          <button
            type="button"
            onClick={() => setExplanationMode('english_only')}
            data-testid="bangla-bridge-english-only-toggle"
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
              explanationMode === 'english_only'
                ? 'bg-emerald-600 text-white'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            English-Only Mode
          </button>
        </div>
      </div>

      {/* Main Studio Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Meaning-Based Practice Prompts */}
        <aside className="space-y-3 lg:col-span-4">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              {lang === 'bn' ? 'অর্থভিত্তিক অনুশীলন প্রম্পট' : 'Meaning-Based Prompts'}
            </h3>
            <span className="font-mono text-[11px] text-slate-500">
              {BANGLA_BRIDGE_EXERCISES.length} prompts
            </span>
          </div>
          <div className="space-y-2.5">
            {BANGLA_BRIDGE_EXERCISES.map((ex) => {
              const active = activeExerciseId === ex.id;
              return (
                <button
                  key={ex.id}
                  type="button"
                  onClick={() => handleLoadExercise(ex)}
                  className={`w-full rounded-xl border p-3.5 text-left transition-colors cursor-pointer ${
                    active
                      ? 'border-cyan-400/50 bg-[#0E1A42] text-white'
                      : 'border-slate-800 bg-[#0A1334]/75 text-slate-300 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between font-mono text-[11px] text-slate-400">
                    <span>{ex.cefr}</span>
                    <span className="truncate max-w-[180px]">
                      {showBanglaExplanations && lang === 'bn' ? ex.contextBn : ex.contextEn}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs font-medium leading-relaxed text-white">
                    {ex.banglaPrompt}
                  </p>
                </button>
              );
            })}
          </div>
        </aside>

        {/* Right: Interactive Bridge Composer + Results */}
        <section className="space-y-5 lg:col-span-8">
          <form
            onSubmit={handleEvaluate}
            className="rounded-2xl border border-slate-800/90 bg-[#0A1334]/95 p-5 sm:p-6 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="bangla-bridge-source" className="text-xs font-semibold text-slate-200">
                {lang === 'bn'
                  ? 'বাংলা বাক্য বা ভাবনা লিখুন'
                  : 'Bangla Sentence or Idea to Express Naturally'}
              </label>
              <div className="flex items-center gap-2">
                <label htmlFor="bangla-bridge-register" className="text-[11px] text-slate-400">
                  Register:
                </label>
                <select
                  id="bangla-bridge-register"
                  value={targetRegister}
                  onChange={(e) => setTargetRegister(e.target.value as BridgeRegister)}
                  className="rounded-lg border border-slate-700 bg-[#060C24] px-2.5 py-1 text-xs text-white focus:border-[#00D9FF] focus:outline-none"
                >
                  <option value="everyday">Everyday Spoken</option>
                  <option value="workplace">Polite / Workplace</option>
                  <option value="formal">Formal / Academic</option>
                </select>
              </div>
            </div>

            <textarea
              id="bangla-bridge-source"
              rows={3}
              required
              value={banglaText}
              onChange={(e) => {
                setBanglaText(e.target.value);
                if (activeExercise && e.target.value.trim() !== activeExercise.banglaPrompt.trim()) {
                  setActiveExerciseId(undefined);
                }
              }}
              placeholder="উদাহরণ: ট্রাফিক জ্যামের কারণে আমার পৌঁছাতে ১০ মিনিট দেরি হবে।"
              className="w-full rounded-xl border border-slate-700 bg-[#060C24] p-3.5 text-sm leading-relaxed text-white placeholder:text-slate-500 focus:border-[#00D9FF] focus:outline-none"
            />

            {activeExercise && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-[#060C24] px-3.5 py-2.5 text-xs">
                <span className="text-slate-300">
                  <strong className="text-white">Focus:</strong> {activeExercise.targetFocusEn}
                </span>
                <button
                  type="button"
                  onClick={() => setShowHint((h) => !h)}
                  className="font-semibold text-[#00D9FF] hover:text-cyan-200 cursor-pointer"
                >
                  {showHint ? 'Hide Hint' : 'Show Hint'}
                </button>
                {showHint && (
                  <p className="w-full pt-1 text-slate-300 border-t border-slate-800/80">
                    {showBanglaExplanations
                      ? `${activeExercise.englishOnlyHint} — ${activeExercise.bilingualHintBn}`
                      : activeExercise.englishOnlyHint}
                  </p>
                )}
              </div>
            )}

            <div>
              <label htmlFor="bangla-bridge-attempt" className="block text-xs font-medium text-slate-300">
                {lang === 'bn'
                  ? 'আপনার ইংরেজি চেষ্টা (ঐচ্ছিক — বাংলা-L1 ভুল যাচাই করতে লিখুন)'
                  : 'Your English Attempt (Optional — Write how you would say it to check L1 traps)'}
              </label>
              <textarea
                id="bangla-bridge-attempt"
                rows={2}
                value={learnerAttemptEn}
                onChange={(e) => setLearnerAttemptEn(e.target.value)}
                placeholder="e.g., I am agree we should discuss about the traffic delay..."
                className="mt-1.5 w-full rounded-xl border border-slate-700 bg-[#060C24] p-3.5 text-sm text-white placeholder:text-slate-500 focus:border-[#00D9FF] focus:outline-none"
              />
            </div>

            {error && (
              <p role="alert" className="rounded-lg border border-rose-500/40 bg-rose-950/30 px-4 py-2 text-xs text-rose-200">
                {error}
              </p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-[11px] text-slate-400">
                Shows everyday, workplace, and formal alternatives plus SOV → SVO structure notes.
              </p>
              <button
                type="submit"
                disabled={submitting}
                data-testid="bangla-bridge-submit"
                className="inline-flex items-center gap-2 rounded-xl bg-[#3B82F6] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#2563EB] disabled:opacity-50 cursor-pointer"
              >
                {submitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <ArrowRightLeft className="h-4 w-4" />
                )}
                <span>
                  {submitting
                    ? 'Analyzing...'
                    : lang === 'bn'
                      ? 'স্বাভাবিক ইংরেজি বিশ্লেষণ করুন'
                      : 'Bridge to Natural English'}
                </span>
              </button>
            </div>
          </form>

          {/* Evaluation Output */}
          {result && (
            <div
              className="rounded-2xl border border-cyan-400/30 bg-[#0A1334]/95 p-5 sm:p-6 space-y-5"
              data-testid="bangla-bridge-result"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-[#00D9FF]" aria-hidden="true" />
                  <h3 className="text-sm font-bold text-white">Natural English Alternatives</h3>
                </div>
                <span className="font-mono text-[11px] text-slate-400">
                  {result.evaluationSource === 'gemini_ai'
                    ? `AI Evaluated · ${result.modelUsed}`
                    : `Rule-Based Check · ${result.modelUsed}`}
                </span>
              </div>

              <div className="text-xs text-slate-300 space-y-1">
                <p>{result.meaningSummaryEn}</p>
                {showBanglaExplanations && (
                  <p className="text-cyan-200/90">{result.meaningSummaryBn}</p>
                )}
              </div>

              {/* Multi-Register Cards */}
              <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                {result.naturalAlternatives.map((alt, i) => (
                  <div
                    key={`${alt.register}-${i}`}
                    className={`rounded-xl border p-3.5 space-y-1.5 ${
                      alt.register === targetRegister
                        ? 'border-cyan-400/50 bg-cyan-950/20'
                        : 'border-slate-800 bg-[#060C24]'
                    }`}
                  >
                    <p className="font-mono text-[11px] uppercase tracking-wider text-[#00D9FF]">
                      {alt.register}
                    </p>
                    <p className="text-sm font-semibold leading-snug text-white">{alt.english}</p>
                    <p className="text-[11px] leading-relaxed text-slate-400">
                      {alt.contextNoteEn}
                    </p>
                  </div>
                ))}
              </div>

              {/* Learner Attempt Feedback */}
              {result.attemptFeedback && (
                <div className="rounded-xl border border-emerald-500/30 bg-emerald-950/15 p-4 space-y-2 text-xs">
                  <div className="flex items-center gap-2 font-semibold text-emerald-300">
                    <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Your Attempt Feedback ({result.attemptFeedback.clarityAssessment.replace(/_/g, ' ')})</span>
                  </div>
                  <p className="text-slate-200">{result.attemptFeedback.feedbackEn}</p>
                  {showBanglaExplanations && (
                    <p className="text-emerald-200/90">{result.attemptFeedback.feedbackBn}</p>
                  )}
                  <p className="rounded-lg border border-emerald-500/20 bg-[#060C24] px-3 py-2 text-white">
                    <strong>Refined Option:</strong> {result.attemptFeedback.refinedVersionEn}
                  </p>
                </div>
              )}

              {/* Bangla-L1 Interference Warnings */}
              {result.interferenceWarnings.length > 0 && (
                <div className="rounded-xl border border-amber-500/35 bg-amber-950/20 p-4 space-y-2.5 text-xs">
                  <div className="flex items-center gap-2 font-semibold text-amber-300">
                    <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Bangla-to-English Interference Patterns Detected</span>
                  </div>
                  {result.interferenceWarnings.map((w, idx) => (
                    <div
                      key={`${w.patternId}-${idx}`}
                      className="rounded-lg border border-amber-500/20 bg-[#060C24] p-3 space-y-1"
                    >
                      <p className="text-white">
                        <span className="line-through text-rose-300">{w.detectedPhrase}</span>{' '}
                        <span className="text-slate-400">→</span>{' '}
                        <strong className="text-emerald-300">{w.suggestedPhrase}</strong>
                      </p>
                      <p className="text-slate-300">{w.explanationEn}</p>
                      {showBanglaExplanations && (
                        <p className="text-amber-200/90">{w.explanationBn}</p>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {/* SOV vs SVO Structure Comparison */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs">
                <div className="rounded-xl border border-slate-800 bg-[#060C24] p-3.5">
                  <p className="font-semibold text-slate-200">Bangla Structure (SOV)</p>
                  <p className="mt-1 text-slate-400">{result.structureComparison.banglaOrderNoteEn}</p>
                </div>
                <div className="rounded-xl border border-slate-800 bg-[#060C24] p-3.5">
                  <p className="font-semibold text-slate-200">English Structure (SVO)</p>
                  <p className="mt-1 text-slate-400">{result.structureComparison.englishOrderNoteEn}</p>
                </div>
              </div>

              <div className="flex items-start gap-2 text-[11px] text-slate-400">
                <Globe2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#00D9FF]" aria-hidden="true" />
                <span>{result.regionalVariationNoteEn}</span>
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Common Bangla-to-English Interference Reference Grid */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-white">
            {lang === 'bn'
              ? 'সাধারণ বাংলা-প্রভাবিত ইংরেজি ভুল ও প্রাকৃতিক বিকল্প'
              : 'Common Bangla-to-English Interference Patterns & Natural Upgrades'}
          </h3>
          <div className="flex flex-wrap gap-1.5">
            {['all', 'Pre-A1', 'A1', 'A2', 'B1', 'B2'].map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => setPatternFilter(lvl)}
                className={`rounded-lg border px-2.5 py-1 font-mono text-[11px] cursor-pointer ${
                  patternFilter === lvl
                    ? 'border-cyan-400/60 bg-cyan-500/15 text-cyan-200'
                    : 'border-slate-800 bg-[#060C24] text-slate-400 hover:text-white'
                }`}
              >
                {lvl === 'all' ? 'All Levels' : lvl}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {filteredPatterns.map((p) => (
            <article
              key={p.id}
              className="rounded-2xl border border-slate-800/90 bg-[#0A1334]/85 p-4 space-y-2.5 text-xs"
            >
              <div className="flex items-center justify-between font-mono text-[11px] text-slate-400">
                <span>{p.category.replace(/_/g, ' ')}</span>
                <span className="text-[#00D9FF]">{p.cefr}</span>
              </div>
              <p className="text-sm font-semibold text-white">{p.banglaExample}</p>
              <p className="text-rose-300/90">
                <strong>Literal trap:</strong> <span className="line-through">{p.literalTrapEn}</span>
              </p>
              <div className="rounded-xl border border-slate-800 bg-[#060C24] p-3 space-y-1">
                <p className="text-emerald-300">
                  <strong>Everyday:</strong> {p.naturalEverydayEn}
                </p>
                <p className="text-cyan-200">
                  <strong>Workplace:</strong> {p.naturalWorkplaceEn}
                </p>
                <p className="text-violet-200">
                  <strong>Formal:</strong> {p.naturalFormalEn}
                </p>
              </div>
              <p className="text-slate-300">{p.structureNoteEn}</p>
              {showBanglaExplanations && (
                <p className="text-slate-400">{p.structureNoteBn}</p>
              )}
              <p className="text-[11px] text-slate-500">{p.regionalNoteEn}</p>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
