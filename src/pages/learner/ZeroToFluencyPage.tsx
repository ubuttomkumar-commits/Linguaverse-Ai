import React, { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  CheckCircle2,
  ChevronRight,
  RotateCcw,
  Volume2,
  XCircle,
} from 'lucide-react';
import { LearnerShell } from '../../components/layout/LearnerShell';
import { TprVisualScene } from '../../components/beginner/TprVisualScene';
import { ZeroStartLanguageStage } from '../../components/beginner/ZeroStartLanguageStage';
import { useLanguage } from '../../i18n/LanguageContext';
import { useAuth } from '../../context/AuthContext';
import {
  CONVERSATIONAL_SENTENCE_FRAMES,
  SHADOWING_LISTEN_DRILLS,
  TPR_ACTION_CATALOG,
  assembleSentenceFrame,
  evaluateListenTapChunks,
  evaluateTprSelection,
  getScaffoldVisibility,
  type BilingualScaffoldLevel,
} from '../../domain/zeroToFluencyEngine';

type BeginnerModeTab = 'tpr' | 'frames' | 'shadowing';

export function ZeroToFluencyPage() {
  const { lang } = useLanguage();
  const { profile, updateProfile } = useAuth();
  const [searchParams] = useSearchParams();
  const initialTargetParam = searchParams.get('target') || profile?.targetLanguage || 'en';

  const [activeMode, setActiveMode] = useState<BeginnerModeTab>('tpr');
  const [scaffoldLevel, setScaffoldLevel] = useState<BilingualScaffoldLevel>('full_bangla');
  const [audioRate, setAudioRate] = useState<0.7 | 1>(0.7);

  // Mode 1: Visual-First TPR state
  const [tprIndex, setTprIndex] = useState(0);
  const [tprSelectedPhrase, setTprSelectedPhrase] = useState<string | null>(null);
  const [tprCorrectIds, setTprCorrectIds] = useState<string[]>([]);

  // Mode 2: Chunking & Sentence Frames state
  const [frameIndex, setFrameIndex] = useState(0);
  const [selectedSlotId, setSelectedSlotId] = useState<string>(
    CONVERSATIONAL_SENTENCE_FRAMES[0].slots[0].id
  );

  // Mode 3: Listen-and-Tap Shadowing state
  const [drillIndex, setDrillIndex] = useState(0);
  const [pickedChunks, setPickedChunks] = useState<string[]>([]);
  const [drillChecked, setDrillChecked] = useState<boolean>(false);

  const scaffold = useMemo(() => getScaffoldVisibility(scaffoldLevel), [scaffoldLevel]);
  const activeTpr = TPR_ACTION_CATALOG[tprIndex];
  const activeFrame = CONVERSATIONAL_SENTENCE_FRAMES[frameIndex];
  const activeDrill = SHADOWING_LISTEN_DRILLS[drillIndex];

  const tprOptions = useMemo(() => {
    // Deterministic order per item so buttons don't jump on re-render
    const raw = [activeTpr.englishPhrase, ...activeTpr.distractorPhrases];
    return raw.sort((a, b) => a.localeCompare(b));
  }, [activeTpr]);

  const builtFrame = useMemo(
    () => assembleSentenceFrame(activeFrame, selectedSlotId),
    [activeFrame, selectedSlotId]
  );

  const drillPool = useMemo(() => {
    return [...activeDrill.chunks, activeDrill.distractorChunk].sort((a, b) =>
      a.localeCompare(b)
    );
  }, [activeDrill]);

  const speakPhrase = (text: string, rateOverride?: number) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = 'en-US';
      utter.rate = rateOverride ?? audioRate;
      window.speechSynthesis.speak(utter);
    } catch {
      // Ignore in browsers without speech synthesis
    }
  };

  const tprEvaluation = tprSelectedPhrase
    ? evaluateTprSelection(activeTpr, tprSelectedPhrase)
    : null;

  const drillEvaluation = drillChecked
    ? evaluateListenTapChunks(activeDrill, pickedChunks)
    : null;

  const handleSelectTprOption = (option: string) => {
    setTprSelectedPhrase(option);
    const result = evaluateTprSelection(activeTpr, option);
    if (result.correct) {
      speakPhrase(activeTpr.englishPhrase);
      setTprCorrectIds((prev) => (prev.includes(activeTpr.id) ? prev : [...prev, activeTpr.id]));
    }
  };

  const handleSwitchFrame = (nextIdx: number) => {
    setFrameIndex(nextIdx);
    setSelectedSlotId(CONVERSATIONAL_SENTENCE_FRAMES[nextIdx].slots[0].id);
  };

  const handleToggleChunk = (chunk: string) => {
    setDrillChecked(false);
    setPickedChunks((prev) =>
      prev.includes(chunk) ? prev.filter((c) => c !== chunk) : [...prev, chunk]
    );
  };

  return (
    <LearnerShell
      title={lang === 'bn' ? 'বিগিনার স্টুডিও' : 'Beginner Studio'}
      subtitle={
        lang === 'bn'
          ? 'ইংরেজি পড়া কম জানলেও ছবি, অডিও, বাংলা উচ্চারণ এবং সহজ বাক্য কাঠামোর মাধ্যমে প্রথম দিন থেকেই কথা বলুন।'
          : 'Zero-to-Fluency track: start speaking from day one with Visual-First TPR, conversational frames, slow audio, and gradual Bangla fade.'
      }
    >
      <div className="space-y-6">
        {/* Universal Multi-Language Playable First 60 Seconds Zero-Start Stage */}
        <ZeroStartLanguageStage
          lang={lang}
          initialTargetLang={initialTargetParam}
          initialNativeLang={profile?.nativeLanguage || (lang === 'bn' ? 'bn' : 'en')}
          onPersistLanguagePair={(targetLang, nativeLang) => {
            void updateProfile({ targetLanguage: targetLang, nativeLanguage: nativeLang });
          }}
        />

        {/* Mode Switcher + Bilingual Scaffolding Fade Control */}
        <section className="lv-portal-panel rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4">
          <div
            role="tablist"
            aria-label="Beginner learning modes"
            className="flex flex-wrap items-center gap-1 rounded-xl border border-slate-800 bg-[#070E26] p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeMode === 'tpr'}
              onClick={() => setActiveMode('tpr')}
              className={`rounded-lg px-3.5 py-2 text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                activeMode === 'tpr'
                  ? 'bg-[#1D4ED8] text-white'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              {lang === 'bn' ? '১. ছবি ও অ্যাকশন (TPR)' : '1. Visual TPR'}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeMode === 'frames'}
              onClick={() => setActiveMode('frames')}
              className={`rounded-lg px-3.5 py-2 text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                activeMode === 'frames'
                  ? 'bg-[#1D4ED8] text-white'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              {lang === 'bn' ? '২. বাক্য কাঠামো (Frames)' : '2. Sentence Frames'}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeMode === 'shadowing'}
              onClick={() => setActiveMode('shadowing')}
              className={`rounded-lg px-3.5 py-2 text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                activeMode === 'shadowing'
                  ? 'bg-[#1D4ED8] text-white'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              {lang === 'bn' ? '৩. শুনুন ও সাজান (Shadowing)' : '3. Listen & Shadow'}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-3 w-full xl:w-auto">
            <div className="flex flex-wrap items-center gap-2 max-w-full">
              <span className="text-xs text-slate-400 whitespace-nowrap">
                {lang === 'bn' ? 'বাংলা সহায়তা:' : 'Bangla Support:'}
              </span>
              <div
                role="group"
                aria-label="Bilingual scaffolding fade level"
                className="flex flex-wrap items-center gap-1 rounded-xl border border-slate-800 bg-[#070E26] p-1 max-w-full"
              >
                {(
                  [
                    { id: 'full_bangla', en: 'Full Bangla', bn: 'পূর্ণ বাংলা' },
                    { id: 'guided_hints', en: 'Pronunciation', bn: 'শুধু উচ্চারণ' },
                    { id: 'english_immersion', en: 'English Only', bn: 'ইংরেজি' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setScaffoldLevel(opt.id)}
                    className={`rounded-lg px-2.5 py-1.5 text-xs font-medium whitespace-nowrap cursor-pointer ${
                      scaffoldLevel === opt.id
                        ? 'bg-cyan-500/25 text-cyan-200'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {lang === 'bn' ? opt.bn : opt.en}
                  </button>
                ))}
              </div>
            </div>

            <div
              role="group"
              aria-label="Audio speed"
              className="inline-flex items-center gap-1 rounded-xl border border-slate-800 bg-[#070E26] p-1"
            >
              <button
                type="button"
                onClick={() => setAudioRate(0.7)}
                className={`rounded-lg px-2.5 py-1.5 text-xs font-medium whitespace-nowrap cursor-pointer ${
                  audioRate === 0.7 ? 'bg-[#1D4ED8] text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                0.7x
              </button>
              <button
                type="button"
                onClick={() => setAudioRate(1)}
                className={`rounded-lg px-2.5 py-1.5 text-xs font-medium whitespace-nowrap cursor-pointer ${
                  audioRate === 1 ? 'bg-[#1D4ED8] text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                1.0x
              </button>
            </div>
          </div>
        </section>

        {/* MODE 1: VISUAL-FIRST & TOTAL PHYSICAL RESPONSE (TPR) */}
        {activeMode === 'tpr' && (
          <section className="grid gap-6 lg:grid-cols-12 items-start">
            <div className="lv-portal-panel rounded-2xl p-6 lg:col-span-8 space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
                <div>
                  <p className="text-xs text-slate-400 tabular-nums">
                    {lang === 'bn'
                      ? `অ্যাকশন কার্ড ${tprIndex + 1} / ${TPR_ACTION_CATALOG.length} · সঠিক ${tprCorrectIds.length}`
                      : `Action Card ${tprIndex + 1} of ${TPR_ACTION_CATALOG.length} · ${tprCorrectIds.length} matched`}
                  </p>
                  <h2 className="mt-1 font-portal text-lg font-bold text-white">
                    {lang === 'bn'
                      ? 'ছবি দেখুন, অডিও শুনুন এবং সঠিক ইংরেজি বাক্যটি বেছে নিন'
                      : 'Look at the scene, listen slowly, and tap the matching spoken phrase'}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => speakPhrase(activeTpr.englishPhrase)}
                  className="lv-portal-btn inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold text-white whitespace-nowrap cursor-pointer"
                >
                  <Volume2 className="h-4 w-4" aria-hidden="true" />
                  <span>{lang === 'bn' ? 'ধীরে শুনুন' : `Play Audio (${audioRate}x)`}</span>
                </button>
              </div>

              <div className="flex flex-col sm:flex-row items-center gap-6 rounded-2xl border border-slate-800 bg-[#070E24] p-6">
                <TprVisualScene
                  visualKey={activeTpr.visualKey}
                  size="lg"
                  label={activeTpr.englishPhrase}
                />
                <div className="space-y-2 text-center sm:text-left">
                  <p className="text-xs font-medium text-cyan-300">
                    {lang === 'bn' ? 'শারীরিক ভঙ্গি (TPR নির্দেশনা)' : 'Action Cue (Total Physical Response)'}
                  </p>
                  <p className="text-sm text-slate-200 leading-relaxed">
                    {lang === 'bn' ? activeTpr.tprCueBn : activeTpr.tprCueEn}
                  </p>
                  {scaffold.showBanglaTranslation && (
                    <p className="text-base font-semibold text-white pt-1">
                      {activeTpr.banglaMeaning}
                    </p>
                  )}
                  {scaffold.showBanglaPronunciation && (
                    <p className="text-sm text-amber-200">
                      {lang === 'bn' ? 'উচ্চারণ:' : 'Bangla Sound Guide:'}{' '}
                      {activeTpr.banglaPronunciation}
                    </p>
                  )}
                  {scaffold.showPhoneticIpa && (
                    <p className="font-mono text-xs text-slate-400">{activeTpr.phonetic}</p>
                  )}
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                {tprOptions.map((option) => {
                  const isPicked = tprSelectedPhrase === option;
                  const isCorrectOption = option === activeTpr.englishPhrase;
                  let btnStyle =
                    'border-slate-700 bg-[#091331] text-slate-100 hover:border-cyan-400/60';
                  if (isPicked && tprEvaluation?.correct) {
                    btnStyle = 'border-emerald-400 bg-emerald-500/20 text-emerald-100';
                  } else if (isPicked && !tprEvaluation?.correct) {
                    btnStyle = 'border-rose-400 bg-rose-500/20 text-rose-100';
                  } else if (tprSelectedPhrase && isCorrectOption) {
                    btnStyle = 'border-emerald-400/60 bg-emerald-500/10 text-emerald-200';
                  }

                  return (
                    <button
                      key={option}
                      type="button"
                      onClick={() => handleSelectTprOption(option)}
                      className={`rounded-xl border p-4 text-left text-sm font-semibold transition-colors cursor-pointer ${btnStyle}`}
                    >
                      {option}
                    </button>
                  );
                })}
              </div>

              {tprEvaluation && (
                <div
                  role="status"
                  className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4 ${
                    tprEvaluation.correct
                      ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
                      : 'border-amber-500/40 bg-amber-500/10 text-amber-200'
                  }`}
                >
                  <div className="flex items-center gap-2 text-xs font-medium">
                    {tprEvaluation.correct ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                    ) : (
                      <XCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                    )}
                    <span>
                      {tprEvaluation.correct
                        ? lang === 'bn'
                          ? `চমৎকার! "${activeTpr.englishPhrase}" — জোরে একবার বলুন।`
                          : `Matched! Say "${activeTpr.englishPhrase}" aloud with the gesture.`
                        : lang === 'bn'
                          ? `সঠিক বাক্যটি হলো: "${tprEvaluation.expectedPhrase}"। আবার শুনে চেষ্টা করুন।`
                          : `Target phrase: "${tprEvaluation.expectedPhrase}". Listen again and repeat aloud.`}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setTprSelectedPhrase(null);
                      setTprIndex((prev) => (prev + 1) % TPR_ACTION_CATALOG.length);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#1D4ED8] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#2563EB] whitespace-nowrap cursor-pointer"
                  >
                    <span>{lang === 'bn' ? 'পরবর্তী কার্ড' : 'Next Action'}</span>
                    <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              )}
            </div>

            {/* Quick Card Navigator */}
            <aside className="lv-portal-panel rounded-2xl p-5 lg:col-span-4 space-y-3">
              <h3 className="font-portal text-sm font-bold text-white">
                {lang === 'bn' ? 'ভিজ্যুয়াল অ্যাকশন তালিকা' : 'Visual Action Deck'}
              </h3>
              <div className="space-y-2">
                {TPR_ACTION_CATALOG.map((item, idx) => {
                  const matched = tprCorrectIds.includes(item.id);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setTprIndex(idx);
                        setTprSelectedPhrase(null);
                      }}
                      className={`flex w-full items-center gap-3 rounded-xl border p-2.5 text-left transition-colors cursor-pointer ${
                        idx === tprIndex
                          ? 'border-cyan-400/60 bg-[#0F1E4A]'
                          : 'border-slate-800 bg-[#070E24] hover:border-slate-700'
                      }`}
                    >
                      <TprVisualScene visualKey={item.visualKey} size="sm" label={item.englishPhrase} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-semibold text-white">
                          {item.englishPhrase}
                        </p>
                        <p className="truncate text-xs text-slate-400">
                          {matched
                            ? lang === 'bn'
                              ? 'সম্পন্ন'
                              : 'Matched'
                            : lang === 'bn'
                              ? 'অনুশীলন বাকি'
                              : 'Ready to practice'}
                        </p>
                      </div>
                      {matched && (
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
                      )}
                    </button>
                  );
                })}
              </div>
            </aside>
          </section>
        )}

        {/* MODE 2: CHUNKING & CONVERSATIONAL SENTENCE FRAMES */}
        {activeMode === 'frames' && (
          <section className="grid gap-6 lg:grid-cols-12 items-start">
            <div className="lv-portal-panel rounded-2xl p-6 lg:col-span-8 space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
                <div>
                  <p className="text-xs text-slate-400">
                    {lang === 'bn' ? activeFrame.situationBn : activeFrame.situationEn}
                  </p>
                  <h2 className="mt-1 font-portal text-xl font-bold text-white">
                    {lang === 'bn' ? activeFrame.titleBn : activeFrame.titleEn}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => speakPhrase(builtFrame.english)}
                  className="lv-portal-btn inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold text-white whitespace-nowrap cursor-pointer"
                >
                  <Volume2 className="h-4 w-4" aria-hidden="true" />
                  <span>{lang === 'bn' ? 'পূর্ণ বাক্য শুনুন' : 'Speak Full Sentence'}</span>
                </button>
              </div>

              {/* Live Assembled Sentence Display */}
              <div className="rounded-2xl border border-cyan-400/40 bg-[#081538] p-6 space-y-3">
                <p className="text-xs font-medium text-cyan-300">
                  {lang === 'bn' ? 'আপনার তৈরি বাক্য' : 'Your Ready-to-Speak Sentence'}
                </p>
                <p className="font-portal text-2xl font-bold text-white leading-snug">
                  {builtFrame.english}
                </p>
                {scaffold.showBanglaPronunciation && (
                  <p className="text-sm font-medium text-amber-200">
                    {lang === 'bn' ? 'বাংলায় উচ্চারণ:' : 'Say it like:'}{' '}
                    {builtFrame.banglaPronunciation}
                  </p>
                )}
                {scaffold.showBanglaTranslation && (
                  <p className="text-sm text-slate-300">{builtFrame.bangla}</p>
                )}
              </div>

              {/* Visual Slot Tiles */}
              <div>
                <p className="mb-3 text-xs font-medium text-slate-300">
                  {lang === 'bn'
                    ? 'নতুন বাক্য তৈরি করতে নিচের যেকোনো অংশে ট্যাপ করুন:'
                    : 'Tap any visual building block to swap the sentence slot:'}
                </p>
                <div className="grid gap-3 sm:grid-cols-3">
                  {activeFrame.slots.map((slot) => {
                    const isSelected = slot.id === selectedSlotId;
                    return (
                      <button
                        key={slot.id}
                        type="button"
                        onClick={() => {
                          setSelectedSlotId(slot.id);
                          const preview = assembleSentenceFrame(activeFrame, slot.id);
                          speakPhrase(preview.english);
                        }}
                        className={`flex items-center gap-3 rounded-xl border p-3.5 text-left transition-colors cursor-pointer ${
                          isSelected
                            ? 'border-cyan-400 bg-[#102459]'
                            : 'border-slate-800 bg-[#070E24] hover:border-slate-700'
                        }`}
                      >
                        <TprVisualScene
                          visualKey={slot.visualKey}
                          size="sm"
                          label={slot.englishText}
                        />
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-white">{slot.englishText}</p>
                          {scaffold.showBanglaTranslation && (
                            <p className="mt-0.5 text-xs text-slate-400">{slot.banglaMeaning}</p>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <aside className="lv-portal-panel rounded-2xl p-5 lg:col-span-4 space-y-3">
              <h3 className="font-portal text-sm font-bold text-white">
                {lang === 'bn' ? 'দৈনন্দিন বাক্য কাঠামো' : 'Survival Sentence Frames'}
              </h3>
              <div className="space-y-2">
                {CONVERSATIONAL_SENTENCE_FRAMES.map((frame, idx) => (
                  <button
                    key={frame.id}
                    type="button"
                    onClick={() => handleSwitchFrame(idx)}
                    className={`w-full rounded-xl border p-3.5 text-left transition-colors cursor-pointer ${
                      idx === frameIndex
                        ? 'border-cyan-400/60 bg-[#0F1E4A]'
                        : 'border-slate-800 bg-[#070E24] hover:border-slate-700'
                    }`}
                  >
                    <p className="text-sm font-semibold text-white">{frame.titleEn}</p>
                    <p className="mt-1 text-xs text-slate-400">
                      {lang === 'bn' ? frame.titleBn : frame.situationEn}
                    </p>
                  </button>
                ))}
              </div>
            </aside>
          </section>
        )}

        {/* MODE 3: LISTEN-AND-TAP & SHADOWING */}
        {activeMode === 'shadowing' && (
          <section className="lv-portal-panel rounded-2xl p-6 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
              <div>
                <p className="text-xs text-slate-400 tabular-nums">
                  {lang === 'bn'
                    ? `লিসেন ও শ্যাডোয়িং ড্রিল ${drillIndex + 1} / ${SHADOWING_LISTEN_DRILLS.length}`
                    : `Listen & Shadow Drill ${drillIndex + 1} of ${SHADOWING_LISTEN_DRILLS.length}`}
                </p>
                <h2 className="mt-1 font-portal text-lg font-bold text-white">
                  {lang === 'bn'
                    ? 'অডিওটি শুনে সঠিক ক্রমে বাক্যাংশগুলো ট্যাপ করুন এবং সাথে সাথে বলুন'
                    : 'Listen slowly, tap the spoken chunks in order, then shadow aloud'}
                </h2>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => speakPhrase(activeDrill.englishSentence, 0.7)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-[#0A1330] px-3.5 py-2 text-xs font-semibold text-slate-200 hover:border-cyan-400/50 whitespace-nowrap cursor-pointer"
                >
                  <Volume2 className="h-3.5 w-3.5 text-cyan-300" aria-hidden="true" />
                  <span>{lang === 'bn' ? '০.৭x ধীরে' : '0.7x Slow'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => speakPhrase(activeDrill.englishSentence, 1.0)}
                  className="lv-portal-btn inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-white whitespace-nowrap cursor-pointer"
                >
                  <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{lang === 'bn' ? '১.০x স্বাভাবিক' : '1.0x Natural'}</span>
                </button>
              </div>
            </div>

            <div className="rounded-xl border border-slate-800 bg-[#070E24] p-4 space-y-2">
              {scaffold.showBanglaTranslation && (
                <p className="text-sm font-medium text-white">{activeDrill.banglaMeaning}</p>
              )}
              {scaffold.showBanglaPronunciation && (
                <p className="text-sm text-amber-200">{activeDrill.banglaPronunciation}</p>
              )}
              {scaffold.showPhoneticIpa && (
                <p className="font-mono text-xs text-slate-400">{activeDrill.phonetic}</p>
              )}
              {!scaffold.showBanglaTranslation && !scaffold.showBanglaPronunciation && (
                <p className="text-xs text-slate-400">
                  {lang === 'bn'
                    ? 'ইংরেজি ইমার্সন মোড চালু — শুধু শুনে বাক্য সাজান।'
                    : 'English Immersion active — assemble the sentence purely by listening.'}
                </p>
              )}
            </div>

            {/* Assembled Output Strip */}
            <div className="rounded-xl border border-dashed border-slate-700 bg-[#060C20] p-4 min-h-16 flex flex-wrap items-center gap-2">
              {pickedChunks.length === 0 ? (
                <span className="text-xs text-slate-500">
                  {lang === 'bn'
                    ? 'নিচের বাক্যাংশগুলোতে ট্যাপ করে বাক্য তৈরি করুন...'
                    : 'Tap the chunks below in spoken order...'}
                </span>
              ) : (
                pickedChunks.map((chunk) => (
                  <button
                    key={chunk}
                    type="button"
                    onClick={() => handleToggleChunk(chunk)}
                    className="rounded-lg border border-cyan-400/50 bg-cyan-500/15 px-3 py-1.5 text-sm font-semibold text-cyan-100 cursor-pointer"
                  >
                    {chunk}
                  </button>
                ))
              )}
            </div>

            {/* Clickable Chunk Bank */}
            <div className="flex flex-wrap gap-2">
              {drillPool.map((chunk) => {
                const used = pickedChunks.includes(chunk);
                return (
                  <button
                    key={chunk}
                    type="button"
                    disabled={used}
                    onClick={() => handleToggleChunk(chunk)}
                    className={`rounded-xl border px-4 py-2 text-sm font-medium transition-colors cursor-pointer ${
                      used
                        ? 'border-slate-800 bg-slate-900/50 text-slate-600 cursor-not-allowed'
                        : 'border-slate-700 bg-[#0B1636] text-white hover:border-cyan-400/60'
                    }`}
                  >
                    {chunk}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setDrillChecked(true)}
                  disabled={pickedChunks.length === 0}
                  className="lv-portal-btn rounded-xl px-4 py-2 text-xs font-semibold text-white disabled:opacity-50 cursor-pointer"
                >
                  {lang === 'bn' ? 'যাচাই করুন' : 'Check Sentence'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPickedChunks([]);
                    setDrillChecked(false);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 px-3 py-2 text-xs font-medium text-slate-300 hover:text-white cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{lang === 'bn' ? 'রিসেট' : 'Reset'}</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  setDrillIndex((prev) => (prev + 1) % SHADOWING_LISTEN_DRILLS.length);
                  setPickedChunks([]);
                  setDrillChecked(false);
                }}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-700 bg-[#0A1330] px-3.5 py-2 text-xs font-semibold text-slate-200 hover:border-cyan-400/50 cursor-pointer"
              >
                <span>{lang === 'bn' ? 'পরবর্তী ড্রিল' : 'Next Drill'}</span>
                <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>

            {drillEvaluation && (
              <div
                role="status"
                className={`rounded-xl border p-4 text-xs flex items-center gap-2 ${
                  drillEvaluation.correct
                    ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
                    : 'border-amber-500/40 bg-amber-500/10 text-amber-200'
                }`}
              >
                {drillEvaluation.correct ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                ) : (
                  <XCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                )}
                <span>
                  {drillEvaluation.correct
                    ? lang === 'bn'
                      ? `সঠিক! "${drillEvaluation.expectedSentence}" — এখন অডিও চালিয়ে সাথে সাথে ২ বার বলুন।`
                      : `Correct! "${drillEvaluation.expectedSentence}" — play audio at 1.0x and shadow aloud twice.`
                    : lang === 'bn'
                      ? `সঠিক ক্রম: "${drillEvaluation.expectedSentence}"। রিসেট করে আবার চেষ্টা করুন।`
                      : `Expected order: "${drillEvaluation.expectedSentence}". Reset and try again.`}
                </span>
              </div>
            )}
          </section>
        )}
      </div>
    </LearnerShell>
  );
}
