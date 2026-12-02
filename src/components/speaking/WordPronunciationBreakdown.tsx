import React, { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Play, Volume2, XCircle } from 'lucide-react';
import type { UILanguage } from '../../types/domain';
import { playTapPop } from '../../utils/soundFx';

interface WordPronunciationBreakdownProps {
  lang: UILanguage;
  learnerTranscript: string;
  referenceSentence: string;
  learnerAudioUrl?: string | null;
}

type WordClarityStatus = 'clear' | 'stress' | 'retry';

interface WordTokenReview {
  word: string;
  status: WordClarityStatus;
  tipEn: string;
  tipBn: string;
}

function normalizeToken(w: string): string {
  return w.toLowerCase().replace(/[^a-z0-9']/g, '');
}

export function WordPronunciationBreakdown({
  lang,
  learnerTranscript,
  referenceSentence,
  learnerAudioUrl,
}: WordPronunciationBreakdownProps) {
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [playingNative, setPlayingNative] = useState(false);

  const tokens = useMemo<WordTokenReview[]>(() => {
    const refWords = referenceSentence.trim().split(/\s+/).filter(Boolean);
    const spokenSet = new Set(
      learnerTranscript
        .trim()
        .split(/\s+/)
        .map(normalizeToken)
        .filter(Boolean)
    );

    return refWords.map((raw) => {
      const clean = normalizeToken(raw);
      if (!clean) {
        return { word: raw, status: 'clear', tipEn: 'Clear word.', tipBn: 'স্পষ্ট শব্দ।' };
      }
      if (spokenSet.has(clean)) {
        // Long multi-syllable words get gentle stress coaching rather than penalizing accent
        if (clean.length >= 9) {
          return {
            word: raw,
            status: 'stress',
            tipEn: 'Recognized clearly — keep primary syllable stress steady at a natural pace.',
            tipBn: 'শব্দটি সঠিকভাবে ধরা পড়েছে — স্বাভাবিক গতিতে মূল সিলেবলে জোর দিন।',
          };
        }
        return {
          word: raw,
          status: 'clear',
          tipEn: 'Clear & intelligible delivery.',
          tipBn: 'পরিষ্কার ও স্পষ্ট উচ্চারণ।',
        };
      }
      // Partial stem match -> stress/clarity hint
      const stemMatch = Array.from(spokenSet).some(
        (s) => s.length >= 3 && (s.startsWith(clean.slice(0, 3)) || clean.startsWith(s.slice(0, 3)))
      );
      if (stemMatch) {
        return {
          word: raw,
          status: 'stress',
          tipEn: 'Close match — articulate the ending consonant clearly without rushing.',
          tipBn: 'কাছাকাছি হয়েছে — শব্দের শেষ অক্ষরটি একটু ধীরে ও স্পষ্টভাবে বলুন।',
        };
      }
      return {
        word: raw,
        status: 'retry',
        tipEn: 'Missed or substituted — tap "Native Reference" and repeat this phrase slowly.',
        tipBn: 'বাদ পড়েছে বা ভিন্ন শব্দ এসেছে — নেটিভ অডিও শুনে ধীরে পুনরাবৃত্তি করুন।',
      };
    });
  }, [learnerTranscript, referenceSentence]);

  const speakReference = (text: string, rate = 0.92) => {
    playTapPop();
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = 'en-US';
      utter.rate = rate;
      utter.onstart = () => setPlayingNative(true);
      utter.onend = () => setPlayingNative(false);
      utter.onerror = () => setPlayingNative(false);
      window.speechSynthesis.speak(utter);
    } catch {
      setPlayingNative(false);
    }
  };

  if (tokens.length === 0) return null;

  const selected = selectedIdx !== null ? tokens[selectedIdx] : null;
  const clearCount = tokens.filter((t) => t.status === 'clear').length;
  const clarityRatio = Math.round((clearCount / tokens.length) * 100);

  return (
    <div className="rounded-2xl border border-slate-800 bg-[#081026] p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 pb-3">
        <div>
          <h4 className="text-sm font-bold text-white">
            {lang === 'bn'
              ? 'শব্দভিত্তিক স্পষ্টতা বিশ্লেষণ (অ্যাকসেন্ট-বান্ধব)'
              : 'Word-by-Word Clarity Breakdown (Accent-Fair)'}
          </h4>
          <p className="mt-0.5 text-xs text-slate-400">
            {lang === 'bn'
              ? 'যেকোনো শব্দে ট্যাপ করে উচ্চারণ টিপস দেখুন ও অডিও শুনুন।'
              : 'Tap any word to hear it slowly and inspect syllable/ending clarity tips.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => speakReference(referenceSentence, 0.88)}
            className="lv-tactile-btn inline-flex items-center gap-1.5 rounded-lg border border-sky-500/50 bg-sky-500/15 px-3 py-1.5 text-xs font-semibold text-sky-200 hover:bg-sky-500/25 cursor-pointer"
          >
            <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {playingNative
                ? lang === 'bn'
                  ? 'বাজছে...'
                  : 'Playing...'
                : lang === 'bn'
                  ? 'নেটিভ রেফারেন্স'
                  : 'Native Reference'}
            </span>
          </button>

          {learnerAudioUrl && (
            <button
              type="button"
              onClick={() => {
                playTapPop();
                const audio = new Audio(learnerAudioUrl);
                void audio.play().catch(() => {});
              }}
              className="lv-tactile-btn inline-flex items-center gap-1.5 rounded-lg border border-violet-500/50 bg-violet-500/15 px-3 py-1.5 text-xs font-semibold text-violet-200 hover:bg-violet-500/25 cursor-pointer"
            >
              <Play className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{lang === 'bn' ? 'আপনার ভয়েস শুনুন' : 'Your Voice'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Non-Hue-Only Legend + Score */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1 text-emerald-300">
            <CheckCircle2 className="h-3 w-3" aria-hidden="true" /> Clear
          </span>
          <span className="inline-flex items-center gap-1 text-amber-300">
            <AlertTriangle className="h-3 w-3" aria-hidden="true" /> Stress / Ending
          </span>
          <span className="inline-flex items-center gap-1 text-rose-300">
            <XCircle className="h-3 w-3" aria-hidden="true" /> Needs Retry
          </span>
        </div>
        <span className="font-mono font-semibold text-slate-200 tabular-nums">
          {clarityRatio}% {lang === 'bn' ? 'শব্দ স্পষ্ট' : 'word match'}
        </span>
      </div>

      {/* Interactive Clickable Word Chips */}
      <div className="mt-3 flex flex-wrap gap-2">
        {tokens.map((tok, idx) => {
          const active = selectedIdx === idx;
          const styleMap: Record<WordClarityStatus, string> = {
            clear: 'border-emerald-500/40 bg-emerald-950/35 text-emerald-200 hover:border-emerald-400',
            stress: 'border-amber-500/50 bg-amber-950/40 text-amber-200 hover:border-amber-400',
            retry: 'border-rose-500/50 bg-rose-950/40 text-rose-200 hover:border-rose-400',
          };
          return (
            <button
              key={`${tok.word}-${idx}`}
              type="button"
              onClick={() => {
                setSelectedIdx(idx);
                speakReference(tok.word, 0.78);
              }}
              className={`lv-tactile-btn inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold cursor-pointer ${styleMap[tok.status]} ${
                active ? 'ring-2 ring-sky-400' : ''
              }`}
            >
              <span>{tok.word}</span>
            </button>
          );
        })}
      </div>

      {selected && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-[#060B1A] px-3.5 py-2.5 text-xs">
          <div>
            <span className="font-bold text-white">{selected.word}: </span>
            <span className="text-slate-300">
              {lang === 'bn' ? selected.tipBn : selected.tipEn}
            </span>
          </div>
          <button
            type="button"
            onClick={() => speakReference(selected.word, 0.7)}
            className="inline-flex items-center gap-1 font-semibold text-sky-300 hover:text-sky-200 cursor-pointer whitespace-nowrap"
          >
            <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>0.7x</span>
          </button>
        </div>
      )}
    </div>
  );
}
