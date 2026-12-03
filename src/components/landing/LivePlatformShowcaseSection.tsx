import { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  Gamepad2,
  Globe2,
  GraduationCap,
  RefreshCw,
  Volume2,
} from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';
import { useAuth } from '../../context/AuthContext';
import { resolveLandingRoutes } from '../../domain/suppliedLandingCopy';
import type { LivePlatformShowcasePayload } from '../../domain/liveShowcaseEngine';
import { RevealSection } from './RevealSection';

interface LivePlatformShowcaseSectionProps {
  showcase: LivePlatformShowcasePayload;
}

const SCENARIO_LABELS: Record<string, { en: string; bn: string }> = {
  street_food: { en: 'Street Food', bn: 'স্ট্রিট ফুড' },
  travel_surprise: { en: 'Travel Scenario', bn: 'ভ্রমণ পরিস্থিতি' },
  remote_work: { en: 'Remote Work', bn: 'রিমোট ওয়ার্ক' },
  job_interview: { en: 'Job Interview', bn: 'চাকরির ইন্টারভিউ' },
  cafe_social: { en: 'Cafe & Social', bn: 'ক্যাফে ও আড্ডা' },
  movie_idiom: { en: 'Trending Idiom', bn: 'জনপ্রিয় ইডিয়ম' },
  negotiation: { en: 'Negotiation', bn: 'সমঝোতা ও আলোচনা' },
  everyday_life: { en: 'Everyday Life', bn: 'দৈনন্দিন জীবন' },
};

export function LivePlatformShowcaseSection({
  showcase,
}: LivePlatformShowcaseSectionProps) {
  const { lang } = useLanguage();
  const { user, profile } = useAuth();
  const routes = resolveLandingRoutes(user, profile);

  const [sentenceIdx, setSentenceIdx] = useState(0);
  const [wordIdx, setWordIdx] = useState(0);
  const [speakingKey, setSpeakingKey] = useState<'sentence' | 'word' | null>(null);

  const sentenceBatch =
    showcase.freshSentenceBatch.length > 0
      ? showcase.freshSentenceBatch
      : [showcase.sentenceOfTheDay];
  const activeSentence = sentenceBatch[sentenceIdx % sentenceBatch.length] ?? showcase.sentenceOfTheDay;

  const wordDeck =
    showcase.rotatingWordDeck.length > 0
      ? showcase.rotatingWordDeck
      : [showcase.wordOfTheMoment];
  const activeWord = wordDeck[wordIdx % wordDeck.length] ?? showcase.wordOfTheMoment;

  const speakText = useCallback((text: string, key: 'sentence' | 'word') => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = 'en-US';
      utterance.rate = 0.94;
      utterance.onend = () => setSpeakingKey(null);
      utterance.onerror = () => setSpeakingKey(null);
      setSpeakingKey(key);
      window.speechSynthesis.speak(utterance);
    } catch {
      setSpeakingKey(null);
    }
  }, []);

  const { verifiedCounts } = showcase;

  const metrics = [
    {
      id: 'languages',
      icon: Globe2,
      value: verifiedCounts.supportedTargetLanguages,
      labelEn: 'Supported Languages',
      labelBn: 'সাপোর্টেড ভাষা',
      subEn: showcase.supportedLanguageCodes.join(' · '),
      subBn: showcase.supportedLanguageCodes.join(' · '),
      accent: 'text-[#38bdf8]',
    },
    {
      id: 'lessons',
      icon: GraduationCap,
      value: verifiedCounts.verifiedLessons,
      labelEn: 'Verified Curriculum Lessons',
      labelBn: 'যাচাইকৃত পাঠ্যক্রম লেসন',
      subEn: `${verifiedCounts.structuredCourses} structured CEFR tracks`,
      subBn: `${verifiedCounts.structuredCourses}টি CEFR কোর্স ট্র্যাক`,
      accent: 'text-[#a78bfa]',
    },
    {
      id: 'games',
      icon: Gamepad2,
      value: verifiedCounts.playableGames,
      labelEn: 'Interactive Learning Games',
      labelBn: 'ইন্টারঅ্যাক্টিভ লার্নিং গেম',
      subEn: 'Auto-fresh rounds · Combo XP',
      subBn: 'প্রতিদিন নতুন রাউন্ড · কম্বো XP',
      accent: 'text-[#34d399]',
    },
    {
      id: 'stories',
      icon: BookOpen,
      value: verifiedCounts.readingStories,
      labelEn: 'Immersion Stories & Drops',
      labelBn: 'ইমার্শন স্টোরি ও ডেইলি ড্রপ',
      subEn:
        verifiedCounts.autoFreshPipelineDrops > 0
          ? `${verifiedCounts.autoFreshPipelineDrops} live D1 pipeline drops`
          : 'Daily auto-refreshing library',
      subBn:
        verifiedCounts.autoFreshPipelineDrops > 0
          ? `${verifiedCounts.autoFreshPipelineDrops}টি লাইভ D1 ড্রপ`
          : 'প্রতিদিন স্বয়ংক্রিয় নতুন গল্প',
      accent: 'text-[#facc15]',
    },
  ];

  return (
    <section
      id="live-curriculum-feed"
      data-testid="live-platform-showcase"
      className="border-t border-[#b0c8ff]/[0.08] py-14 sm:py-20"
    >
      <div className="mx-auto max-w-[1260px] px-4 sm:px-6">
        <RevealSection>
          {/* Section Header — Strictly Real Verified Platform Telemetry */}
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-2xl">
              <p className="text-[12.5px] font-semibold uppercase tracking-[0.12em] text-[#38bdf8]">
                {lang === 'bn'
                  ? 'লাইভ কারিকুলাম ও প্রতিদিন নতুন কনটেন্ট'
                  : 'Live Verified Curriculum · Auto-Fresh Daily Feed'}
              </p>
              <h2 className="font-display mt-2 text-[26px] font-extrabold leading-[1.15] tracking-[-0.025em] text-white sm:text-[34px]">
                {lang === 'bn'
                  ? 'প্রতিদিন নতুন বাস্তব বাক্য, শব্দ ও গেম — কোনো একঘেয়েমি নয়'
                  : 'Real Curriculum Numbers & Fresh Daily Practice'}
              </h2>
            </div>

            <div className="text-[12px] text-[#8ba3cb]">
              <span>
                {showcase.dataSource === 'cloudflare_d1_live'
                  ? lang === 'bn'
                    ? 'সোর্স: Cloudflare D1 লাইভ ক্যাটালগ'
                    : 'Source: Cloudflare D1 Live Catalog'
                  : showcase.dataSource === 'express_live'
                    ? lang === 'bn'
                      ? 'সোর্স: লাইভ API ক্যাটালগ'
                      : 'Source: Live API Catalog'
                    : lang === 'bn'
                      ? 'সোর্স: যাচাইকৃত প্ল্যাটফর্ম ক্যাটালগ'
                      : 'Source: Verified Platform Catalog'}
              </span>
              <span aria-hidden="true" className="mx-2 text-slate-600">
                ·
              </span>
              <span className="font-mono tabular-nums text-[#b8cbe9]">
                {showcase.generatedAt.slice(0, 10)}
              </span>
            </div>
          </div>

          {/* 4 Verified Real-Data Curriculum Stat Cards */}
          <div
            data-testid="live-verified-counts"
            className="mt-7 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
          >
            {metrics.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.id}
                  className="lv-glass-card rounded-[18px] border border-cyan-400/18 bg-[#0b132b]/85 p-5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[12.5px] font-semibold text-[#b8cbe9]">
                      {lang === 'bn' ? item.labelBn : item.labelEn}
                    </span>
                    <Icon className={`h-4 w-4 shrink-0 ${item.accent}`} aria-hidden="true" />
                  </div>
                  <p className="font-mono mt-2.5 text-[32px] font-extrabold leading-none tabular-nums text-white">
                    {item.value}
                  </p>
                  <p className="mt-2 text-[12px] text-[#8ba3cb] truncate">
                    {lang === 'bn' ? item.subBn : item.subEn}
                  </p>
                </div>
              );
            })}
          </div>

          {/* Interactive Dual Live Feed: Fresh Sentence of the Day + Word of the Moment */}
          <div className="mt-6 grid grid-cols-1 gap-5 lg:grid-cols-12">
            {/* Fresh Sentence of the Day */}
            <article
              data-testid="live-sentence-of-day"
              className="lv-glass-card flex flex-col justify-between rounded-[20px] border border-cyan-400/25 bg-gradient-to-br from-[#0d1935]/95 to-[#091124]/95 p-5 sm:p-6 lg:col-span-7"
            >
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[12px]">
                    <span className="font-bold text-[#38bdf8]">
                      {lang === 'bn'
                        ? 'আজকের নতুন বাস্তব বাক্য'
                        : 'Fresh Sentence of the Day'}
                    </span>
                    <span aria-hidden="true" className="text-slate-600">
                      ·
                    </span>
                    <span className="font-mono font-semibold text-[#c4b5fd]">
                      CEFR {activeSentence.cefr}
                    </span>
                    <span aria-hidden="true" className="text-slate-600">
                      ·
                    </span>
                    <span className="text-[#9bb1d6]">
                      {lang === 'bn'
                        ? (SCENARIO_LABELS[activeSentence.scenarioTag]?.bn ?? 'দৈনন্দিন জীবন')
                        : (SCENARIO_LABELS[activeSentence.scenarioTag]?.en ?? 'Everyday Life')}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => speakText(activeSentence.targetText, 'sentence')}
                      aria-label="Listen to sentence of the day"
                      className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-lg border border-cyan-400/30 bg-[#0b1b38] px-3 py-1.5 text-[12px] font-semibold text-[#bae6fd] transition-colors hover:border-cyan-300 hover:text-white"
                    >
                      <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>
                        {speakingKey === 'sentence'
                          ? lang === 'bn'
                            ? 'শুনছেন...'
                            : 'Playing...'
                          : lang === 'bn'
                            ? 'শুনুন'
                            : 'Listen'}
                      </span>
                    </button>
                    <button
                      type="button"
                      data-testid="live-next-sentence-btn"
                      onClick={() => setSentenceIdx((prev) => prev + 1)}
                      className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-lg border border-[#b0c8ff]/20 bg-[#0a1328] px-3 py-1.5 text-[12px] font-semibold text-[#c7d6f0] transition-colors hover:border-cyan-400/50 hover:text-white"
                    >
                      <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{lang === 'bn' ? 'পরের বাক্য' : 'Next Sentence'}</span>
                    </button>
                  </div>
                </div>

                <p
                  data-testid="live-sentence-text"
                  className="font-display mt-4 text-[20px] font-bold leading-snug text-white sm:text-[23px] break-words"
                >
                  “{activeSentence.targetText}”
                </p>

                <p className="font-bn mt-2.5 text-[15px] leading-relaxed text-[#a8c2e8]">
                  {activeSentence.nativeGlossBn}
                </p>

                {activeSentence.idiomSpotlight && (
                  <p className="mt-3 text-[13px] text-[#90a8d1]">
                    <span className="font-semibold text-[#34d399]">
                      {lang === 'bn' ? 'ব্যবহার নোট:' : 'Usage Spotlight:'}
                    </span>{' '}
                    {activeSentence.idiomSpotlight}
                  </p>
                )}
              </div>

              <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#b0c8ff]/12 pt-4">
                <span className="text-[12px] text-[#8ba3cb]">
                  {lang === 'bn'
                    ? 'প্রতিদিন নতুন বাক্য — একবার শিখলে আর একঘেয়ে পুনরাবৃত্তি নয়'
                    : 'Deduplicated daily content — mastered lines never repeat aimlessly'}
                </span>
                <Link
                  to={routes.isSignedIn ? '/app/games' : '/register?next=/app/games'}
                  className="inline-flex items-center gap-1.5 text-[13px] font-bold text-[#38bdf8] transition-colors hover:text-white"
                >
                  <span>
                    {lang === 'bn' ? 'গেম মোডে প্র্যাকটিস করুন' : 'Play Daily Sentence Quest'}
                  </span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            </article>

            {/* Word of the Moment */}
            <article
              data-testid="live-word-of-moment"
              className="lv-glass-card flex flex-col justify-between rounded-[20px] border border-violet-400/25 bg-gradient-to-br from-[#141436]/95 to-[#090f24]/95 p-5 sm:p-6 lg:col-span-5"
            >
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-[12px]">
                    <span className="font-bold text-[#c4b5fd]">
                      {lang === 'bn' ? 'এই মুহূর্তের শব্দ' : 'Word of the Moment'}
                    </span>
                    <span aria-hidden="true" className="text-slate-600">
                      ·
                    </span>
                    <span className="font-mono text-[#7dd3fc]">{activeWord.cefr}</span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        speakText(`${activeWord.lemma}. ${activeWord.exampleEn}`, 'word')
                      }
                      aria-label="Listen to word of the moment"
                      className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-lg border border-violet-400/30 bg-[#1a1842] px-3 py-1.5 text-[12px] font-semibold text-[#ddd6fe] transition-colors hover:border-violet-300 hover:text-white"
                    >
                      <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>
                        {speakingKey === 'word'
                          ? lang === 'bn'
                            ? 'শুনছেন...'
                            : 'Playing...'
                          : lang === 'bn'
                            ? 'অডিও'
                            : 'Audio'}
                      </span>
                    </button>
                    <button
                      type="button"
                      data-testid="live-next-word-btn"
                      onClick={() => setWordIdx((prev) => prev + 1)}
                      className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-lg border border-[#b0c8ff]/20 bg-[#0b1228] px-3 py-1.5 text-[12px] font-semibold text-[#c7d6f0] transition-colors hover:border-violet-400/50 hover:text-white"
                    >
                      <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{lang === 'bn' ? 'পরের শব্দ' : 'Next Word'}</span>
                    </button>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <h3
                    data-testid="live-word-lemma"
                    className="font-display text-[26px] font-extrabold tracking-[-0.02em] text-white"
                  >
                    {activeWord.lemma}
                  </h3>
                  <span className="font-mono text-[13.5px] text-[#a5b4fc]">
                    {activeWord.phonetic}
                  </span>
                  <span className="text-[12.5px] italic text-[#90a8d1]">
                    {activeWord.partOfSpeech}
                  </span>
                </div>

                <p className="mt-2.5 text-[14px] leading-relaxed text-[#e2ebfd]">
                  {activeWord.meaningEn}
                </p>
                <p className="font-bn mt-1.5 text-[14px] leading-relaxed text-[#a8c2e8]">
                  {activeWord.meaningBn}
                </p>

                <div className="mt-3.5 rounded-[12px] border border-[#b0c8ff]/12 bg-[#070d1f]/90 px-3.5 py-2.5">
                  <p className="text-[13px] leading-relaxed text-[#dbe7fc]">
                    “{activeWord.exampleEn}”
                  </p>
                  <p className="font-bn mt-1 text-[12.5px] text-[#8fa7cf]">
                    {activeWord.exampleBn}
                  </p>
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-[#b0c8ff]/12 pt-3.5 text-[12.5px]">
                <span className="text-[#8ba3cb]">
                  {lang === 'bn' ? '৪-ধাপ অ্যাক্টিভ রিকল SRS' : '4-Stage Active Recall SRS'}
                </span>
                <Link
                  to={routes.isSignedIn ? '/app/vocabulary' : '/register?next=/app/vocabulary'}
                  className="inline-flex items-center gap-1 font-bold text-[#c4b5fd] transition-colors hover:text-white"
                >
                  <span>{lang === 'bn' ? 'ডেকের সাথে শিখুন' : 'Train in Vocab SRS'}</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
            </article>
          </div>
        </RevealSection>
      </div>
    </section>
  );
}
