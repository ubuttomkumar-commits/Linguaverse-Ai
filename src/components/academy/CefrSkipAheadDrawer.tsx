import React, { useMemo, useState } from 'react';
import { CheckCircle2, Compass, Sparkles, X, XCircle } from 'lucide-react';
import type { UILanguage } from '../../types/domain';
import {
  CEFR_SKIP_AHEAD_QUESTIONS,
  evaluateCefrSkipAhead,
  type CefrSkipAheadResult,
  type InfiniteCefrLevel,
} from '../../domain/infiniteContentEngine';
import { ConfettiBurst } from '../gamification/ConfettiBurst';
import { playCelebrationFanfare, playCorrectChime, playTapPop } from '../../utils/soundFx';

interface CefrSkipAheadDrawerProps {
  open: boolean;
  lang: UILanguage;
  currentLevel?: string;
  onClose: () => void;
  onApplyLevel: (level: InfiniteCefrLevel) => Promise<void> | void;
}

export function CefrSkipAheadDrawer({
  open,
  lang,
  currentLevel,
  onClose,
  onApplyLevel,
}: CefrSkipAheadDrawerProps) {
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [result, setResult] = useState<CefrSkipAheadResult | null>(null);
  const [saving, setSaving] = useState(false);

  const answeredCount = useMemo(
    () => Object.values(answers).filter((v) => v.trim().length > 0).length,
    [answers]
  );

  if (!open) return null;

  const handleGrade = async () => {
    const evaluated = evaluateCefrSkipAhead(answers);
    setResult(evaluated);
    if (evaluated.score >= 3) {
      playCelebrationFanfare();
    } else {
      playCorrectChime(1);
    }
    setSaving(true);
    try {
      await onApplyLevel(evaluated.unlockedCefr);
    } catch {
      // Keep result visible even if profile sync hits a transient error
    } finally {
      setSaving(false);
    }
  };

  const handleReset = () => {
    playTapPop();
    setAnswers({});
    setResult(null);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cefr-skip-ahead-title"
      data-testid="cefr-skip-ahead-modal"
    >
      <div
        className="fixed inset-0 bg-[#020512]/80 backdrop-blur-sm"
        onClick={onClose}
      />
      <div className="lv-portal-panel relative z-10 max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-2xl p-5 sm:p-6 space-y-5">
        <ConfettiBurst
          active={Boolean(result && result.skippedModulesCount > 0)}
          xpLabel={null}
        />

        <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-cyan-300">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {lang === 'bn' ? '২-মিনিট CEFR স্কিপ-অ্যাহেড চেক' : '2-Minute CEFR Diagnostic Skip-Ahead'}
              </span>
            </div>
            <h2
              id="cefr-skip-ahead-title"
              className="mt-1 font-portal text-lg font-bold text-white sm:text-xl"
            >
              {lang === 'bn'
                ? 'সহজ ধাপ স্কিপ করে সরাসরি আপনার সঠিক CEFR স্তর আনলক করুন'
                : 'Skip boring basics & unlock your exact CEFR track (Pre-A1 to C1)'}
            </h2>
            {currentLevel && (
              <p className="mt-1 text-xs text-slate-400">
                {lang === 'bn' ? 'বর্তমান প্রোফাইল স্তর:' : 'Current profile placement:'}{' '}
                <span className="font-mono font-semibold text-white">{currentLevel}</span>
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close CEFR skip-ahead dialog"
            className="rounded-lg border border-slate-700 p-1.5 text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {result ? (
          <div className="space-y-4" data-testid="cefr-skip-ahead-result">
            <div className="rounded-2xl border border-emerald-400/40 bg-emerald-950/30 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-2xl font-bold text-emerald-300">
                  CEFR {result.unlockedCefr}
                </span>
                <span className="font-mono text-xs text-slate-300 tabular-nums">
                  {result.score} / {result.total}
                </span>
              </div>
              <p className="mt-1 text-sm font-bold text-white">
                {lang === 'bn' ? result.headlineBn : result.headlineEn}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-slate-200">
                {lang === 'bn' ? result.nextStepBn : result.nextStepEn}
              </p>
              {saving && (
                <p className="mt-2 text-[11px] text-cyan-300">
                  {lang === 'bn' ? 'প্রোফাইলে সংরক্ষণ হচ্ছে...' : 'Syncing CEFR placement to your profile...'}
                </p>
              )}
            </div>

            <div className="space-y-2.5">
              {CEFR_SKIP_AHEAD_QUESTIONS.map((q, idx) => {
                const picked = answers[q.id] ?? '';
                const correct = picked === q.correctAnswer;
                return (
                  <div
                    key={q.id}
                    className={`rounded-xl border p-3 text-xs ${
                      correct
                        ? 'border-emerald-500/30 bg-emerald-950/20'
                        : 'border-rose-500/30 bg-rose-950/20'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 font-semibold text-white">
                      {correct ? (
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                      ) : (
                        <XCircle className="h-3.5 w-3.5 text-rose-400 shrink-0" />
                      )}
                      <span>
                        #{idx + 1} ({q.targetCefr}) — {lang === 'bn' ? q.promptBn : q.promptEn}
                      </span>
                    </div>
                    <p className="mt-1 text-slate-300">
                      {lang === 'bn' ? q.explanationBn : q.explanationEn}
                    </p>
                  </div>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={handleReset}
                className="rounded-xl border border-slate-700 px-4 py-2 text-xs font-semibold text-slate-300 hover:text-white cursor-pointer"
              >
                {lang === 'bn' ? 'আবার চেষ্টা করুন' : 'Retake Check'}
              </button>
              <button
                type="button"
                onClick={onClose}
                className="lv-glow-cta inline-flex items-center gap-1.5 rounded-xl px-5 py-2 text-xs font-semibold text-white cursor-pointer"
              >
                <Compass className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{lang === 'bn' ? 'একাডেমিতে ফিরুন' : 'Continue to Unlocked Track'}</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {CEFR_SKIP_AHEAD_QUESTIONS.map((q, idx) => (
              <fieldset
                key={q.id}
                className="rounded-xl border border-slate-800 bg-[#070E24] p-4 space-y-2.5"
              >
                <legend className="px-1 font-mono text-[11px] font-semibold uppercase tracking-wider text-cyan-300">
                  Q{idx + 1} · CEFR {q.targetCefr}
                </legend>
                <p className="text-sm font-medium text-white">
                  {lang === 'bn' ? q.promptBn : q.promptEn}
                </p>
                <div className="space-y-2">
                  {q.options.map((opt) => {
                    const selected = answers[q.id] === opt;
                    return (
                      <button
                        key={opt}
                        type="button"
                        data-testid={`cefr-opt-${q.id}`}
                        onClick={() => {
                          playTapPop();
                          setAnswers((prev) => ({ ...prev, [q.id]: opt }));
                        }}
                        className={`w-full rounded-xl border px-3.5 py-2 text-left text-xs transition-colors cursor-pointer ${
                          selected
                            ? 'border-cyan-400 bg-cyan-500/15 font-semibold text-white'
                            : 'border-slate-800 bg-[#0A132F] text-slate-300 hover:border-slate-600 hover:text-white'
                        }`}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>
              </fieldset>
            ))}

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4">
              <span className="font-mono text-xs text-slate-400 tabular-nums">
                {answeredCount} / {CEFR_SKIP_AHEAD_QUESTIONS.length}{' '}
                {lang === 'bn' ? 'উত্তর নির্বাচিত' : 'answered'}
              </span>
              <button
                type="button"
                data-testid="cefr-skip-ahead-submit"
                disabled={answeredCount < CEFR_SKIP_AHEAD_QUESTIONS.length}
                onClick={() => void handleGrade()}
                className="lv-glow-cta rounded-xl px-5 py-2.5 text-xs font-semibold text-white disabled:opacity-45 cursor-pointer"
              >
                {lang === 'bn' ? 'আমার CEFR স্তর আনলক করুন' : 'Evaluate & Unlock CEFR Track'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
