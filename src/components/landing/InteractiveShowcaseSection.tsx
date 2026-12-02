import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Compass,
  GraduationCap,
  Layers,
  Play,
  Sparkles,
  Timer,
  Volume2,
} from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';
import { useAuth } from '../../context/AuthContext';
import { useLandingLiteMode } from '../../hooks/useLandingLiteMode';
import { LEARNING_WORLD_REALMS } from '../../domain/learningWorldEngine';
import {
  MULTI_LANGUAGE_ZERO_TRACKS,
  type ZeroStartTargetLangCode,
} from '../../domain/multiLanguageZeroStartEngine';
import { buildFreshTodayFeed } from '../../domain/freshContentEngine';
import {
  computeIllustrativeDnaForStage,
  getNextMemoryNodeStage,
  MEMORY_NODE_PATHWAYS,
  MEMORY_NODE_STAGE_ORDER,
  PRESSURE_LADDER_PREVIEW,
  SEVEN_PLATFORM_SYNTHESIS,
  type MemoryNodeStage,
} from '../../domain/flagshipLandingShowcase';
import { playCorrectChime, playTapPop } from '../../utils/soundFx';

function speakCardText(text: string, locale: string) {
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
    utt.rate = 0.92;
    window.speechSynthesis.speak(utt);
  } catch {
    // Graceful no-op
  }
}

const NODE_COORDS: Record<MemoryNodeStage, { x: number; y: number; color: string; titleEn: string; titleBn: string }> = {
  detected: { x: 88, y: 120, color: '#F59E0B', titleEn: 'Mistake Detected', titleBn: 'ভুল শনাক্ত' },
  explained: { x: 248, y: 66, color: '#38BDF8', titleEn: 'Bangla Root Cause', titleBn: 'বাংলায় ব্যাখ্যা' },
  transfer: { x: 408, y: 138, color: '#818CF8', titleEn: 'Transfer Lab Drill', titleBn: 'ট্রান্সফার ড্রিল' },
  mastered: { x: 564, y: 80, color: '#10B981', titleEn: 'Verified Mastery', titleBn: 'মাস্টারি অর্জিত' },
};

const IELTS_MODULES = [
  {
    id: 'speaking',
    titleEn: 'Speaking Parts 1–3 Mock',
    titleBn: 'স্পিকিং পার্ট ১–৩ মক',
    detailEn: 'Timed cue cards, follow-up pressure questions, and 4-criterion fluency & coherence breakdown.',
    detailBn: 'টাইমড কিউ কার্ড, ফলো-আপ প্রশ্ন এবং ৪-রুব্রিক ফ্লুয়েন্সি ও স্পষ্টতা বিশ্লেষণ।',
    bandMetric: 'Fluency · Lexical · Grammar · Clarity',
  },
  {
    id: 'writing',
    titleEn: 'Writing Tasks 1 & 2 Evaluator',
    titleBn: 'রাইটিং টাস্ক ১ ও ২ মূল্যায়ন',
    detailEn: 'Structured task response, cohesion checks, and side-by-side higher-band sentence rewrites.',
    detailBn: 'টাস্ক রেসপন্স, কোহেশন যাচাই এবং উচ্চ-ব্যান্ড বাক্য রূপান্তর উদাহরণ।',
    bandMetric: 'Task · Coherence · Vocabulary · Accuracy',
  },
  {
    id: 'reading_listening',
    titleEn: 'Reading & Listening Drills',
    titleBn: 'রিডিং ও লিসেনিং ড্রিল',
    detailEn: 'Timed passage inference, True/False/Not Given logic, and audio detail extraction.',
    detailBn: 'সময়সীমাবদ্ধ প্যাসেজ বিশ্লেষণ, True/False/Not Given এবং অডিও বোঝার চর্চা।',
    bandMetric: 'Inference · Detail · Timing',
  },
] as const;

export function InteractiveShowcaseSection() {
  const { lang } = useLanguage();
  const { user } = useAuth();
  const { liteMode } = useLandingLiteMode();

  // Module 1: Animated Memory Nodes & Communication DNA
  const [pathwayIndex, setPathwayIndex] = useState(0);
  const [nodeStage, setNodeStage] = useState<MemoryNodeStage>('detected');

  // Module 2: 8-Island 3D Learning Universe Preview
  const [selectedRealmId, setSelectedRealmId] = useState<string>(LEARNING_WORLD_REALMS[0].id);

  // Module 3: 7-Platform Synthesized Power Matrix
  const [selectedBenchmarkId, setSelectedBenchmarkId] = useState<string>(SEVEN_PLATFORM_SYNTHESIS[0].id);

  // Module 4: Zero-to-Fluency + Fresh Today Live Preview
  const [zeroLang, setZeroLang] = useState<ZeroStartTargetLangCode>('es');
  const [scaffoldDepth, setScaffoldDepth] = useState<'full' | 'light' | 'immersion'>('full');

  // Module 5: Pressure Ladder + IELTS Prep
  const [pressureLevel, setPressureLevel] = useState<1 | 2 | 3 | 4 | 5>(3);

  const activePathway = MEMORY_NODE_PATHWAYS[pathwayIndex];
  const stageIdx = MEMORY_NODE_STAGE_ORDER.indexOf(nodeStage);
  const illustrativeDna = useMemo(
    () => computeIllustrativeDnaForStage(activePathway, nodeStage),
    [activePathway, nodeStage]
  );

  const selectedRealm = useMemo(
    () => LEARNING_WORLD_REALMS.find((r) => r.id === selectedRealmId) ?? LEARNING_WORLD_REALMS[0],
    [selectedRealmId]
  );

  const selectedBenchmark = useMemo(
    () =>
      SEVEN_PLATFORM_SYNTHESIS.find((b) => b.id === selectedBenchmarkId) ??
      SEVEN_PLATFORM_SYNTHESIS[0],
    [selectedBenchmarkId]
  );

  const activeZeroTrack = useMemo(
    () => MULTI_LANGUAGE_ZERO_TRACKS.find((t) => t.code === zeroLang) ?? MULTI_LANGUAGE_ZERO_TRACKS[0],
    [zeroLang]
  );

  const freshTodayPreview = useMemo(() => buildFreshTodayFeed({ targetLang: zeroLang }), [zeroLang]);

  const activePressure = useMemo(
    () =>
      PRESSURE_LADDER_PREVIEW.find((p) => p.level === pressureLevel) ??
      PRESSURE_LADDER_PREVIEW[2],
    [pressureLevel]
  );

  const handleAdvanceMemoryNode = () => {
    setNodeStage((prev) => {
      const next = getNextMemoryNodeStage(prev);
      if (next === 'mastered') {
        playCorrectChime(3);
      } else {
        playTapPop();
      }
      return next;
    });
  };

  return (
    <div className="space-y-20 py-14 sm:space-y-24 sm:py-20">
      {/* ====================================================================
          MODULE 1: ANIMATED MEMORY NODES & COMMUNICATION DNA VISUALIZER
      ==================================================================== */}
      <section id="interactive-showcase" className="mx-auto max-w-[1260px] px-4 sm:px-6">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div className="max-w-[660px]">
            <p className="text-[12.5px] font-semibold text-[#38BDF8]">
              {lang === 'bn' ? '০১. মিস্টেক মেমোরি ও কমিউনিকেশন ডিএনএ' : '01. Mistake Memory & Communication DNA'}
            </p>
            <h2 className="font-display text-balance mt-1.5 text-[28px] font-extrabold tracking-[-0.025em] text-white sm:text-[34px]">
              {lang === 'bn'
                ? 'দেখুন কীভাবে একটি পুনরাবৃত্তি ভুল স্থায়ী দক্ষতায় রূপ নেয়'
                : 'Watch a recurring mistake transform into verified mastery'}
            </h2>
          </div>

          <button
            type="button"
            onClick={handleAdvanceMemoryNode}
            data-testid="advance-memory-node-btn"
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#2563EB] px-4.5 py-2.5 text-[13.5px] font-bold text-white transition-colors hover:bg-[#1D4ED8] cursor-pointer whitespace-nowrap self-start md:self-auto"
          >
            <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
            <span>
              {nodeStage === 'mastered'
                ? lang === 'bn'
                  ? 'আবার শুরু থেকে দেখুন'
                  : 'Replay Pathway'
                : lang === 'bn'
                  ? 'পরবর্তী নোড সক্রিয় করুন'
                  : 'Advance Memory Node'}
            </span>
          </button>
        </div>

        {/* Pathway Selector Tabs */}
        <div
          role="tablist"
          aria-label="Mistake pathways"
          className="mt-6 flex flex-wrap gap-2"
        >
          {MEMORY_NODE_PATHWAYS.map((item, idx) => {
            const active = idx === pathwayIndex;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  playTapPop();
                  setPathwayIndex(idx);
                  setNodeStage('detected');
                }}
                className={`min-h-[40px] rounded-lg border px-3.5 py-2 text-[13px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'border-[#38BDF8] bg-[#38BDF8]/15 text-white'
                    : 'border-white/[0.08] bg-white/[0.03] text-[#B0C2DF] hover:border-white/25 hover:text-white'
                }`}
              >
                {lang === 'bn' ? item.categoryBn : item.category}
              </button>
            );
          })}
        </div>

        {/* Main Interactive Node Graph + Communication DNA Split */}
        <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-[1.28fr_0.72fr]">
          {/* Left: Interactive SVG Memory Node Graph */}
          <div className="rounded-2xl border border-white/[0.1] bg-[#0B1222]/90 p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[12.5px] text-[#94A8C9]">
              <span>
                {lang === 'bn' ? 'যেকোনো নোডে ক্লিক করে ধাপ দেখুন' : 'Click any node to inspect each stage'}
              </span>
              <span className="font-mono text-[#7DD3FC] tabular-nums">
                Step {stageIdx + 1} / 4 · {NODE_COORDS[nodeStage].titleEn}
              </span>
            </div>

            <div className="mt-4 overflow-x-auto">
              <svg
                viewBox="0 0 650 206"
                className="h-[195px] w-full min-w-[500px]"
                role="img"
                aria-label="Animated Mistake Memory Node Graph from Amber Detected Mistake to Emerald Verified Mastery"
              >
                <defs>
                  <linearGradient id="lv-node-edge-active" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#F59E0B" />
                    <stop offset="35%" stopColor="#38BDF8" />
                    <stop offset="70%" stopColor="#818CF8" />
                    <stop offset="100%" stopColor="#10B981" />
                  </linearGradient>
                </defs>

                {/* Base Connector Edges */}
                <path
                  d="M88 120 Q168 62 248 66 T408 138 T564 80"
                  fill="none"
                  stroke="rgba(148,163,184,0.22)"
                  strokeWidth="3"
                  strokeDasharray="6 6"
                />

                {/* Active Illuminated Progress Edge */}
                <path
                  d="M88 120 Q168 62 248 66 T408 138 T564 80"
                  fill="none"
                  stroke="url(#lv-node-edge-active)"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                  pathLength={100}
                  strokeDasharray="100"
                  strokeDashoffset={100 - (stageIdx / 3) * 100}
                  style={{
                    transition: liteMode ? 'none' : 'stroke-dashoffset 450ms cubic-bezier(0.16,1,0.3,1)',
                  }}
                />

                {/* 4 Clickable Nodes */}
                {MEMORY_NODE_STAGE_ORDER.map((stageKey, i) => {
                  const pt = NODE_COORDS[stageKey];
                  const reached = i <= stageIdx;
                  const isCurrent = stageKey === nodeStage;
                  const activeColor = nodeStage === 'mastered' ? '#10B981' : pt.color;

                  return (
                    <g
                      key={stageKey}
                      role="button"
                      tabIndex={0}
                      aria-label={`Inspect ${pt.titleEn}`}
                      onClick={() => {
                        setNodeStage(stageKey);
                        if (stageKey === 'mastered') playCorrectChime(2);
                        else playTapPop();
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setNodeStage(stageKey);
                        }
                      }}
                      className="cursor-pointer focus:outline-none"
                    >
                      {/* Outer halo ring when reached */}
                      {reached && (
                        <circle
                          cx={pt.x}
                          cy={pt.y}
                          r={isCurrent ? 30 : 24}
                          fill={activeColor}
                          fillOpacity={isCurrent ? 0.2 : 0.1}
                        />
                      )}
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r={isCurrent ? 20 : 16}
                        fill="#070B14"
                        stroke={reached ? activeColor : 'rgba(148,163,184,0.35)'}
                        strokeWidth={isCurrent ? 3 : 2}
                      />
                      <text
                        x={pt.x}
                        y={pt.y + 4.5}
                        textAnchor="middle"
                        fill={reached ? '#FFFFFF' : '#94A3B8'}
                        fontSize="12"
                        fontWeight="700"
                        fontFamily="JetBrains Mono, monospace"
                      >
                        0{i + 1}
                      </text>
                      <text
                        x={pt.x}
                        y={pt.y + 44}
                        textAnchor="middle"
                        fill={isCurrent ? '#FFFFFF' : '#9EB4DC'}
                        fontSize="12"
                        fontWeight={isCurrent ? '700' : '500'}
                      >
                        {lang === 'bn' ? pt.titleBn : pt.titleEn}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>

            {/* Active Stage Inspector Bar */}
            <div className="mt-4 rounded-xl border border-white/[0.08] bg-[#070B14]/90 p-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="text-[12.5px] font-semibold text-[#94A8C9]">
                  {nodeStage === 'detected'
                    ? lang === 'bn'
                      ? 'শনাক্তকৃত ভুল বাক্য'
                      : 'Detected Learner Sentence'
                    : nodeStage === 'explained'
                      ? lang === 'bn'
                        ? 'বাংলা ও ইংরেজি মূল কারণ'
                        : 'Bangla + English Root Cause'
                      : nodeStage === 'transfer'
                        ? lang === 'bn'
                          ? 'ট্রান্সফার ল্যাব রোলপ্লে'
                          : 'Routed to Transfer Lab'
                        : lang === 'bn'
                          ? 'যাচাইকৃত স্বাভাবিক বাক্য'
                          : 'Verified Mastery Unlocked'}
                </p>
                <span
                  className="font-mono text-[11.5px] font-semibold"
                  style={{ color: NODE_COORDS[nodeStage].color }}
                >
                  {nodeStage === 'mastered' ? 'Node Status: Mastered' : `Node Status: ${NODE_COORDS[nodeStage].titleEn}`}
                </span>
              </div>

              {nodeStage === 'detected' && (
                <p className="mt-2 text-[15px] font-semibold text-white">
                  &ldquo;{activePathway.learnerSentence.split(activePathway.errorSpan)[0]}
                  <span className="rounded bg-[#F59E0B]/20 px-1.5 py-0.5 text-[#FCD34D] underline decoration-[#F59E0B]">
                    {activePathway.errorSpan}
                  </span>
                  {activePathway.learnerSentence.split(activePathway.errorSpan)[1]}&rdquo;
                </p>
              )}

              {nodeStage === 'explained' && (
                <div className="mt-2 space-y-1.5 text-[14px] leading-relaxed">
                  <p className="font-medium text-[#E0F2FE]">{activePathway.banglaRootCause}</p>
                  <p className="text-[13px] text-[#9EB4DC]">{activePathway.englishRule}</p>
                </div>
              )}

              {nodeStage === 'transfer' && (
                <div className="mt-2 space-y-1 text-[14px]">
                  <p className="font-semibold text-[#C7D2FE]">
                    {lang === 'bn' ? activePathway.transferScenarioBn : activePathway.transferScenarioEn}
                  </p>
                  <p className="text-[13px] text-[#A6B8D6]">
                    {lang === 'bn'
                      ? 'AI আপনার এই নির্দিষ্ট ভুলটি বাস্তব কথোপকথনে আবার পরীক্ষা করে দেখে আপনি চাপের মধ্যেও ঠিক বলতে পারেন কিনা।'
                      : 'Your AI partner intentionally tests this exact grammar pattern inside a live roleplay before marking it resolved.'}
                  </p>
                </div>
              )}

              {nodeStage === 'mastered' && (
                <div className="mt-2 flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#10B981]" aria-hidden="true" />
                  <div>
                    <p className="text-[15px] font-bold text-[#D1FAE5]">
                      &ldquo;{activePathway.correctedSentence}&rdquo;
                    </p>
                    <p className="mt-0.5 text-[12.5px] text-[#A6B8D6]">
                      {lang === 'bn'
                        ? 'একাধিক স্পেসড সেশনে সঠিক প্রয়োগের পর নোডটি সবুজ মাস্টারিতে পরিণত হয়।'
                        : 'Confirmed across spaced sessions — amber node converts to emerald Verified Mastery.'}
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Right: Communication DNA Illustrative Readout */}
          <div className="flex flex-col justify-between rounded-2xl border border-white/[0.1] bg-[#0B1222]/90 p-5 sm:p-6">
            <div>
              <p className="text-[12px] font-semibold text-[#7DD3FC]">
                {lang === 'bn' ? 'কমিউনিকেশন ডিএনএ সিমুলেশন' : 'Communication DNA Preview'}
              </p>
              <h3 className="font-display mt-1 text-[18px] font-bold text-white">
                {lang === 'bn' ? '৪-মাত্রিক দক্ষতার মানচিত্র' : '4-Dimension Skill Telemetry'}
              </h3>
              <p className="mt-1.5 text-[12.5px] leading-relaxed text-[#94A8C9]">
                {lang === 'bn'
                  ? 'নমুনা প্রিভিউ — আপনার অ্যাকাউন্টে প্রকৃত স্কোর ৩টি সেশনের পর তৈরি হয়।'
                  : 'Illustrative preview — real personal DNA scores unlock honestly after 3+ completed sessions.'}
              </p>

              <div className="mt-5 space-y-4">
                {[
                  { label: lang === 'bn' ? 'গ্রামার নির্ভুলতা' : 'Grammar Accuracy', value: illustrativeDna.grammar, color: '#38BDF8' },
                  { label: lang === 'bn' ? 'স্পিকিং স্পষ্টতা' : 'Speaking Clarity', value: illustrativeDna.speaking, color: '#818CF8' },
                  { label: lang === 'bn' ? 'বাস্তব ট্রান্সফার' : 'Real-World Transfer', value: illustrativeDna.transfer, color: '#F59E0B' },
                  { label: lang === 'bn' ? 'স্পেসড রিটেনশন' : 'Spaced Retention', value: illustrativeDna.retention, color: '#10B981' },
                ].map((bar) => (
                  <div key={bar.label}>
                    <div className="flex items-center justify-between text-[13px]">
                      <span className="font-medium text-[#D6E2F5]">{bar.label}</span>
                      <span className="font-mono font-bold text-white tabular-nums">{bar.value}%</span>
                    </div>
                    <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-white/[0.08]">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${bar.value}%`,
                          backgroundColor: bar.color,
                          transition: liteMode ? 'none' : 'width 400ms cubic-bezier(0.16,1,0.3,1)',
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-6 border-t border-white/[0.08] pt-4">
              <Link
                to={user ? '/app/improve' : '/register'}
                className="inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-[#38BDF8] hover:text-[#7DD3FC]"
              >
                <span>
                  {lang === 'bn' ? 'মিস্টেক মেমোরি ইঞ্জিন খুলুন' : 'Open Mistake Memory Engine'}
                </span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ====================================================================
          MODULE 2: 8-ISLAND 3D LEARNING UNIVERSE PREVIEW
      ==================================================================== */}
      <section id="universe" className="mx-auto max-w-[1240px] px-4 sm:px-6">
        <div className="max-w-[680px]">
          <p className="text-[12.5px] font-semibold text-[#38BDF8]">
            {lang === 'bn' ? '০২. ৮-আইল্যান্ড ৩ডি লার্নিং ইউনিভার্স' : '02. 8-Island 3D Learning Universe'}
          </p>
          <h2 className="font-display text-balance mt-1.5 text-[28px] font-extrabold tracking-[-0.025em] text-white sm:text-[34px]">
            {lang === 'bn'
              ? 'আটটি সংযুক্ত দক্ষতা দ্বীপে আপনার CEFR অগ্রগতি ভ্রমণ করুন'
              : 'Explore eight interconnected realms mapped to your real skills'}
          </h2>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[1.2fr_0.8fr]">
          {/* Interactive Orbital Constellation Map of All 8 Real Realms */}
          <div className="rounded-2xl border border-white/[0.1] bg-[#0B1222]/90 p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[12.5px] text-[#94A8C9]">
              <span>
                {lang === 'bn'
                  ? 'যেকোনো দ্বীপে ট্যাপ করুন · লো-এন্ড ডিভাইসে অটো ২.৫ডি লাইট মোড'
                  : 'Select any island beacon · Auto 2D/2.5D Lite Mode on low-end devices'}
              </span>
              <span className="font-mono text-[#7DD3FC] tabular-nums">8 Realms · 31 Games</span>
            </div>

            <div className="mt-4 rounded-xl border border-white/[0.07] bg-[radial-gradient(circle_at_50%_45%,rgba(14,165,233,0.12),rgba(7,11,20,0.96)_72%)] p-3">
              <svg
                viewBox="0 0 640 310"
                className="h-[260px] w-full sm:h-[290px]"
                role="img"
                aria-label="Interactive 8-Island Learning Universe Map"
              >
                {/* Sky-bridges connecting neighbor realms */}
                {LEARNING_WORLD_REALMS.map((realm) =>
                  realm.connectedTo.map((targetId) => {
                    const neighbor = LEARNING_WORLD_REALMS.find((r) => r.id === targetId);
                    if (!neighbor || realm.order > neighbor.order) return null;
                    const x1 = (realm.position2D.xPct / 100) * 580 + 30;
                    const y1 = (realm.position2D.yPct / 100) * 240 + 32;
                    const x2 = (neighbor.position2D.xPct / 100) * 580 + 30;
                    const y2 = (neighbor.position2D.yPct / 100) * 240 + 32;
                    const highlighted =
                      realm.id === selectedRealm.id || neighbor.id === selectedRealm.id;
                    return (
                      <line
                        key={`${realm.id}-${neighbor.id}`}
                        x1={x1}
                        y1={y1}
                        x2={x2}
                        y2={y2}
                        stroke={highlighted ? '#38BDF8' : 'rgba(148,163,184,0.22)'}
                        strokeWidth={highlighted ? 2.2 : 1.2}
                        strokeDasharray={highlighted ? undefined : '4 4'}
                      />
                    );
                  })
                )}

                {/* 8 Island Beacons */}
                {LEARNING_WORLD_REALMS.map((realm) => {
                  const cx = (realm.position2D.xPct / 100) * 580 + 30;
                  const cy = (realm.position2D.yPct / 100) * 240 + 32;
                  const isSelected = realm.id === selectedRealm.id;

                  return (
                    <g
                      key={realm.id}
                      role="button"
                      tabIndex={0}
                      aria-label={`Select ${realm.nameEn}`}
                      onClick={() => {
                        playTapPop();
                        setSelectedRealmId(realm.id);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setSelectedRealmId(realm.id);
                        }
                      }}
                      className="cursor-pointer focus:outline-none"
                    >
                      <circle
                        cx={cx}
                        cy={cy}
                        r={isSelected ? 27 : 20}
                        fill={realm.primaryColorHex}
                        fillOpacity={isSelected ? 0.25 : 0.12}
                      />
                      <circle
                        cx={cx}
                        cy={cy}
                        r={isSelected ? 16 : 12}
                        fill="#070B14"
                        stroke={realm.accentColorHex}
                        strokeWidth={isSelected ? 3 : 2}
                      />
                      <text
                        x={cx}
                        y={cy + 4}
                        textAnchor="middle"
                        fill="#FFFFFF"
                        fontSize="10.5"
                        fontWeight="700"
                        fontFamily="JetBrains Mono, monospace"
                      >
                        {realm.order}
                      </text>
                      <text
                        x={cx}
                        y={cy + 31}
                        textAnchor="middle"
                        fill={isSelected ? '#FFFFFF' : '#B8C7E0'}
                        fontSize="11"
                        fontWeight={isSelected ? '700' : '500'}
                      >
                        {realm.nameEn}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>

            {/* Accessible Island Selector Buttons */}
            <div className="mt-4 flex flex-wrap gap-1.5">
              {LEARNING_WORLD_REALMS.map((realm) => {
                const active = realm.id === selectedRealm.id;
                return (
                  <button
                    key={realm.id}
                    type="button"
                    onClick={() => {
                      playTapPop();
                      setSelectedRealmId(realm.id);
                    }}
                    aria-pressed={active}
                    className={`min-h-[36px] rounded-lg border px-2.5 py-1.5 text-[12px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'border-[#38BDF8] bg-[#38BDF8]/15 text-white'
                        : 'border-white/[0.08] bg-white/[0.03] text-[#A8BBD8] hover:border-white/25 hover:text-white'
                    }`}
                  >
                    {realm.order}. {lang === 'bn' ? realm.nameBn : realm.nameEn}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right: Selected Island Detail Inspector */}
          <div className="flex flex-col justify-between rounded-2xl border border-white/[0.1] bg-[#0B1222]/90 p-5 sm:p-6">
            <div>
              <div className="flex items-center justify-between gap-2 text-[12.5px]">
                <span className="font-mono font-semibold text-[#7DD3FC]">
                  Realm 0{selectedRealm.order} · CEFR {selectedRealm.cefrSpan}
                </span>
                <span className="capitalize text-[#94A8C9]">{selectedRealm.focusSkill}</span>
              </div>

              <h3 className="font-display mt-2.5 text-[24px] font-extrabold text-white">
                {lang === 'bn' ? selectedRealm.nameBn : selectedRealm.nameEn}
              </h3>

              <p className="mt-2.5 text-[14.5px] leading-relaxed text-[#B8C7E0]">
                {lang === 'bn' ? selectedRealm.taglineBn : selectedRealm.taglineEn}
              </p>

              {/* Connected Sky-Bridge Neighbors */}
              <div className="mt-5 border-t border-white/[0.08] pt-4">
                <p className="text-[12px] font-semibold text-[#94A8C9]">
                  {lang === 'bn' ? 'সংযুক্ত পার্শ্ববর্তী দ্বীপ:' : 'Connected Sky-Bridge Realms:'}
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {selectedRealm.connectedTo.map((neighborId) => {
                    const n = LEARNING_WORLD_REALMS.find((r) => r.id === neighborId);
                    if (!n) return null;
                    return (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => {
                          playTapPop();
                          setSelectedRealmId(n.id);
                        }}
                        className="min-h-[34px] rounded-lg border border-white/10 bg-[#070B14] px-3 py-1 text-[12px] font-semibold text-[#D6E2F5] hover:border-[#38BDF8]/50 hover:text-white cursor-pointer"
                      >
                        {lang === 'bn' ? n.nameBn : n.nameEn} →
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-white/[0.08] pt-4">
              <Link
                to={user ? '/app/world' : '/register'}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#2563EB] px-4.5 py-2.5 text-[13.5px] font-bold text-white hover:bg-[#1D4ED8] whitespace-nowrap"
              >
                <Compass className="h-4 w-4" aria-hidden="true" />
                <span>{lang === 'bn' ? '৩ডি ইউনিভার্সে প্রবেশ করুন' : 'Enter 3D Learning World'}</span>
              </Link>
              <Link
                to={user ? selectedRealm.primaryCoreRoute : '/register'}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 text-[13px] font-semibold text-[#7DD3FC] hover:text-white whitespace-nowrap"
              >
                <span>
                  {lang === 'bn' ? selectedRealm.primaryCoreLabelBn : selectedRealm.primaryCoreLabelEn}
                </span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ====================================================================
          MODULE 3: 7-PLATFORM SYNTHESIZED POWER MATRIX
      ==================================================================== */}
      <section id="advantage" className="mx-auto max-w-[1240px] px-4 sm:px-6">
        <div className="max-w-[700px]">
          <p className="text-[12.5px] font-semibold text-[#38BDF8]">
            {lang === 'bn' ? '০৩. ৭-অ্যাপ সমন্বিত ক্ষমতা ম্যাট্রিক্স' : '03. 7-Platform Synthesized Power Matrix'}
          </p>
          <h2 className="font-display text-balance mt-1.5 text-[28px] font-extrabold tracking-[-0.025em] text-white sm:text-[34px]">
            {lang === 'bn'
              ? 'বিশ্বের সেরা ৭টি শেখার মেকানিক্স—একটি সার্ভার-ভ্যালিডেটেড প্ল্যাটফর্মে'
              : 'Seven proven language mechanics unified with server-side truth'}
          </h2>
        </div>

        <div className="mt-6 rounded-2xl border border-white/[0.1] bg-[#0B1222]/90 p-5 sm:p-6">
          {/* Interactive 7-Platform Segmented Selector */}
          <div
            role="tablist"
            aria-label="Global learning mechanics comparison"
            className="flex flex-wrap gap-2 border-b border-white/[0.08] pb-4"
          >
            {SEVEN_PLATFORM_SYNTHESIS.map((item) => {
              const active = item.id === selectedBenchmark.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    playTapPop();
                    setSelectedBenchmarkId(item.id);
                  }}
                  className={`min-h-[40px] rounded-lg border px-3.5 py-2 text-[13px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'border-[#38BDF8] bg-[#38BDF8]/15 text-white'
                      : 'border-white/[0.08] bg-white/[0.03] text-[#B0C2DF] hover:border-white/25 hover:text-white'
                  }`}
                >
                  {item.benchmarkName}
                </button>
              );
            })}
          </div>

          {/* Selected Platform Deep-Dive Row */}
          <div className="mt-5 grid grid-cols-1 gap-6 md:grid-cols-3">
            <div>
              <p className="text-[12px] font-semibold text-[#94A8C9]">
                {lang === 'bn' ? 'অনুপ্রেরণামূলক মেকানিক' : `Inspired by ${selectedBenchmark.benchmarkName}`}
              </p>
              <p className="mt-2 text-[15px] font-semibold leading-relaxed text-white">
                {lang === 'bn'
                  ? selectedBenchmark.signatureMechanicBn
                  : selectedBenchmark.signatureMechanicEn}
              </p>
            </div>

            <div>
              <p className="text-[12px] font-semibold text-[#38BDF8]">
                {lang === 'bn' ? 'LINGUAVERSE AI বাস্তবায়ন' : 'How LINGUAVERSE AI Implements It'}
              </p>
              <p className="mt-2 text-[14.5px] leading-relaxed text-[#D6E2F5]">
                {lang === 'bn'
                  ? selectedBenchmark.linguaverseUpgradeBn
                  : selectedBenchmark.linguaverseUpgradeEn}
              </p>
            </div>

            <div className="flex flex-col justify-between rounded-xl border border-white/[0.08] bg-[#070B14]/90 p-4">
              <div>
                <p className="text-[12px] font-semibold text-[#10B981]">
                  {lang === 'bn' ? 'সার্ভার-সাইড সত্যতা' : 'Server-Side Truth Invariant'}
                </p>
                <p className="mt-1.5 text-[13.5px] leading-relaxed text-[#E2ECFF]">
                  {lang === 'bn' ? selectedBenchmark.serverTruthBn : selectedBenchmark.serverTruthEn}
                </p>
              </div>
              <Link
                to={user ? selectedBenchmark.appRoute : '/register'}
                className="mt-4 inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#38BDF8] hover:text-[#7DD3FC]"
              >
                <span>
                  {lang === 'bn' ? 'লাইভ মডিউল খুলুন' : `Explore ${selectedBenchmark.appRoute}`}
                </span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ====================================================================
          MODULE 4: ZERO-TO-FLUENCY STUDIO & LIVE "FRESH TODAY" ENGINE
      ==================================================================== */}
      <section id="zero-to-fluency" className="mx-auto max-w-[1260px] px-4 sm:px-6">
        <div id="zero-start-languages" className="max-w-[700px]">
          <p className="text-[12.5px] font-semibold text-[#38BDF8]">
            {lang === 'bn'
              ? '০৪. জিরো-টু-ফ্লুয়েন্সি স্টুডিও ও লাইভ ফ্রেশ টুডে ইঞ্জিন'
              : '04. Zero-to-Fluency Studio & Live Fresh Today Engine'}
          </p>
          <h2 className="font-display text-balance mt-1.5 text-[28px] font-extrabold tracking-[-0.025em] text-white sm:text-[34px]">
            {lang === 'bn'
              ? 'অক্ষর না জানলেও শুরু করুন, প্রতিদিন নতুন গল্পে অনুশীলন করুন'
              : 'Start from absolute zero — never repeat stale drills'}
          </h2>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Left: Zero-to-Fluency TPR Scaffolding Simulator */}
          <div className="flex flex-col justify-between rounded-2xl border border-white/[0.1] bg-[#0B1222]/90 p-5 sm:p-6">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display text-[19px] font-bold text-white">
                  {lang === 'bn' ? 'ধীরে ধীরে বাংলা স্ক্যাফোল্ডিং ফেইড-আউট' : 'Fading Native Scaffolding'}
                </h3>
                <span className="font-mono text-[12px] text-[#7DD3FC]">
                  7 Languages · TPR Audio Cards
                </span>
              </div>

              {/* Language Picker */}
              <div className="mt-4 flex flex-wrap gap-1.5">
                {MULTI_LANGUAGE_ZERO_TRACKS.map((tr) => (
                  <button
                    key={tr.code}
                    type="button"
                    onClick={() => {
                      playTapPop();
                      setZeroLang(tr.code);
                    }}
                    className={`min-h-[34px] rounded-lg border px-2.5 text-[12px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      zeroLang === tr.code
                        ? 'border-[#38BDF8] bg-[#38BDF8]/15 text-white'
                        : 'border-white/[0.08] bg-white/[0.03] text-[#A8BBD8] hover:text-white'
                    }`}
                  >
                    {tr.shortTag} · {tr.englishName}
                  </button>
                ))}
              </div>

              {/* Scaffolding Stage Control */}
              <div className="mt-4 inline-flex flex-wrap gap-1 rounded-lg border border-white/[0.08] bg-[#070B14] p-1">
                {(
                  [
                    { id: 'full', label: lang === 'bn' ? 'দিন ১: সম্পূর্ণ সহায়তা' : 'Day 1: Full Guide' },
                    { id: 'light', label: lang === 'bn' ? 'সপ্তাহ ২: হালকা হিন্ট' : 'Week 2: Light Cues' },
                    { id: 'immersion', label: lang === 'bn' ? 'মাস ২: সম্পূর্ণ ইমারশন' : 'Month 2: Immersion' },
                  ] as const
                ).map((step) => (
                  <button
                    key={step.id}
                    type="button"
                    onClick={() => {
                      playTapPop();
                      setScaffoldDepth(step.id);
                    }}
                    aria-pressed={scaffoldDepth === step.id}
                    className={`min-h-[34px] rounded-md px-3 text-[12px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      scaffoldDepth === step.id
                        ? 'bg-[#2563EB] text-white'
                        : 'text-[#9FB2D1] hover:text-white'
                    }`}
                  >
                    {step.label}
                  </button>
                ))}
              </div>

              {/* Preview Starter Cards with Dynamic Fading Scaffold */}
              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                {activeZeroTrack.cards.slice(0, 2).map((card) => (
                  <div
                    key={card.id}
                    className="rounded-xl border border-white/[0.08] bg-[#070B14]/90 p-3.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p dir={activeZeroTrack.direction} className="font-display text-[17px] font-bold text-white">
                        {card.targetText}
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          playTapPop();
                          speakCardText(card.targetText, activeZeroTrack.speechLocale);
                        }}
                        aria-label={`Play audio for ${card.targetText}`}
                        className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-white/12 bg-white/[0.04] text-[#38BDF8] hover:border-[#38BDF8] cursor-pointer"
                      >
                        <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                    {scaffoldDepth !== 'immersion' && (
                      <p className="mt-1 text-[12.5px] font-medium text-[#7DD3FC]">
                        {card.romanization}
                      </p>
                    )}
                    {scaffoldDepth === 'full' && (
                      <p className="mt-1 text-[12.5px] text-[#B8C7E0]">
                        {card.meaningBn} · {card.meaningEn}
                      </p>
                    )}
                    {scaffoldDepth === 'light' && (
                      <p className="mt-1 text-[12px] text-[#94A8C9]">{card.meaningEn}</p>
                    )}
                    {scaffoldDepth === 'immersion' && (
                      <p className="mt-1.5 text-[12px] text-[#A6B8D6]" dir={activeZeroTrack.direction}>
                        {card.chunkExample}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-5 border-t border-white/[0.08] pt-4">
              <Link
                to={user ? '/app/beginner' : `/register?targetLang=${zeroLang}&next=/app/beginner`}
                className="inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-[#38BDF8] hover:text-[#7DD3FC]"
              >
                <span>
                  {lang === 'bn'
                    ? `${activeZeroTrack.englishName} জিরো-টু-ফ্লুয়েন্সি শুরু করুন`
                    : `Start ${activeZeroTrack.englishName} Zero-to-Fluency`}
                </span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </div>

          {/* Right: Live "Fresh Today" Automated Daily Pipeline Preview */}
          <div className="flex flex-col justify-between rounded-2xl border border-white/[0.1] bg-[#0B1222]/90 p-5 sm:p-6">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display text-[19px] font-bold text-white">
                  {lang === 'bn' ? 'লাইভ "ফ্রেশ টুডে" কন্টেন্ট ফিড' : 'Live "Fresh Today" Content Pipeline'}
                </h3>
                <span className="font-mono text-[12px] text-[#10B981] tabular-nums">
                  {freshTodayPreview.dateKey} · CEFR {freshTodayPreview.dailyStory.cefr}
                </span>
              </div>

              <p className="mt-1.5 text-[13.5px] leading-relaxed text-[#A6B8D6]">
                {lang === 'bn'
                  ? 'প্রতিদিন নতুন মিনি-স্টোরি, ফোকাস-ওয়ার্ড গ্লস ও রোটেটিং বস চ্যালেঞ্জ স্বয়ংক্রিয়ভাবে যুক্ত হয়।'
                  : 'Automated daily mini-stories, 1-click vocabulary glosses, and rotating Boss Challenges keep every login fresh.'}
              </p>

              {/* Today's Live Story Card */}
              <div className="mt-4 rounded-xl border border-white/[0.08] bg-[#070B14]/90 p-4">
                <div className="flex items-center gap-2 text-[12px] text-[#7DD3FC]">
                  <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{freshTodayPreview.dailyStory.topic}</span>
                  <span aria-hidden="true">·</span>
                  <span>{freshTodayPreview.dailyStory.sourceAttribution}</span>
                </div>
                <p className="font-display mt-2 text-[16.5px] font-bold text-white">
                  {lang === 'bn'
                    ? freshTodayPreview.dailyStory.titleBn
                    : freshTodayPreview.dailyStory.titleEn}
                </p>
                <p className="mt-2 text-[13.5px] leading-relaxed text-[#D6E2F5]">
                  {freshTodayPreview.dailyStory.sentences[0]?.targetText}
                </p>
                <p className="mt-1 text-[12.5px] text-[#94A8C9]">
                  {freshTodayPreview.dailyStory.sentences[0]?.nativeTranslationBn}
                </p>

                {/* Focus Word Spotlight Preview */}
                {freshTodayPreview.dailyStory.spotlightWords[0] && (
                  <div className="mt-3.5 flex flex-wrap items-baseline justify-between gap-2 border-t border-white/[0.07] pt-3 text-[12.5px]">
                    <span className="font-semibold text-white">
                      {freshTodayPreview.dailyStory.spotlightWords[0].word}{' '}
                      <span className="font-mono font-normal text-[#7DD3FC]">
                        {freshTodayPreview.dailyStory.spotlightWords[0].ipa}
                      </span>
                    </span>
                    <span className="text-[#A6B8D6]">
                      {lang === 'bn'
                        ? freshTodayPreview.dailyStory.spotlightWords[0].meaningBn
                        : freshTodayPreview.dailyStory.spotlightWords[0].meaningEn}
                    </span>
                  </div>
                )}
              </div>

              {/* Rotating Daily Boss Line */}
              <div className="mt-3.5 flex items-center justify-between gap-3 rounded-xl border border-white/[0.07] bg-white/[0.02] px-4 py-2.5 text-[13px]">
                <span className="inline-flex items-center gap-2 text-[#B8C7E0]">
                  <Sparkles className="h-4 w-4 text-[#F59E0B]" aria-hidden="true" />
                  <span>{lang === 'bn' ? 'আজকের বস চ্যালেঞ্জ:' : "Today's Rotating Boss:"}</span>
                </span>
                <span className="font-semibold text-white">
                  {lang === 'bn'
                    ? freshTodayPreview.rotatingBossTitleBn
                    : freshTodayPreview.rotatingBossTitleEn}
                </span>
              </div>
            </div>

            <div className="mt-5 border-t border-white/[0.08] pt-4">
              <Link
                to={user ? '/app/reader' : '/register'}
                className="inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-[#38BDF8] hover:text-[#7DD3FC]"
              >
                <span>
                  {lang === 'bn' ? 'ইমারশন রিডার ও ডেইলি ড্রপ খুলুন' : 'Open Immersion Reader & Daily Drops'}
                </span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ====================================================================
          MODULE 5: IELTS MOCK PREP & 5-LEVEL PRESSURE LADDER
      ==================================================================== */}
      <section id="ielts-prep" className="mx-auto max-w-[1240px] px-4 sm:px-6">
        <div className="max-w-[720px]">
          <p className="text-[12.5px] font-semibold text-[#38BDF8]">
            {lang === 'bn'
              ? '০৫. IELTS মক প্রস্তুতি ও ৫-লেভেল প্রেসার ল্যাডার'
              : '05. IELTS Mock Preparation & 5-Level Pressure Ladder'}
          </p>
          <h2 className="font-display text-balance mt-1.5 text-[28px] font-extrabold tracking-[-0.025em] text-white sm:text-[34px]">
            {lang === 'bn'
              ? 'ধাপে ধাপে বাস্তব পরীক্ষা ও ইন্টারভিউয়ের চাপ সামলানোর অনুশীলন'
              : 'Train calmly under real interview and exam timing'}
          </h2>
          <p className="mt-2 text-[13.5px] text-[#94A8C9]">
            {lang === 'bn'
              ? 'কাঠামোবদ্ধ প্র্যাকটিস ও ডায়াগনস্টিক প্রস্তুতি মডিউল — অফিসিয়াল IELTS পরীক্ষার সাথে সরাসরি সম্পৃক্ত নয়।'
              : 'Structured diagnostic & mock preparation — independent practice environment, not affiliated with official IELTS test bodies.'}
          </p>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[1.05fr_0.95fr]">
          {/* Interactive 5-Level Pressure Ladder */}
          <div className="flex flex-col justify-between rounded-2xl border border-white/[0.1] bg-[#0B1222]/90 p-5 sm:p-6">
            <div>
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-[19px] font-bold text-white">
                  {lang === 'bn' ? '৫-লেভেল প্রেসার ল্যাডার' : '5-Level Pressure Ladder'}
                </h3>
                <span className="inline-flex items-center gap-1 font-mono text-[12px] text-[#7DD3FC] tabular-nums">
                  <Timer className="h-3.5 w-3.5" aria-hidden="true" />
                  {activePressure.timeLimitSec ? `${activePressure.timeLimitSec}s timer` : 'Untimed'}
                </span>
              </div>

              {/* Interactive Level Selector */}
              <div
                role="tablist"
                aria-label="Pressure Ladder levels"
                className="mt-4 grid grid-cols-5 gap-1.5"
              >
                {PRESSURE_LADDER_PREVIEW.map((step) => {
                  const selected = step.level === pressureLevel;
                  return (
                    <button
                      key={step.level}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      onClick={() => {
                        playTapPop();
                        setPressureLevel(step.level);
                      }}
                      className={`flex min-h-[44px] flex-col items-center justify-center rounded-xl border px-1 py-2 text-center transition-colors cursor-pointer ${
                        selected
                          ? 'border-[#38BDF8] bg-[#38BDF8]/15 text-white'
                          : 'border-white/[0.08] bg-white/[0.03] text-[#9EB4DC] hover:border-white/25 hover:text-white'
                      }`}
                    >
                      <span className="font-mono text-[11px] font-bold tabular-nums">L{step.level}</span>
                      <span className="mt-0.5 hidden text-[10.5px] font-medium sm:block truncate max-w-full px-1">
                        {lang === 'bn' ? step.labelBn : step.labelEn}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Active Pressure Level Preview */}
              <div className="mt-4 rounded-xl border border-white/[0.08] bg-[#070B14]/90 p-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-display text-[16px] font-bold text-white">
                    Level {activePressure.level}:{' '}
                    {lang === 'bn' ? activePressure.labelBn : activePressure.labelEn}
                  </p>
                  <Layers className="h-4 w-4 text-[#818CF8]" aria-hidden="true" />
                </div>
                <p className="mt-1.5 text-[13px] text-[#7DD3FC]">
                  {lang === 'bn' ? activePressure.scaffoldBn : activePressure.scaffoldEn}
                </p>
                <p className="mt-3 border-t border-white/[0.07] pt-3 text-[14px] font-medium leading-relaxed text-[#E6EEFC]">
                  &ldquo;{lang === 'bn' ? activePressure.samplePromptBn : activePressure.samplePromptEn}&rdquo;
                </p>
              </div>
            </div>

            <div className="mt-5 border-t border-white/[0.08] pt-4">
              <Link
                to={user ? '/app/transfer-lab' : '/register'}
                className="inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-[#38BDF8] hover:text-[#7DD3FC]"
              >
                <span>{lang === 'bn' ? 'ট্রান্সফার ল্যাব খুলুন' : 'Launch Transfer Lab'}</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </div>

          {/* IELTS Structured Practice Modules */}
          <div className="flex flex-col justify-between rounded-2xl border border-white/[0.1] bg-[#0B1222]/90 p-5 sm:p-6">
            <div>
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-[19px] font-bold text-white">
                  {lang === 'bn' ? 'IELTS মক প্র্যাকটিস স্টুডিও' : 'IELTS Structured Practice Studio'}
                </h3>
                <GraduationCap className="h-5 w-5 text-[#38BDF8]" aria-hidden="true" />
              </div>

              <div className="mt-4 divide-y divide-white/[0.08]">
                {IELTS_MODULES.map((mod) => (
                  <div key={mod.id} className="py-3.5 first:pt-1 last:pb-1">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <h4 className="text-[15px] font-bold text-white">
                        {lang === 'bn' ? mod.titleBn : mod.titleEn}
                      </h4>
                      <span className="font-mono text-[11px] text-[#7DD3FC]">{mod.bandMetric}</span>
                    </div>
                    <p className="mt-1 text-[13px] leading-relaxed text-[#A6B8D6]">
                      {lang === 'bn' ? mod.detailBn : mod.detailEn}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-5 border-t border-white/[0.08] pt-4">
              <Link
                to={user ? '/app/ielts' : '/register'}
                className="inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-[#38BDF8] hover:text-[#7DD3FC]"
              >
                <span>{lang === 'bn' ? 'IELTS প্র্যাকটিস শুরু করুন' : 'Open IELTS Mock Studio'}</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
