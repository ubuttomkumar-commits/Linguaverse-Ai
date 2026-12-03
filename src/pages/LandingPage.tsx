import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Play, ShieldCheck, Sparkles } from 'lucide-react';
import { PublicHeader } from '../components/layout/PublicHeader';
import { PublicFooter } from '../components/layout/PublicFooter';
import { HeroCommunicationCore } from '../components/landing/HeroCommunicationCore';
import { LivePlatformShowcaseSection } from '../components/landing/LivePlatformShowcaseSection';
import { LandingStorySections } from '../components/landing/LandingStorySections';
import { LandingIntelligenceSection } from '../components/landing/LandingIntelligenceSection';
import { HowItWorksSection } from '../components/landing/HowItWorksSection';
import { InteractiveShowcaseSection } from '../components/landing/InteractiveShowcaseSection';
import { LanguagesPricingSection } from '../components/landing/LanguagesPricingSection';
import { LandingDemoSection } from '../components/landing/LandingDemoSection';
import { CommunityTestimonialsFaqSection } from '../components/landing/CommunityTestimonialsFaqSection';
import { useLanguage } from '../i18n/LanguageContext';
import { useAuth } from '../context/AuthContext';
import { useCms } from '../context/CmsContext';
import { useLandingLiteMode } from '../hooks/useLandingLiteMode';
import { resolveLandingRoutes } from '../domain/suppliedLandingCopy';
import {
  buildLivePlatformShowcase,
  type LivePlatformShowcasePayload,
} from '../domain/liveShowcaseEngine';
import { fetchPublicLiveShowcase } from '../services/prd90Api';
import { SafeFeatureBoundary } from '../components/common/RootErrorBoundary';

export function LandingPage() {
  const { lang } = useLanguage();
  const { user, profile } = useAuth();
  const { config, trackEvent } = useCms();
  const { liteMode } = useLandingLiteMode();
  const [previewLangCode, setPreviewLangCode] = useState<string>('en');
  const [liveShowcase, setLiveShowcase] = useState<LivePlatformShowcasePayload>(() =>
    buildLivePlatformShowcase({ dataSource: 'catalog_snapshot' })
  );

  const routes = resolveLandingRoutes(user, profile);

  useEffect(() => {
    trackEvent('page_view', { page: 'landing' });
  }, [trackEvent]);

  useEffect(() => {
    let active = true;
    fetchPublicLiveShowcase()
      .then((payload) => {
        if (active && payload?.ok) {
          setLiveShowcase(payload);
        }
      })
      .catch(() => {
        // Keep verified catalog snapshot cleanly if offline
      });
    return () => {
      active = false;
    };
  }, []);

  const handleWatchDemo = () => {
    trackEvent('hero_demo_click', { location: 'hero' });
    document.getElementById('live-demo')?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div
      data-lite-mode={liteMode ? 'true' : 'false'}
      className="relative min-h-screen overflow-x-clip bg-[#050814] text-[#F4F7FF]"
    >
      {/* Subtle Ambient Cyan & Electric Violet Volumetric Glow Orbs (Auto-hidden in Lite Mode) */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
        <div className="lv-cosmic-orb lv-ambient-aura absolute -left-36 -top-24 h-[520px] w-[520px] rounded-full bg-[radial-gradient(circle,rgba(6,182,212,0.18)_0%,rgba(99,102,241,0.08)_48%,transparent_74%)] blur-3xl" />
        <div className="lv-cosmic-orb lv-ambient-aura absolute -right-40 top-[14%] h-[560px] w-[560px] rounded-full bg-[radial-gradient(circle,rgba(139,92,246,0.18)_0%,rgba(168,85,247,0.09)_50%,transparent_76%)] blur-3xl" />
        <div className="lv-cosmic-orb absolute bottom-[12%] left-[22%] h-[420px] w-[420px] rounded-full bg-[radial-gradient(circle,rgba(6,182,212,0.10)_0%,rgba(168,85,247,0.08)_55%,transparent_78%)] blur-3xl" />
      </div>

      {/* Optional Admin Maintenance Notice Banner */}
      {config.settings.featureFlags.maintenanceNotice && (
        <div className="relative z-10 border-b border-amber-400/30 bg-amber-500/15 px-4 py-2 text-center text-xs font-semibold text-amber-200">
          {config.settings.featureFlags.maintenanceNotice}
        </div>
      )}

      <PublicHeader />

      <main className="relative z-10">
        {/* 1. HERO SECTION: Cosmic 3D Glassmorphism Split Stage */}
        <section id="home" className="relative pb-10 pt-8 sm:pb-14 sm:pt-12 lg:pb-16 lg:pt-14">
          <div className="mx-auto grid max-w-[1260px] grid-cols-1 items-center gap-10 px-4 sm:px-6 lg:grid-cols-[1.03fr_0.97fr] lg:gap-10">
            {/* LEFT COLUMN: Blueprint Headline + Gold Curved Underline + Dual CTAs + Honest Trust Line */}
            <div className="min-w-0">
              <div className="inline-flex items-center gap-2 rounded-full border border-cyan-400/30 bg-[#0B122B]/80 px-3.5 py-1.5 text-[12px] font-semibold text-[#BAE6FD] shadow-[0_0_24px_rgba(6,182,212,0.16)]">
                <Sparkles className="h-3.5 w-3.5 text-[#06B6D4]" aria-hidden="true" />
                <span>
                  {lang === 'bn'
                    ? 'নেক্সট-জেন AI ভাষা শিক্ষার প্ল্যাটফর্ম'
                    : 'Next-Gen AI Language Learning Platform'}
                </span>
              </div>

              <h1 className="font-display mt-5 text-[36px] font-extrabold leading-[1.08] tracking-[-0.025em] text-white sm:text-[48px] lg:text-[54px]">
                {lang === 'bn' ? (
                  <>
                    ইংরেজি মুখস্থ নয়।{' '}
                    <span className="bg-gradient-to-r from-[#06B6D4] via-[#38BDF8] to-[#A855F7] bg-clip-text text-transparent">
                      আত্মবিশ্বাসের সাথে বলুন।
                    </span>
                  </>
                ) : (
                  <>
                    Stop Studying English.{' '}
                    <span className="bg-gradient-to-r from-[#06B6D4] via-[#38BDF8] to-[#818CF8] bg-clip-text text-transparent">
                      Start Speaking It.
                    </span>
                  </>
                )}
              </h1>

              {/* Subheadline with Signature Gold Curved Underline */}
              <p className="mt-4 max-w-xl text-[17px] font-semibold leading-[1.45] text-[#DCE7FC] sm:text-[20px]">
                {lang === 'bn' ? (
                  <>
                    শুধু ভাষা শিখবেন না —{' '}
                    <span className="relative inline-block text-white">
                      বাস্তব যোগাযোগে দক্ষ হয়ে উঠুন।
                      <svg
                        viewBox="0 0 280 14"
                        aria-hidden="true"
                        className="pointer-events-none absolute -bottom-2 left-0 h-3 w-full"
                        preserveAspectRatio="none"
                      >
                        <path
                          d="M4 10 Q140 1 276 9"
                          fill="none"
                          stroke="#FACC15"
                          strokeWidth="3.2"
                          strokeLinecap="round"
                        />
                      </svg>
                    </span>
                  </>
                ) : (
                  <>
                    Don&apos;t Just Learn a Language.{' '}
                    <span className="relative inline-block text-white">
                      Master Real Communication.
                      <svg
                        viewBox="0 0 280 14"
                        aria-hidden="true"
                        className="pointer-events-none absolute -bottom-2 left-0 h-3 w-full"
                        preserveAspectRatio="none"
                      >
                        <path
                          d="M4 10 Q140 1 276 9"
                          fill="none"
                          stroke="#FACC15"
                          strokeWidth="3.2"
                          strokeLinecap="round"
                        />
                      </svg>
                    </span>
                  </>
                )}
              </p>

              <p className="mt-5 max-w-xl text-[14.5px] leading-relaxed text-[#9EB4DC] sm:text-[15.5px]">
                {lang === 'bn'
                  ? 'স্পিকিং স্টুডিও, মিস্টেক মেমোরি ইঞ্জিন, ট্রান্সফার ল্যাব এবং ৮-আইল্যান্ড ৩ডি লার্নিং ইউনিভার্স — একটিই দ্বিভাষিক প্ল্যাটফর্মে।'
                  : 'Practice voice-first speaking, repair recurring habits with Mistake Memory, and transfer skills into real workplace, interview, and IELTS scenarios.'}
              </p>

              {/* Dual Primary & Demo CTAs */}
              <div className="mt-7 flex flex-wrap items-center gap-3.5">
                <Link
                  to={routes.isSignedIn ? routes.primaryAuthRoute : '/register'}
                  onClick={() => trackEvent('hero_cta_click', { location: 'hero_primary' })}
                  className="lv-glow-cta inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full px-6.5 py-3 text-[14.5px] font-extrabold text-white whitespace-nowrap"
                >
                  <span>
                    {routes.isSignedIn
                      ? lang === 'bn'
                        ? 'লার্নার ওয়ার্কস্পেস খুলুন'
                        : 'Open Workspace'
                      : lang === 'bn'
                        ? 'শেখা শুরু করুন'
                        : 'Start Learning'}
                  </span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>

                <button
                  type="button"
                  onClick={handleWatchDemo}
                  className="lv-glass-card lv-glow-card-hover inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full px-5.5 py-3 text-[14px] font-bold text-[#E6EFFF] cursor-pointer whitespace-nowrap"
                >
                  <span className="grid h-6 w-6 place-items-center rounded-full bg-[#06B6D4]/20 text-[#38BDF8]">
                    <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                  </span>
                  <span>{lang === 'bn' ? 'ডেমো দেখুন' : 'Watch Demo'}</span>
                </button>
              </div>

              {/* Honest Architectural Trust Line (Zero Fake User Metrics) */}
              <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-cyan-400/15 pt-4 text-[12px] font-medium text-[#94B3DB]">
                <span className="inline-flex items-center gap-1.5 text-[#BAE6FD]">
                  <ShieldCheck className="h-3.5 w-3.5 text-[#10B981]" aria-hidden="true" />
                  <span>CEFR A1–C2 Aligned</span>
                </span>
                <span aria-hidden="true" className="text-slate-600">•</span>
                <span>Server-Validated Mastery</span>
                <span aria-hidden="true" className="text-slate-600">•</span>
                <span>Privacy-First Voice AI</span>
              </div>
            </div>

            {/* RIGHT COLUMN: Interactive 3D Floating Glass HUD Cluster + Glowing Globe */}
            <SafeFeatureBoundary fallback={null}>
              <HeroCommunicationCore previewLangCode={previewLangCode} />
            </SafeFeatureBoundary>
          </div>
        </section>

        {/* 1B. Live Verified Curriculum Counts, Fresh Sentence of the Day & Word of the Moment */}
        <SafeFeatureBoundary fallback={null}>
          <LivePlatformShowcaseSection showcase={liveShowcase} />
        </SafeFeatureBoundary>

        {/* 2. Problem vs. Solution Split Banner & 5-Node Animated Communication Loop */}
        <SafeFeatureBoundary fallback={null}>
          <LandingStorySections />
        </SafeFeatureBoundary>

        {/* 3. Six Powerful Features (Glowing Neon Glass Cards) */}
        <SafeFeatureBoundary fallback={null}>
          <LandingIntelligenceSection />
        </SafeFeatureBoundary>

        {/* 4. How It Works (3D Graduation Cap & Books + Connected Steps + Learning Journey) */}
        <SafeFeatureBoundary fallback={null}>
          <HowItWorksSection />
        </SafeFeatureBoundary>

        {/* 5. Interactive Flagship Showcases (Animated Memory Nodes, 8-Island 3D Universe, Zero-to-Fluency, 7-App Matrix) */}
        <SafeFeatureBoundary fallback={null}>
          <InteractiveShowcaseSection />
        </SafeFeatureBoundary>

        {/* 6. Supported Languages Bar (Synced Live to Hero HUD) + Honest Plans Bento + 3D Diamond */}
        <SafeFeatureBoundary fallback={null}>
          <LanguagesPricingSection
            selectedLangCode={previewLangCode}
            onSelectPreviewLanguage={setPreviewLangCode}
          />
        </SafeFeatureBoundary>

        {/* 7. Interactive Live Bilingual Sentence Analyzer Sandbox (CMS Controlled) */}
        {config.settings.featureFlags.showLiveDemo && (
          <SafeFeatureBoundary fallback={null}>
            <LandingDemoSection liveExamples={liveShowcase.rotatingMistakeExamples} />
          </SafeFeatureBoundary>
        )}

        {/* 8. Community 3D Globe, Admin-Approved Testimonials (Zero Fake Reviews), FAQ Cube & 3D Rocket CTA */}
        <SafeFeatureBoundary fallback={null}>
          <CommunityTestimonialsFaqSection showCommunityRow showFinalCta />
        </SafeFeatureBoundary>
      </main>

      <PublicFooter />
    </div>
  );
}
