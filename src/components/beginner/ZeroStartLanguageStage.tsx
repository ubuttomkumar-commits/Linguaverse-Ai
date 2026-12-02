import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Coffee,
  Compass,
  Droplets,
  Flame,
  Globe2,
  Hand,
  Heart,
  RotateCcw,
  Users,
  Volume2,
  XCircle,
} from 'lucide-react';
import type { UILanguage } from '../../types/domain';
import {
  MULTI_LANGUAGE_ZERO_TRACKS,
  ZERO_START_NATIVE_OPTIONS,
  buildZeroStartRoundOptions,
  evaluateZeroStartPick,
  getZeroStartTrack,
  type ZeroStartCardItem,
  type ZeroStartNativeLangCode,
  type ZeroStartTargetLangCode,
} from '../../domain/multiLanguageZeroStartEngine';
import {
  playCelebrationFanfare,
  playCorrectChime,
  playRetryThud,
  playTapPop,
} from '../../utils/soundFx';
import { ConfettiBurst } from '../gamification/ConfettiBurst';

interface ZeroStartLanguageStageProps {
  lang: UILanguage;
  initialTargetLang?: string;
  initialNativeLang?: string;
  onPersistLanguagePair?: (targetLang: ZeroStartTargetLangCode, nativeLang: ZeroStartNativeLangCode) => void;
}

function ConceptVisualGlyph({ icon, accent }: { icon: ZeroStartCardItem['visualIcon']; accent: string }) {
  const props = { className: 'h-10 w-10', style: { color: accent }, 'aria-hidden': true as const };
  switch (icon) {
    case 'wave':
      return <Hand {...props} />;
    case 'droplet':
      return <Droplets {...props} />;
    case 'heart':
      return <Heart {...props} />;
    case 'coffee':
      return <Coffee {...props} />;
    case 'compass':
      return <Compass {...props} />;
    case 'users':
      return <Users {...props} />;
  }
}

export function ZeroStartLanguageStage({
  lang,
  initialTargetLang = 'en',
  initialNativeLang = 'bn',
  onPersistLanguagePair,
}: ZeroStartLanguageStageProps) {
  const [targetCode, setTargetCode] = useState<ZeroStartTargetLangCode>(() =>
    getZeroStartTrack(initialTargetLang).code
  );
  const [nativeCode, setNativeCode] = useState<ZeroStartNativeLangCode>(() => {
    const c = initialNativeLang.toLowerCase().slice(0, 2);
    return (['bn', 'en', 'hi', 'ur', 'es'].includes(c) ? c : 'bn') as ZeroStartNativeLangCode;
  });
  const [roundIdx, setRoundIdx] = useState(0);
  const [rate, setRate] = useState<0.75 | 1>(0.85 as 1);
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [combo, setCombo] = useState(0);
  const [sessionXp, setSessionXp] = useState(0);
  const [completedIds, setCompletedIds] = useState<string[]>([]);
  const [showCelebration, setShowCelebration] = useState(false);

  const track = useMemo(() => getZeroStartTrack(targetCode), [targetCode]);
  const card = track.cards[roundIdx] ?? track.cards[0];
  const options = useMemo(() => buildZeroStartRoundOptions(card), [card]);
  const allCleared = completedIds.length >= track.cards.length;

  const speakTarget = (text: string, speed = rate) => {
    playTapPop();
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = track.speechLocale;
      utter.rate = speed;
      window.speechSynthesis.speak(utter);
    } catch {
      // SpeechSynthesis fallback gracefully ignored
    }
  };

  const handleChangeTarget = (code: ZeroStartTargetLangCode) => {
    playTapPop();
    setTargetCode(code);
    setRoundIdx(0);
    setSelectedOption(null);
    setCompletedIds([]);
    setCombo(0);
    setShowCelebration(false);
    onPersistLanguagePair?.(code, nativeCode);
  };

  const handleChangeNative = (code: ZeroStartNativeLangCode) => {
    playTapPop();
    setNativeCode(code);
    onPersistLanguagePair?.(targetCode, code);
  };

  const handlePickOption = (option: string) => {
    setSelectedOption(option);
    const result = evaluateZeroStartPick(card, option);
    if (result.correct) {
      const nextCombo = combo + 1;
      setCombo(nextCombo);
      const multiplier = nextCombo >= 3 ? 2 : 1;
      setSessionXp((prev) => prev + result.comboBonusXp * multiplier);
      playCorrectChime(nextCombo);
      speakTarget(card.targetText, 1.0);
      setCompletedIds((prev) => {
        const next = prev.includes(card.id) ? prev : [...prev, card.id];
        if (next.length >= track.cards.length) {
          setShowCelebration(true);
          playCelebrationFanfare();
        }
        return next;
      });
    } else {
      setCombo(0);
      playRetryThud();
    }
  };

  const handleNextRound = () => {
    playTapPop();
    setSelectedOption(null);
    setRoundIdx((prev) => (prev + 1) % track.cards.length);
  };

  const handleRestart = () => {
    playTapPop();
    setRoundIdx(0);
    setSelectedOption(null);
    setCompletedIds([]);
    setCombo(0);
    setShowCelebration(false);
  };

  const isCorrectSelection = selectedOption !== null && selectedOption === card.targetText;
  const progressPercent = Math.round((completedIds.length / track.cards.length) * 100);

  return (
    <section
      data-testid="zero-start-language-stage"
      aria-label={lang === 'bn' ? 'প্রথম ৬০ সেকেন্ডের মাল্টি-ল্যাঙ্গুয়েজ স্টুডিও' : 'First 60 Seconds Multi-Language Zero-Start Studio'}
      className="lv-glass-stage relative overflow-hidden rounded-2xl p-5 sm:p-6"
    >
      <ConfettiBurst
        active={showCelebration}
        xpLabel={showCelebration ? `+${sessionXp} Sprint XP` : null}
      />

      {/* Top Row: Universal Target & Native Language Picker */}
      <div className="flex flex-col gap-4 border-b border-white/10 pb-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <div className="flex items-center gap-2 text-xs text-sky-300">
            <Globe2 className="h-4 w-4" aria-hidden="true" />
            <span className="font-semibold">
              {lang === 'bn'
                ? 'সর্বজনীন মাল্টি-ল্যাঙ্গুয়েজ জিরো-টু-ফ্লুয়েন্সি'
                : 'Universal Multi-Language Zero-to-Fluency'}
            </span>
          </div>
          <h2 className="mt-1 text-xl font-bold tracking-tight text-white text-balance">
            {(() => {
              const langLabel =
                track.nativeName !== track.englishName
                  ? `${track.englishName} (${track.nativeName})`
                  : track.englishName;
              return lang === 'bn'
                ? `প্রথম ৬০ সেকেন্ডেই ${langLabel} বলুন`
                : `Speak your first ${langLabel} phrases in 60 seconds`;
            })()}
          </h2>
          <p className="mt-1 text-xs text-slate-400">
            {lang === 'bn' ? track.starterHookBn : track.starterHookEn}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-2 rounded-xl border border-slate-800 bg-[#070B14] px-3 py-2 text-xs text-slate-300">
            <span className="text-slate-400 whitespace-nowrap">
              {lang === 'bn' ? 'ব্যাখ্যার ভাষা:' : 'Explain in:'}
            </span>
            <select
              value={nativeCode}
              onChange={(e) => handleChangeNative(e.target.value as ZeroStartNativeLangCode)}
              className="bg-transparent font-semibold text-white focus:outline-none cursor-pointer"
            >
              {ZERO_START_NATIVE_OPTIONS.map((opt) => (
                <option key={opt.code} value={opt.code} className="bg-[#0B1120] text-white">
                  {opt.nativeLabel} ({opt.label})
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      {/* 7-Language Visual Selector Bar */}
      <div className="mt-4 flex flex-wrap gap-2" role="tablist" aria-label="Choose target language">
        {MULTI_LANGUAGE_ZERO_TRACKS.map((item) => {
          const active = item.code === track.code;
          return (
            <button
              key={item.code}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => handleChangeTarget(item.code)}
              className={`lv-tactile-btn inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold whitespace-nowrap cursor-pointer ${
                active
                  ? 'border-sky-400 bg-sky-500/20 text-white shadow-sm'
                  : 'border-slate-800 bg-[#080E22] text-slate-300 hover:border-slate-700 hover:text-white'
              }`}
            >
              <span className="font-mono text-[11px]" style={{ color: item.accentColor }}>
                {item.shortTag}
              </span>
              <span>{item.englishName}</span>
              <span className="text-slate-400">{item.nativeName}</span>
            </button>
          );
        })}
      </div>

      {/* Progress Bar & Live Combo HUD */}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 text-xs text-slate-300">
          <span className="font-mono tabular-nums text-white font-semibold">
            {completedIds.length} / {track.cards.length}{' '}
            {lang === 'bn' ? 'কার্ড সম্পন্ন' : 'Cards Cleared'}
          </span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span className="text-slate-400">{track.scriptFamily}</span>
        </div>
        <div className="flex items-center gap-3 text-xs">
          {combo >= 2 && (
            <span className="inline-flex items-center gap-1 font-mono font-bold text-amber-300 tabular-nums">
              <Flame className="h-3.5 w-3.5" aria-hidden="true" />
              {combo}x Combo
            </span>
          )}
          <span className="font-mono font-semibold text-emerald-300 tabular-nums">
            +{sessionXp} XP
          </span>
        </div>
      </div>
      <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-800/90">
        <div
          className="h-full rounded-full bg-gradient-to-r from-sky-400 via-violet-500 to-emerald-400 transition-all duration-300"
          style={{ width: `${progressPercent}%` }}
        />
      </div>

      {/* Playable Two-Zone Interactive Card Stage */}
      <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left: Visual Picture Card & Native Audio Player */}
        <div className="flex flex-col justify-between rounded-2xl border border-slate-800 bg-[#080F24] p-5 lg:col-span-5">
          <div>
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>{lang === 'bn' ? 'ধাপ ১: শুনুন ও চিনুন' : 'Step 1: Listen & Recognize'}</span>
              <div className="flex items-center gap-1 rounded-lg border border-slate-800 bg-[#060A18] p-0.5">
                <button
                  type="button"
                  onClick={() => setRate(0.75)}
                  className={`rounded-md px-2 py-1 text-[11px] font-semibold cursor-pointer ${
                    rate === 0.75 ? 'bg-sky-600 text-white' : 'text-slate-400'
                  }`}
                >
                  0.75x
                </button>
                <button
                  type="button"
                  onClick={() => setRate(1)}
                  className={`rounded-md px-2 py-1 text-[11px] font-semibold cursor-pointer ${
                    rate === 1 ? 'bg-sky-600 text-white' : 'text-slate-400'
                  }`}
                >
                  1.0x
                </button>
              </div>
            </div>

            <div className="mt-5 flex flex-col items-center rounded-xl border border-slate-800/90 bg-[#0B1430] p-6 text-center">
              <div
                className="flex h-20 w-20 items-center justify-center rounded-2xl border border-white/10"
                style={{ backgroundColor: `${track.accentColor}18` }}
              >
                <ConceptVisualGlyph icon={card.visualIcon} accent={track.accentColor} />
              </div>

              <p className="mt-4 text-base font-bold text-white">
                {nativeCode === 'bn' ? card.meaningBn : card.meaningEn}
              </p>
              <p className="mt-1 text-xs text-slate-400">
                {nativeCode === 'bn' ? card.meaningEn : card.meaningBn}
              </p>
              <p className="mt-3 font-mono text-xs text-sky-300">
                {lang === 'bn' ? 'উচ্চারণ:' : 'Sound cue:'} {card.romanization}
              </p>
              <p className="mt-0.5 font-mono text-[11px] text-slate-500">{card.ipa}</p>
            </div>
          </div>

          <div className="mt-4 flex gap-2">
            <button
              type="button"
              onClick={() => speakTarget(card.targetText, rate)}
              className="lv-tactile-btn lv-portal-btn flex-1 inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold text-white cursor-pointer"
            >
              <Volume2 className="h-4 w-4" aria-hidden="true" />
              <span>
                {lang === 'bn'
                  ? `${track.englishName} অডিও শুনুন`
                  : `Play Native ${track.englishName}`}
              </span>
            </button>
          </div>
        </div>

        {/* Right: Tap-to-Match Playable Round */}
        <div className="flex flex-col justify-between rounded-2xl border border-slate-800 bg-[#080F24] p-5 lg:col-span-7">
          <div>
            <p className="text-xs font-semibold text-slate-300">
              {lang === 'bn'
                ? 'ধাপ ২: ছবির সাথে সঠিক বাক্যটি ট্যাপ করুন'
                : 'Step 2: Tap the matching phrase (no prior script reading needed)'}
            </p>

            <div className="mt-4 space-y-2.5">
              {options.map((option) => {
                const isSelected = selectedOption === option;
                const isRight = option === card.targetText;
                let borderStyle = 'border-slate-800 bg-[#0C1530] text-slate-100 hover:border-sky-500/70';
                if (selectedOption !== null) {
                  if (isSelected && isRight) {
                    borderStyle = 'border-emerald-500 bg-emerald-950/50 text-emerald-100';
                  } else if (isSelected && !isRight) {
                    borderStyle = 'border-rose-500 bg-rose-950/50 text-rose-100';
                  } else if (isRight) {
                    borderStyle = 'border-emerald-500/40 bg-emerald-950/20 text-emerald-200';
                  }
                }
                return (
                  <button
                    key={option}
                    type="button"
                    dir={track.direction}
                    onClick={() => handlePickOption(option)}
                    className={`lv-tactile-btn flex w-full items-center justify-between gap-3 rounded-xl border px-4 py-3.5 text-left text-sm font-semibold cursor-pointer ${borderStyle}`}
                  >
                    <span>{option}</span>
                    {isSelected && isRight && (
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-300 shrink-0">
                        <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                        Correct
                      </span>
                    )}
                    {isSelected && !isRight && (
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-rose-300 shrink-0">
                        <XCircle className="h-4 w-4" aria-hidden="true" />
                        Retry
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {selectedOption && (
              <div
                className={`mt-4 rounded-xl border p-3.5 text-xs ${
                  isCorrectSelection
                    ? 'border-emerald-500/40 bg-emerald-950/30 text-emerald-100'
                    : 'border-amber-500/40 bg-amber-950/30 text-amber-100'
                }`}
              >
                {isCorrectSelection ? (
                  <>
                    <div className="font-semibold text-emerald-300">
                      {lang === 'bn' ? 'দারুণ হয়েছে! বাস্তব উদাহরণ:' : 'Spot-on! Real-life sentence chunk:'}
                    </div>
                    <p className="mt-1 text-sm font-semibold text-white" dir={track.direction}>
                      {card.chunkExample}
                    </p>
                    <p className="mt-1 text-slate-300">
                      {nativeCode === 'bn' ? card.chunkMeaningBn : card.chunkMeaningEn}
                    </p>
                  </>
                ) : (
                  <p>
                    {lang === 'bn'
                      ? `আরেকবার চেষ্টা করুন! অডিও শুনে "${card.romanization}" এর সাথে মেলান।`
                      : `Try again! Replay the audio and match the cue "${card.romanization}".`}
                  </p>
                )}
              </div>
            )}
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-800/90 pt-4">
            <button
              type="button"
              onClick={handleRestart}
              className="lv-tactile-btn inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-[#0A1024] px-3 py-2 text-xs font-semibold text-slate-300 hover:text-white cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{lang === 'bn' ? 'রিসেট' : 'Restart Sprint'}</span>
            </button>

            <div className="flex items-center gap-2">
              {allCleared && (
                <span className="text-xs font-semibold text-emerald-300">
                  {lang === 'bn' ? '৬০ সেকেন্ডের চ্যালেঞ্জ জিতেছেন!' : '60-Second Zero-Start Complete!'}
                </span>
              )}
              <button
                type="button"
                onClick={handleNextRound}
                className="lv-tactile-btn inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-4 py-2 text-xs font-bold text-white hover:bg-sky-500 cursor-pointer"
              >
                <span>
                  {lang === 'bn' ? 'পরবর্তী কার্ড' : 'Next Card'} ({roundIdx + 1}/{track.cards.length})
                </span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
