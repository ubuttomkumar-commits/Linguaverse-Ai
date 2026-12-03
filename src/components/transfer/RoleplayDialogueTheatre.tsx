import React, { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Lightbulb,
  MessageCircle,
  Sparkles,
  Volume2,
  Zap,
} from 'lucide-react';
import type { UILanguage } from '../../types/domain';
import { playTapPop } from '../../utils/soundFx';

interface RoleplayDialogueTheatreProps {
  lang: UILanguage;
  scenarioTitle: string;
  partnerName: string;
  partnerRole: string;
  partnerLine: string;
  learnerDraft: string;
  grammarHintEn: string;
  grammarHintBn: string;
  pressureLabel: string;
}

const PRESSURE_TIERS = [
  { id: 'guided', en: '1. Guided', bn: '১. নির্দেশিত' },
  { id: 'timed', en: '2. Timed', bn: '২. সময়সীমা' },
  { id: 'unscripted', en: '3. Unscripted', bn: '৩. অপ্রত্যাশিত' },
  { id: 'high_pressure', en: '4. High-Pressure', bn: '৪. উচ্চ-চাপ' },
] as const;

const UNSCRIPTED_TWISTS = [
  {
    en: 'Unexpected Twist: They ask you to justify your answer in one concise sentence because the director just joined the room.',
    bn: 'অপ্রত্যাশিত টুইস্ট: ডিরেক্টর হঠাৎ রুমে যোগ দিয়েছেন—আপনাকে মাত্র এক বাক্যে আপনার সিদ্ধান্তের কারণ ব্যাখ্যা করতে হবে।',
  },
  {
    en: 'Unexpected Twist: The original slot/option is suddenly unavailable — propose a polite alternative without hesitating.',
    bn: 'অপ্রত্যাশিত টুইস্ট: মূল সময়/বিকল্পটি হঠাৎ বাতিল হয়ে গেছে—দ্বিধা না করে ভদ্রভাবে একটি বিকল্প প্রস্তাব দিন।',
  },
  {
    en: 'Unexpected Twist: The listener misheard a key detail — clarify politely without sounding defensive.',
    bn: 'অপ্রত্যাশিত টুইস্ট: শ্রোতা একটি গুরুত্বপূর্ণ তথ্য ভুল শুনেছেন—আক্রমণাত্মক না হয়ে ভদ্রভাবে স্পষ্ট করে বলুন।',
  },
];

export function RoleplayDialogueTheatre({
  lang,
  scenarioTitle,
  partnerName,
  partnerRole,
  partnerLine,
  learnerDraft,
  grammarHintEn,
  grammarHintBn,
  pressureLabel,
}: RoleplayDialogueTheatreProps) {
  const [showGrammar, setShowGrammar] = useState(false);
  const [twistIndex, setTwistIndex] = useState<number | null>(null);

  const speakPartner = () => {
    playTapPop();
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(partnerLine);
      utter.lang = 'en-US';
      utter.rate = 0.95;
      window.speechSynthesis.speak(utter);
    } catch {
      // Ignore if speech synthesis unavailable
    }
  };

  const initials = partnerName
    .split(/\s+/)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  // Derive concise Babbel-style Grammar X-Ray chunks contrasting Bangla SOV vs English SVO
  const xrayChunks = useMemo(() => {
    const words = partnerLine.trim().split(/\s+/).filter(Boolean);
    const opener = words.slice(0, Math.min(3, words.length)).join(' ');
    const core = words.slice(3, Math.min(8, words.length)).join(' ');
    const tail = words.slice(8).join(' ');
    return [
      {
        role: 'Opener / Subject (S)',
        token: opener || partnerLine,
        bnMap: 'বাংলায় শুরুতে কর্তা বা ভদ্র সম্বোধন থাকে',
      },
      ...(core
        ? [
            {
              role: 'Action / Verb Pivot (V)',
              token: core,
              bnMap: 'ইংরেজিতে ক্রিয়া (Verb) মাঝখানে বসে — বাংলায় শেষে যায় (SOV → SVO)',
            },
          ]
        : []),
      ...(tail
        ? [
            {
              role: 'Context / Object (O)',
              token: tail,
              bnMap: 'বাকি বিস্তারিত ও সময়/অবস্থান শেষে যুক্ত হয়',
            },
          ]
        : []),
    ];
  }, [partnerLine]);

  const activeTierIndex = useMemo(() => {
    const lower = pressureLabel.toLowerCase();
    if (lower.includes('high') || lower.includes('4')) return 3;
    if (lower.includes('unscript') || lower.includes('3')) return 2;
    if (lower.includes('time') || lower.includes('2')) return 1;
    return 0;
  }, [pressureLabel]);

  const activeTwist = twistIndex !== null ? UNSCRIPTED_TWISTS[twistIndex % UNSCRIPTED_TWISTS.length] : null;

  return (
    <div className="lv-glass-stage rounded-2xl p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-sky-500 to-violet-600 font-mono text-xs font-bold text-white">
            {initials || 'AI'}
          </div>
          <div>
            <div className="text-xs font-bold text-white">{partnerName}</div>
            <div className="text-[11px] text-slate-400">
              {partnerRole} · {scenarioTitle}
            </div>
          </div>
        </div>
        <span className="font-mono text-[11px] text-amber-300">{pressureLabel}</span>
      </div>

      {/* 4-Tier Pressure Ladder Strip (Guided -> Timed -> Unscripted -> High-Pressure) */}
      <div
        className="mt-3 grid grid-cols-2 gap-1.5 sm:grid-cols-4"
        aria-label="Conversation pressure tiers"
      >
        {PRESSURE_TIERS.map((tier, idx) => {
          const reached = idx <= activeTierIndex;
          return (
            <div
              key={tier.id}
              className={`rounded-lg border px-2.5 py-1.5 text-center text-[11px] font-medium ${
                idx === activeTierIndex
                  ? 'border-cyan-400/60 bg-cyan-500/15 text-cyan-200 font-semibold'
                  : reached
                    ? 'border-emerald-500/30 bg-emerald-950/20 text-emerald-200'
                    : 'border-slate-800 bg-[#060C20] text-slate-500'
              }`}
            >
              {lang === 'bn' ? tier.bn : tier.en}
            </div>
          );
        })}
      </div>

      {/* Live Messenger Theatre Bubbles */}
      <div className="mt-4 space-y-3">
        {/* Partner Bubble */}
        <div className="flex items-start gap-2.5">
          <div className="max-w-[92%] rounded-2xl rounded-tl-sm border border-sky-500/30 bg-[#0D1838] px-4 py-3 text-sm text-slate-100">
            <p className="leading-relaxed">{partnerLine}</p>
            <div className="mt-2.5 flex flex-wrap items-center gap-3 text-[11px]">
              <button
                type="button"
                onClick={speakPartner}
                className="inline-flex items-center gap-1 font-semibold text-sky-300 hover:text-sky-200 cursor-pointer"
              >
                <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{lang === 'bn' ? 'সংলাপ শুনুন' : 'Listen'}</span>
              </button>
              <button
                type="button"
                data-testid="roleplay-grammar-xray-btn"
                onClick={() => {
                  playTapPop();
                  setShowGrammar((v) => !v);
                }}
                className="inline-flex items-center gap-1 font-semibold text-violet-300 hover:text-violet-200 cursor-pointer"
              >
                <Lightbulb className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {lang === 'bn' ? 'গ্রামার এক্স-রে (SOV ↔ SVO)' : 'Grammar X-Ray (SOV ↔ SVO)'}
                </span>
                {showGrammar ? (
                  <ChevronUp className="h-3 w-3" aria-hidden="true" />
                ) : (
                  <ChevronDown className="h-3 w-3" aria-hidden="true" />
                )}
              </button>
              <button
                type="button"
                data-testid="roleplay-twist-btn"
                onClick={() => {
                  playTapPop();
                  setTwistIndex((prev) => (prev === null ? 0 : prev + 1));
                }}
                className="inline-flex items-center gap-1 font-semibold text-amber-300 hover:text-amber-200 cursor-pointer"
              >
                <Zap className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {twistIndex === null
                    ? lang === 'bn'
                      ? 'অপ্রত্যাশিত টুইস্ট যোগ করুন'
                      : 'Inject Unscripted Twist'
                    : lang === 'bn'
                      ? 'নতুন টুইস্ট দেখুন'
                      : 'Next Twist'}
                </span>
              </button>
            </div>
          </div>
        </div>

        {/* Expandable Babbel Grammar X-Ray (Bangla SOV <-> Target SVO) */}
        {showGrammar && (
          <div
            data-testid="roleplay-grammar-xray-panel"
            className="rounded-xl border border-violet-500/35 bg-violet-950/30 p-4 text-xs text-violet-100 space-y-3"
          >
            <div className="flex items-center gap-1.5 font-semibold text-violet-200">
              <Sparkles className="h-3.5 w-3.5 text-cyan-300" aria-hidden="true" />
              <span>
                {lang === 'bn'
                  ? 'গ্রামার এক্স-রে: বাংলা (SOV) ↔ ইংরেজি (SVO) কাঠামো'
                  : 'Grammar X-Ray: Bangla (SOV) ↔ English (SVO) Structure'}
              </span>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {xrayChunks.map((chunk, idx) => (
                <div
                  key={`${chunk.role}-${idx}`}
                  className="rounded-lg border border-violet-400/25 bg-[#080E25] p-2.5"
                >
                  <div className="font-mono text-[10px] uppercase tracking-wider text-cyan-300">
                    {chunk.role}
                  </div>
                  <div className="mt-1 font-semibold text-white">“{chunk.token}”</div>
                  <p className="mt-1 text-[11px] text-slate-300">{chunk.bnMap}</p>
                </div>
              ))}
            </div>
            <div className="border-t border-violet-400/20 pt-2">
              <p className="leading-relaxed">{grammarHintEn}</p>
              <p className="mt-1 leading-relaxed text-slate-300">{grammarHintBn}</p>
            </div>
          </div>
        )}

        {/* Interactive Unscripted Twist Prompt */}
        {activeTwist && (
          <div
            data-testid="roleplay-twist-banner"
            className="rounded-xl border border-amber-400/40 bg-amber-950/30 px-4 py-3 text-xs text-amber-100"
          >
            <p className="font-semibold text-amber-300">
              {lang === 'bn' ? 'লাইভ আনস্ক্রিপ্টেড চ্যালেঞ্জ' : 'Live Unscripted Curveball'}
            </p>
            <p className="mt-1 leading-relaxed">
              {lang === 'bn' ? activeTwist.bn : activeTwist.en}
            </p>
          </div>
        )}

        {/* Live Learner Reply Preview Bubble */}
        <div className="flex justify-end">
          <div className="max-w-[88%] rounded-2xl rounded-tr-sm border border-emerald-500/30 bg-emerald-950/35 px-4 py-2.5 text-xs text-emerald-100">
            <div className="flex items-center gap-1.5 text-[10px] font-semibold text-emerald-300">
              <MessageCircle className="h-3 w-3" aria-hidden="true" />
              <span>{lang === 'bn' ? 'আপনার উত্তর (লাইভ)' : 'Your Live Response'}</span>
            </div>
            <p className="mt-1 text-sm text-white">
              {learnerDraft.trim() ||
                (lang === 'bn'
                  ? 'নিচের বক্সে আপনার বাস্তব উত্তর লিখুন বা বলুন...'
                  : 'Type or speak your natural response below...')}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

