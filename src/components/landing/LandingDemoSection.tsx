import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  Loader2,
  Mic,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';
import { useAuth } from '../../context/AuthContext';
import {
  SUPPLIED_LANDING_COPY,
  resolveLandingRoutes,
} from '../../domain/suppliedLandingCopy';
import { LANDING_3D_CONTENT } from '../../domain/landing3dContent';
import {
  getRotatingInspectorExamples,
  inspectSentenceDeterministically,
  ROTATING_INSPECTOR_EXAMPLES,
  type InspectedSentenceResult,
  type RotatingInspectorExample,
} from '../../domain/sentenceInspectorEngine';
import {
  buildEnrichedDemoGuidance,
  validateLandingDemoSentence,
} from '../../domain/landingDemoEnricher';
import { inspectPublicSentence } from '../../services/prd90Api';
import { RevealSection } from './RevealSection';
import { InteractiveProgressRing, MagneticWrap } from './MotionPrimitives';

const INITIAL_SENTENCE = 'I am eating ricee';

const DEMO_WAVE = [
  'h-[10px] [animation-delay:0s]',
  'h-[20px] [animation-delay:0.1s]',
  'h-[28px] [animation-delay:0.2s]',
  'h-[14px] [animation-delay:0.3s]',
  'h-[24px] [animation-delay:0.4s]',
  'h-[18px] [animation-delay:0.5s]',
  'h-[12px] [animation-delay:0.6s]',
];

interface LandingDemoSectionProps {
  liveExamples?: readonly RotatingInspectorExample[];
}

export function LandingDemoSection({ liveExamples }: LandingDemoSectionProps) {
  const { lang } = useLanguage();
  const { user, profile } = useAuth();
  const demo = SUPPLIED_LANDING_COPY[lang].demo;
  const dash = LANDING_3D_CONTENT[lang].demoDashboard;
  const routes = resolveLandingRoutes(user, profile);

  const [sentence, setSentence] = useState(INITIAL_SENTENCE);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [sourceMode, setSourceMode] = useState<'ai' | 'hybrid' | 'rule'>('rule');
  const [exampleBatch, setExampleBatch] = useState(0);
  const [analysis, setAnalysis] = useState<InspectedSentenceResult>(() =>
    inspectSentenceDeterministically(INITIAL_SENTENCE)
  );

  const examplePool =
    liveExamples && liveExamples.length >= 4 ? liveExamples : ROTATING_INSPECTOR_EXAMPLES;

  const visibleExamples = useMemo(() => {
    if (examplePool === ROTATING_INSPECTOR_EXAMPLES) {
      return getRotatingInspectorExamples(exampleBatch, 4);
    }
    const total = examplePool.length;
    const start = ((exampleBatch % total) * 4) % total;
    const out: RotatingInspectorExample[] = [];
    for (let i = 0; i < 4; i += 1) {
      out.push(examplePool[(start + i) % total]);
    }
    return out;
  }, [exampleBatch, examplePool]);

  const enriched = useMemo(() => buildEnrichedDemoGuidance(analysis), [analysis]);

  const naturalAlternatives = useMemo(() => {
    if (analysis.naturalAlternatives && analysis.naturalAlternatives.length > 0) {
      return analysis.naturalAlternatives;
    }
    return enriched.naturalAlternatives;
  }, [analysis.naturalAlternatives, enriched.naturalAlternatives]);

  const practiceTargetRoute = useMemo(() => {
    if (routes.isSignedIn) {
      return analysis.issues.some((issue) => issue.type === 'spelling')
        ? '/app/games'
        : '/app/improve';
    }
    return analysis.practiceHref || '/register?next=/app/games';
  }, [analysis.issues, analysis.practiceHref, routes.isSignedIn]);

  const runAnalysis = async (rawText: string) => {
    const check = validateLandingDemoSentence(rawText);
    if (!check.valid) {
      setValidationError(lang === 'bn' ? check.errorBn ?? null : check.errorEn ?? null);
      return;
    }

    setValidationError(null);
    const cleaned = rawText.trim();
    const deterministic = inspectSentenceDeterministically(cleaned);

    // Show deterministic spelling/grammar feedback immediately so UI never flashes stale results
    setAnalysis(deterministic);
    setSourceMode('rule');
    setIsAnalyzing(true);

    try {
      const result = await inspectPublicSentence(cleaned);
      if (result.analysis?.correctedSentence) {
        setAnalysis(result.analysis);
        setSourceMode(
          result.analysis.analysisSource === 'gemini'
            ? 'ai'
            : result.analysis.analysisSource === 'hybrid'
              ? 'hybrid'
              : 'rule'
        );
      }
    } catch {
      // Keep deterministic analysis seamlessly when offline or rate-limited
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void runAnalysis(sentence);
  };

  const sourceLabel =
    sourceMode === 'ai'
      ? demo.sourceAi
      : sourceMode === 'hybrid'
        ? lang === 'bn'
          ? 'Gemini AI + রুল ইঞ্জিন'
          : 'Gemini AI + Rule Engine'
        : demo.sourceRule;

  return (
    <section
      id="live-demo"
      className="border-t border-[#b0c8ff]/[0.08] py-20 sm:py-28"
    >
      <div className="mx-auto max-w-[1200px] px-4 sm:px-6">
        <RevealSection>
          <div className="max-w-2xl">
            <p className="text-[13px] font-semibold text-[#38bdf8]">{demo.kicker}</p>
            <h2 className="font-display mt-3 text-[30px] font-extrabold leading-[1.14] tracking-[-0.03em] text-[#f3f6ff] sm:text-[42px] text-balance">
              {demo.title}
            </h2>
            <p className="mt-4 text-[16px] leading-relaxed text-[#a8b6d1]">
              {demo.lead}
            </p>
          </div>

          {/* Realistic 3D Dashboard Preview Shell */}
          <div className="lv-glow-surface mt-10 overflow-hidden rounded-[24px] border border-[#38bdf8]/25 bg-gradient-to-b from-[#0f1930] to-[#0a1122]">
            {/* Realistic Dashboard Header Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#b0c8ff]/[0.12] bg-[#080f20]/90 px-5 py-3.5 text-[12.5px] sm:px-8">
              <div className="flex items-center gap-2.5">
                <span className="font-display font-bold text-[#f3f6ff]">
                  {dash.workspaceTitle}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px]">
                <span className="font-semibold text-[#38bdf8]">
                  {lang === 'bn'
                    ? 'লাইভ বানান + গ্রামার বিশ্লেষক'
                    : 'Live Spelling + Grammar Engine'}
                </span>
                <span aria-hidden="true" className="hidden text-[#4c5f85] sm:inline">
                  ·
                </span>
                <span className="text-[#9cb0d1]">{sourceLabel}</span>
              </div>
            </div>

            <div className="p-5 sm:p-8">
              {/* Interactive Sentence Analyzer Input */}
              <form onSubmit={handleSubmit} noValidate>
                <label
                  htmlFor="demo-sentence-input"
                  className="block text-[14px] font-semibold text-[#e1eafb]"
                >
                  {demo.inputLabel}
                </label>

                <div className="mt-2.5 flex flex-col gap-3 sm:flex-row">
                  <input
                    id="demo-sentence-input"
                    data-testid="landing-inspector-input"
                    type="text"
                    value={sentence}
                    onChange={(e) => {
                      setSentence(e.target.value);
                      if (validationError) setValidationError(null);
                    }}
                    placeholder={demo.inputPlaceholder}
                    aria-invalid={Boolean(validationError)}
                    aria-describedby={validationError ? 'demo-input-error' : undefined}
                    className="min-h-[48px] flex-1 rounded-[12px] border border-[#b0c8ff]/[0.18] bg-[#060b18] px-4 py-3 text-[15px] text-[#f3f6ff] placeholder:text-[#7083a6] focus:border-[#38bdf8] focus:outline-none"
                  />
                  <MagneticWrap className="shrink-0">
                    <button
                      type="submit"
                      data-testid="landing-inspector-submit"
                      disabled={isAnalyzing}
                      className="lv-glow-cta inline-flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-[12px] px-6 py-3 text-[14px] font-bold text-[#060b18] active:scale-[0.99] disabled:opacity-60 sm:w-auto whitespace-nowrap"
                    >
                      {isAnalyzing && (
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      )}
                      <span>{isAnalyzing ? demo.analyzingBtn : demo.analyzeBtn}</span>
                    </button>
                  </MagneticWrap>
                </div>

                {validationError && (
                  <p
                    id="demo-input-error"
                    role="alert"
                    className="mt-2.5 flex items-center gap-2 text-[13px] font-medium text-[#fca5a5]"
                  >
                    <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{validationError}</span>
                  </p>
                )}

                {/* Dynamic Rotating Example Chips */}
                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <span className="mr-1 text-[13px] text-[#92a4c6]">
                    {demo.presetsLabel}
                  </span>
                  {visibleExamples.map((example) => {
                    const isCurrent =
                      sentence.trim().toLowerCase() === example.sentence.toLowerCase();
                    return (
                      <button
                        key={example.id}
                        type="button"
                        data-testid={`landing-example-chip-${example.id}`}
                        onClick={() => {
                          setSentence(example.sentence);
                          void runAnalysis(example.sentence);
                        }}
                        className={`min-h-[36px] cursor-pointer rounded-lg border px-3 py-1.5 text-left text-[13px] transition-colors ${
                          isCurrent
                            ? 'border-[#38bdf8]/75 bg-[#122447] font-semibold text-white shadow-[0_0_16px_rgba(56,189,248,0.18)]'
                            : 'border-[#b0c8ff]/[0.14] bg-[#080f20] text-[#b9c8e3] hover:border-[#6ca4ff]/50 hover:text-white'
                        }`}
                      >
                        <span>{example.sentence}</span>
                        <span className="ml-2 text-[11px] font-medium text-[#7dd3fc]">
                          · {lang === 'bn' ? example.tagBn : example.tagEn}
                        </span>
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    data-testid="landing-rotate-examples-btn"
                    onClick={() => setExampleBatch((prev) => prev + 1)}
                    className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-lg border border-cyan-400/25 bg-[#0c1a36] px-3 py-1.5 text-[12.5px] font-semibold text-[#7dd3fc] transition-colors hover:border-cyan-300/60 hover:text-white"
                  >
                    <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{lang === 'bn' ? 'আরও উদাহরণ' : 'Next Examples'}</span>
                  </button>
                </div>
              </form>

              {/* Multi-Panel Dashboard Output Grid */}
              <div
                aria-live="polite"
                className="mt-8 grid grid-cols-1 gap-6 border-t border-[#b0c8ff]/[0.12] pt-7 lg:grid-cols-12"
              >
                {/* Left 7 Columns: Mistake Detection, Word-Level Diff, Corrected Sentence & Bilingual Feedback */}
                <div className="space-y-5 lg:col-span-7">
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    {/* Original Input Card */}
                    <div
                      className={`rounded-[16px] border p-4 ${
                        analysis.hasDetectedMistake
                          ? 'border-rose-400/35 bg-[#180f20]'
                          : 'border-[#b0c8ff]/[0.12] bg-[#080f20]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-[12px] font-semibold text-[#94a6c7]">
                          {demo.originalHeading}
                        </p>
                        {analysis.hasDetectedMistake ? (
                          <span className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-rose-300">
                            <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>
                              {lang === 'bn' ? 'ভুল পাওয়া গেছে' : 'Issues Detected'}
                            </span>
                          </span>
                        ) : (
                          <span className="text-[11.5px] font-semibold text-emerald-300">
                            {lang === 'bn' ? 'সঠিক গঠন' : 'Clean & Natural'}
                          </span>
                        )}
                      </div>
                      <p className="mt-2 text-[17px] font-semibold leading-snug text-[#e2eaf9] break-words">
                        “{analysis.originalSentence}”
                      </p>
                      {analysis.hasDetectedMistake && (
                        <p className="mt-2 text-[12.5px] text-[#9bb0d4]">
                          {lang === 'bn'
                            ? analysis.errorCategoryBn
                            : analysis.errorCategory}
                          {analysis.errorSpan && (
                            <>
                              <span aria-hidden="true" className="mx-1.5">
                                ·
                              </span>
                              <span className="text-[#fca5a5]">{analysis.errorSpan}</span>
                            </>
                          )}
                        </p>
                      )}
                    </div>

                    {/* Corrected Output Card */}
                    <div className="rounded-[16px] border border-[#34d399]/35 bg-[#081d22] p-4">
                      <p className="flex items-center gap-1.5 text-[12px] font-semibold text-[#34d399]">
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>
                          {analysis.hasDetectedMistake
                            ? demo.correctedHeading
                            : lang === 'bn'
                              ? 'সঠিক ও স্বাভাবিক বাক্য'
                              : 'Clean & Natural Sentence'}
                        </span>
                      </p>
                      <p
                        data-testid="landing-inspector-corrected"
                        className="mt-2 text-[17px] font-bold leading-snug text-[#c6fae4] break-words"
                      >
                        “{analysis.correctedSentence}”
                      </p>
                      <p className="mt-2 text-[12.5px] text-[#8be3c1]">
                        {lang === 'bn' ? analysis.patternNameBn : analysis.patternNameEn}
                      </p>
                    </div>
                  </div>

                  {/* Exact Word-Level Diff Strip (shown whenever any change is made) */}
                  {analysis.hasDetectedMistake && analysis.wordDiff.length > 0 && (
                    <div
                      data-testid="landing-inspector-diff"
                      className="rounded-[16px] border border-[#38bdf8]/25 bg-[#071126] p-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
                        <span className="font-semibold text-[#7dd3fc]">
                          {lang === 'bn'
                            ? 'শব্দ-ভিত্তিক সংশোধন (Word-by-Word Diff)'
                            : 'Exact Word-Level Diff'}
                        </span>
                        <span className="text-[#8ba2c7]">
                          <span className="text-rose-300 line-through">
                            {lang === 'bn' ? 'ভুল' : 'mistake'}
                          </span>
                          <span aria-hidden="true" className="mx-1.5">
                            →
                          </span>
                          <span className="font-semibold text-emerald-300">
                            {lang === 'bn' ? 'সঠিক' : 'fix'}
                          </span>
                        </span>
                      </div>
                      <p className="mt-2.5 flex flex-wrap items-center gap-x-1.5 gap-y-1.5 text-[15.5px] leading-relaxed">
                        {analysis.wordDiff.map((token, idx) => {
                          if (token.type === 'remove') {
                            return (
                              <span
                                key={`rm-${idx}-${token.text}`}
                                data-diff-type="remove"
                                className="rounded bg-rose-500/20 px-1.5 py-0.5 text-rose-200 line-through decoration-rose-400 decoration-2"
                              >
                                {token.text}
                              </span>
                            );
                          }
                          if (token.type === 'add') {
                            return (
                              <span
                                key={`add-${idx}-${token.text}`}
                                data-diff-type="add"
                                className="rounded bg-emerald-500/20 px-1.5 py-0.5 font-bold text-emerald-200"
                              >
                                {token.text}
                              </span>
                            );
                          }
                          return (
                            <span
                              key={`eq-${idx}-${token.text}`}
                              className="text-[#dce7fb]"
                            >
                              {token.text}
                            </span>
                          );
                        })}
                      </p>
                    </div>
                  )}

                  {/* Bilingual AI Feedback Panel */}
                  <div
                    data-testid="landing-inspector-explanation"
                    className="rounded-[16px] border border-[#b0c8ff]/[0.12] bg-[#080f20] p-5"
                  >
                    <h3 className="flex items-center gap-1.5 text-[13px] font-semibold text-[#38bdf8]">
                      <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{demo.explanationHeading}</span>
                    </h3>
                    <p className="mt-2 text-[15px] leading-relaxed text-[#eef3ff]">
                      {lang === 'bn' ? analysis.explanationBn : analysis.explanationEn}
                    </p>
                    <p className="font-bn mt-2 text-[14px] leading-relaxed text-[#a8b8d6]">
                      {lang === 'bn' ? analysis.explanationEn : analysis.explanationBn}
                    </p>

                    {/* Issue-by-issue breakdown if multiple mistakes found */}
                    {analysis.issues.length > 1 && (
                      <ul className="mt-3.5 space-y-2 border-t border-[#b0c8ff]/[0.1] pt-3.5 text-[13px]">
                        {analysis.issues.map((issue, idx) => (
                          <li
                            key={`${issue.originalSpan}-${idx}`}
                            className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-[#cddbf5]"
                          >
                            <span className="font-mono text-rose-300 line-through">
                              {issue.originalSpan}
                            </span>
                            <span aria-hidden="true" className="text-[#64748b]">
                              →
                            </span>
                            <span className="font-mono font-semibold text-emerald-300">
                              {issue.correctedSpan}
                            </span>
                            <span className="text-[#9cb1d6]">
                              · {lang === 'bn' ? issue.ruleBn : issue.ruleEn}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}

                    <div className="mt-4 border-t border-[#b0c8ff]/[0.1] pt-4">
                      <h4 className="text-[12.5px] font-semibold text-[#c084fc]">
                        {demo.alternativesHeading}
                      </h4>
                      <ul className="mt-2 space-y-1.5 text-[13.5px] text-[#dce6fa]">
                        {naturalAlternatives.map((alt) => (
                          <li key={alt} className="flex items-start gap-2">
                            <span aria-hidden="true" className="text-[#34d399]">
                              —
                            </span>
                            <span>{alt}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    {/* 1-Click Practice Similar Sentences CTA */}
                    <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#b0c8ff]/[0.1] pt-4">
                      <span className="text-[12.5px] text-[#92a8cf]">
                        {lang === 'bn'
                          ? 'একই ধরনের বাক্য নিয়ে খেলার ছলে অনুশীলন করুন'
                          : 'Turn this pattern into a quick interactive game round'}
                      </span>
                      <Link
                        to={practiceTargetRoute}
                        data-testid="landing-practice-similar-btn"
                        className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-cyan-400/45 bg-cyan-500/15 px-4 py-2 text-[13px] font-bold text-[#e0f2fe] transition-colors hover:border-cyan-300 hover:bg-cyan-500/25"
                      >
                        <span>
                          {lang === 'bn'
                            ? 'অনুরূপ বাক্য অনুশীলন করুন'
                            : 'Practice Similar Sentences'}
                        </span>
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </Link>
                    </div>
                  </div>
                </div>

                {/* Right 5 Columns: Speaking Studio Sync, Sample Progress Rings & Personalized Recommendation */}
                <div className="flex flex-col justify-between gap-4 lg:col-span-5">
                  {/* Speaking Studio Mini Sync Card */}
                  <div className="rounded-[16px] border border-[#b0c8ff]/[0.12] bg-[#080f20] p-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5 text-[12px] font-semibold text-[#7dd3fc]">
                        <Mic className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{dash.speakingPanelLabel}</span>
                      </span>
                      <div className="flex h-[24px] items-center gap-1" aria-hidden="true">
                        {DEMO_WAVE.map((cls, i) => (
                          <span
                            key={i}
                            className={`lv-wave-bar w-[2.5px] rounded-full bg-gradient-to-b from-[#38bdf8] to-[#d946ef] ${cls}`}
                          />
                        ))}
                      </div>
                    </div>
                    <p className="mt-2.5 text-[12.5px] leading-relaxed text-[#b5c4e0]">
                      <span className="font-semibold text-[#e6eeff]">
                        {lang === 'bn'
                          ? enriched.contextLabelBn
                          : enriched.contextLabelEn}
                        :
                      </span>{' '}
                      {lang === 'bn'
                        ? enriched.contextUsageBn
                        : enriched.contextUsageEn}
                    </p>
                  </div>

                  {/* Interactive Sample Progress Rings Card */}
                  <div className="rounded-[16px] border border-[#b0c8ff]/[0.12] bg-[#080f20] p-4">
                    <p className="text-[12px] font-semibold text-[#c4b5fd]">
                      {dash.progressPanelLabel}
                    </p>
                    <div className="mt-3.5 flex items-center justify-around">
                      {dash.rings.map((ring) => (
                        <InteractiveProgressRing
                          key={ring.id}
                          value={ring.sampleValue}
                          label={ring.label}
                          color={ring.color}
                          size={58}
                        />
                      ))}
                    </div>
                    <p className="mt-3 text-[11px] leading-relaxed text-[#8295b8]">
                      {dash.sampleMetricDisclaimer}
                    </p>
                  </div>

                  {/* Personalized Recommendation Card */}
                  <div className="rounded-[16px] border border-[#8b6dff]/30 bg-gradient-to-br from-[#121d3b] to-[#0a1226] p-4">
                    <p className="text-[12px] font-semibold text-[#38bdf8]">
                      {dash.recommendationLabel}
                    </p>
                    <p className="mt-1.5 text-[13px] leading-relaxed text-[#dce5f7]">
                      {analysis.hasDetectedMistake
                        ? lang === 'bn'
                          ? `“${analysis.errorSpan}” প্যাটার্নটি মিস্টেক মেমোরিতে যুক্ত করে স্পিকিং স্টুডিওতে ৩ বার স্বাভাবিক বাক্যে বলার অনুশীলন করুন।`
                          : `Log “${analysis.errorSpan}” to Mistake Memory and rehearse “${analysis.correctedSentence}” across 3 calm Speaking Studio turns.`
                        : lang === 'bn'
                          ? 'এই বাক্যটি পরিষ্কার! এবার ট্রান্সফার ল্যাবে ফলো-আপ প্রশ্নসহ বাস্তব পরিস্থিতিতে অনুশীলন করুন।'
                          : 'Clean structure detected—advance to a Transfer Lab workplace scenario with follow-up questions.'}
                    </p>
                    <div className="mt-3">
                      <Link
                        to={routes.speakingRoute}
                        className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#38bdf8] transition-colors hover:text-white"
                      >
                        <span>
                          {routes.isSignedIn ? demo.tryCtaSignedIn : demo.tryCta}
                        </span>
                        <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                      </Link>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </RevealSection>
      </div>
    </section>
  );
}
