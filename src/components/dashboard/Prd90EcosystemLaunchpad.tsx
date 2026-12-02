import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  Compass,
  FlaskConical,
  Gamepad2,
  GraduationCap,
  Mic,
  Sparkles,
  Users,
} from 'lucide-react';
import type { UILanguage } from '../../types/domain';
import { BUILTIN_LEARNING_GAMES } from '../../domain/learningGameEngine';
import { LEARNING_WORLD_REALMS } from '../../domain/learningWorldEngine';

interface LaunchpadTile {
  id: string;
  to: string;
  titleEn: string;
  titleBn: string;
  subtitleEn: string;
  subtitleBn: string;
  metaEn: string;
  metaBn: string;
  icon: typeof Gamepad2;
  accentClass: string;
  featured?: boolean;
}

export function Prd90EcosystemLaunchpad({ lang }: { lang: UILanguage }) {
  const totalGames = BUILTIN_LEARNING_GAMES.length;
  const totalRealms = LEARNING_WORLD_REALMS.length;

  const tiles: LaunchpadTile[] = [
    {
      id: 'games',
      to: '/app/games',
      titleEn: 'Game Center',
      titleBn: 'গেম সেন্টার',
      subtitleEn: 'Vocabulary, Grammar, Listening, Reading, Writing, Speaking & Boss Quests',
      subtitleBn: '৭টি দক্ষতা ক্যাটাগরিতে ইন্টারেক্টিভ মিশন, কুয়েস্ট এবং ভেরিফাইড XP',
      metaEn: `${totalGames} Playable Games · 7 Categories`,
      metaBn: `${totalGames}টি গেম · ৭টি ক্যাটাগরি`,
      icon: Gamepad2,
      accentClass: 'border-cyan-400/40 bg-[linear-gradient(145deg,rgba(8,36,78,0.92)_0%,rgba(9,16,44,0.96)_100%)]',
      featured: true,
    },
    {
      id: 'world',
      to: '/app/world',
      titleEn: '3D Glowing Learning Universe',
      titleBn: '৩ডি লার্নিং ইউনিভার্স',
      subtitleEn: 'Explore 8 interactive floating skill islands with orbital mastery rings & Lite Mode',
      subtitleBn: '৮টি ইন্টারেক্টিভ ৩ডি আইল্যান্ড, প্রগ্রেস রিং এবং ২ডি লাইট মোড',
      metaEn: `${totalRealms} Interactive Realms · 3D + Lite Mode`,
      metaBn: `${totalRealms}টি আইল্যান্ড · ৩ডি + লাইট মোড`,
      icon: Compass,
      accentClass: 'border-violet-400/40 bg-[linear-gradient(145deg,rgba(29,20,76,0.92)_0%,rgba(9,16,44,0.96)_100%)]',
      featured: true,
    },
    {
      id: 'reader',
      to: '/app/reader',
      titleEn: 'Immersion Reader',
      titleBn: 'ইমার্সন রিডার',
      subtitleEn: 'Top 3–5 focus word spotlight, IPA, Bangla gloss & 1-click SRS saving',
      subtitleBn: 'টপ ৩–৫ ফোকাস ওয়ার্ড, বাংলা অর্থ ও ১-ক্লিক SRS সেভ',
      metaEn: 'LingQ-Style Clean Reader',
      metaBn: 'স্মার্ট রিডিং ল্যাব',
      icon: BookOpen,
      accentClass: 'border-emerald-400/30 bg-[#0B1430]/90',
    },
    {
      id: 'beginner',
      to: '/app/beginner',
      titleEn: 'Beginner Studio',
      titleBn: 'বিগিনার স্টুডিও',
      subtitleEn: 'Zero-to-Fluency TPR drills, sentence frames & Bangla-to-English bridge',
      subtitleBn: 'শূন্য থেকে সাবলীলতা — TPR, বাক্য ফ্রেম ও বাংলা ব্রিজ',
      metaEn: 'Pre-A1 to A1 Guided Path',
      metaBn: 'Pre-A1 থেকে A1 পথ',
      icon: Sparkles,
      accentClass: 'border-amber-400/30 bg-[#0B1430]/90',
    },
    {
      id: 'improve',
      to: '/app/improve',
      titleEn: 'Mistake Memory Nodes',
      titleBn: 'মিস্টেক মেমোরি নোডস',
      subtitleEn: 'Animated neural memory map of your real D1 errors & targeted repair drills',
      subtitleBn: 'আপনার বাস্তব ভুলের অ্যানিমেটেড মেমোরি ম্যাপ ও ড্রিল',
      metaEn: 'Evidence-Driven Repair',
      metaBn: 'স্মার্ট ভুল সংশোধন',
      icon: AlertCircle,
      accentClass: 'border-rose-400/30 bg-[#0B1430]/90',
    },
    {
      id: 'transfer',
      to: '/app/transfer',
      titleEn: 'Transfer Lab & Pressure Ladder',
      titleBn: 'ট্রান্সফার ল্যাব ও প্রেশার ল্যাডার',
      subtitleEn: 'Real-life workplace & travel simulations with progressive speaking pressure',
      subtitleBn: 'বাস্তব জীবনের কথোপকথন ও ধাপে ধাপে প্রেশার চ্যালেঞ্জ',
      metaEn: 'Real-World Transfer',
      metaBn: 'বাস্তব প্রয়োগ ল্যাব',
      icon: FlaskConical,
      accentClass: 'border-sky-400/30 bg-[#0B1430]/90',
    },
    {
      id: 'ielts',
      to: '/app/ielts',
      titleEn: 'IELTS Mock Prep',
      titleBn: 'IELTS মক প্রস্তুতি',
      subtitleEn: 'Full Listening, Reading, Writing & Speaking mock practice with band rubrics',
      subtitleBn: 'লিসেনিং, রিডিং, রাইটিং ও স্পিকিং মক টেস্ট',
      metaEn: 'CEFR & Band Scoring',
      metaBn: 'ব্যান্ড স্কোর প্রস্তুতি',
      icon: GraduationCap,
      accentClass: 'border-indigo-400/30 bg-[#0B1430]/90',
    },
    {
      id: 'community',
      to: '/app/community',
      titleEn: 'Safe Language Exchange',
      titleBn: 'নিরাপদ ল্যাঙ্গুয়েজ এক্সচেঞ্জ',
      subtitleEn: 'Topic-locked practice rooms & structured Peer-Fix feedback cards',
      subtitleBn: 'টপিক-লকড প্র্যাকটিস রুম ও পিয়ার-ফিক্স ফিডব্যাক',
      metaEn: 'Moderated Peer-Fix',
      metaBn: 'নিরাপদ কমিউনিটি',
      icon: Users,
      accentClass: 'border-teal-400/30 bg-[#0B1430]/90',
    },
    {
      id: 'tutor-speaking',
      to: '/app/speaking',
      titleEn: 'AI Tutor & Speaking Studio',
      titleBn: 'AI টিউটর ও স্পিকিং স্টুডিও',
      subtitleEn: 'Live bilingual coaching, intelligibility feedback & accent-fair voice practice',
      subtitleBn: 'লাইভ দ্বিভাষিক কোচিং ও স্বাভাবিক উচ্চারণ চর্চা',
      metaEn: 'Voice & AI Tutor',
      metaBn: 'ভয়েস ও AI কোচ',
      icon: Mic,
      accentClass: 'border-fuchsia-400/30 bg-[#0B1430]/90',
    },
  ];

  return (
    <section
      data-testid="prd90-launchpad"
      aria-labelledby="prd90-launchpad-heading"
      className="rounded-2xl border border-cyan-400/20 bg-[#08102A]/90 p-5 sm:p-6 shadow-[0_20px_50px_rgba(2,6,24,0.55)]"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-cyan-300">
            {lang === 'bn' ? 'LINGUAVERSE AI ইকোসিস্টেম' : 'LINGUAVERSE AI Learning Ecosystem'}
          </p>
          <h2 id="prd90-launchpad-heading" className="font-portal mt-1 text-lg font-bold text-white sm:text-xl">
            {lang === 'bn'
              ? 'গেম সেন্টার, ৩ডি ওয়ার্ল্ড এবং ইন্টারেক্টিভ ল্যাবস'
              : 'Game Center, 3D World & Interactive Studios'}
          </h2>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/app/games"
            data-testid="launchpad-cta-games"
            className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-sky-500 transition-colors"
          >
            <Gamepad2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{lang === 'bn' ? 'গেম খেলুন' : 'Play Games'}</span>
          </Link>
          <Link
            to="/app/world"
            data-testid="launchpad-cta-world"
            className="inline-flex items-center gap-1.5 rounded-xl border border-violet-400/40 bg-violet-500/15 px-3.5 py-2 text-xs font-semibold text-violet-100 hover:bg-violet-500/25 transition-colors"
          >
            <Compass className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{lang === 'bn' ? '৩ডি ওয়ার্ল্ড' : 'Enter 3D World'}</span>
          </Link>
        </div>
      </div>

      {/* Featured Row: Game Center + 3D World */}
      <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
        {tiles.slice(0, 2).map((tile) => {
          const Icon = tile.icon;
          return (
            <Link
              key={tile.id}
              to={tile.to}
              data-testid={`launchpad-card-${tile.id}`}
              className={`group flex flex-col justify-between rounded-2xl border p-5 transition-all hover:-translate-y-0.5 hover:border-cyan-300/70 ${tile.accentClass}`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-cyan-300">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <span className="font-mono text-[11px] font-semibold text-cyan-200">
                    {lang === 'bn' ? tile.metaBn : tile.metaEn}
                  </span>
                </div>
                <h3 className="font-portal mt-3 text-base font-bold text-white">
                  {lang === 'bn' ? tile.titleBn : tile.titleEn}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
                  {lang === 'bn' ? tile.subtitleBn : tile.subtitleEn}
                </p>
              </div>
              <div className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-cyan-300 group-hover:text-white">
                <span>{lang === 'bn' ? 'এখনই খুলুন' : 'Launch now'}</span>
                <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
              </div>
            </Link>
          );
        })}
      </div>

      {/* All Core v9.0 Studios Grid */}
      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {tiles.slice(2).map((tile) => {
          const Icon = tile.icon;
          return (
            <Link
              key={tile.id}
              to={tile.to}
              data-testid={`launchpad-card-${tile.id}`}
              className={`group flex flex-col justify-between rounded-xl border p-4 transition-all hover:border-cyan-400/50 hover:bg-[#101C42] ${tile.accentClass}`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <Icon className="h-4 w-4 text-cyan-300 shrink-0" aria-hidden="true" />
                  <span className="truncate font-mono text-[10px] text-slate-400">
                    {lang === 'bn' ? tile.metaBn : tile.metaEn}
                  </span>
                </div>
                <h3 className="mt-2.5 text-sm font-bold text-white">
                  {lang === 'bn' ? tile.titleBn : tile.titleEn}
                </h3>
                <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-300">
                  {lang === 'bn' ? tile.subtitleBn : tile.subtitleEn}
                </p>
              </div>
              <div className="mt-3 inline-flex items-center gap-1 text-[11px] font-semibold text-cyan-300 group-hover:text-white">
                <span>{lang === 'bn' ? 'খুলুন' : 'Open'}</span>
                <ArrowRight className="h-3 w-3" aria-hidden="true" />
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
