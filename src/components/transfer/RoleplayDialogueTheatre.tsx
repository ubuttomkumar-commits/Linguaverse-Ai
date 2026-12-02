import React, { useState } from 'react';
import { ChevronDown, ChevronUp, Lightbulb, MessageCircle, Volume2 } from 'lucide-react';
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

      {/* Live Messenger Theatre Bubbles */}
      <div className="mt-4 space-y-3">
        {/* Partner Bubble */}
        <div className="flex items-start gap-2.5">
          <div className="max-w-[90%] rounded-2xl rounded-tl-sm border border-sky-500/30 bg-[#0D1838] px-4 py-3 text-sm text-slate-100">
            <p className="leading-relaxed">{partnerLine}</p>
            <div className="mt-2 flex items-center gap-3 text-[11px]">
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
                onClick={() => {
                  playTapPop();
                  setShowGrammar((v) => !v);
                }}
                className="inline-flex items-center gap-1 font-semibold text-violet-300 hover:text-violet-200 cursor-pointer"
              >
                <Lightbulb className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {lang === 'bn' ? 'কেন এই গ্রামার কাজ করে?' : 'Why this grammar works'}
                </span>
                {showGrammar ? (
                  <ChevronUp className="h-3 w-3" aria-hidden="true" />
                ) : (
                  <ChevronDown className="h-3 w-3" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Expandable Babbel/Busuu Inline Grammar Breakdown */}
        {showGrammar && (
          <div className="rounded-xl border border-violet-500/30 bg-violet-950/30 px-4 py-3 text-xs text-violet-100">
            <div className="font-semibold text-violet-300">
              {lang === 'bn' ? 'কাঠামো ও গ্রামার ব্যাখ্যা' : 'Structure & Grammar Insight'}
            </div>
            <p className="mt-1 leading-relaxed">{grammarHintEn}</p>
            <p className="mt-1 leading-relaxed text-slate-300">{grammarHintBn}</p>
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
