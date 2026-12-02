import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, Gauge, Menu, X } from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';
import { useAuth } from '../../context/AuthContext';
import { useCms } from '../../context/CmsContext';
import { useLandingLiteMode } from '../../hooks/useLandingLiteMode';
import { LanguageToggle } from '../common/LanguageToggle';
import { resolveLandingRoutes } from '../../domain/suppliedLandingCopy';
import { playTapPop } from '../../utils/soundFx';

interface NavAnchorItem {
  id: string;
  href: string;
  labelEn: string;
  labelBn: string;
}

const FLAGSHIP_NAV_ITEMS: readonly NavAnchorItem[] = [
  { id: 'home', href: '#home', labelEn: 'Home', labelBn: 'হোম' },
  { id: 'features', href: '#features', labelEn: 'Features', labelBn: 'ফিচারসমূহ' },
  { id: 'how-it-works', href: '#how-it-works', labelEn: 'How It Works', labelBn: 'কিভাবে কাজ করে' },
  { id: 'languages', href: '#languages', labelEn: 'Languages', labelBn: 'ভাষাসমূহ' },
  { id: 'pricing', href: '#pricing', labelEn: 'Pricing', labelBn: 'প্রাইসিং' },
  { id: 'community', href: '#community', labelEn: 'Community', labelBn: 'কমিউনিটি' },
];

export function BrandLogoMark({ size = 'md' }: { size?: 'sm' | 'md' }) {
  const dim = size === 'sm' ? 'h-8.5 w-8.5' : 'h-9.5 w-9.5';
  return (
    <span
      aria-hidden="true"
      className={`relative grid ${dim} shrink-0 place-items-center rounded-[11px] bg-gradient-to-br from-[#06B6D4] via-[#6366F1] to-[#A855F7] p-[1.5px] shadow-[0_0_20px_rgba(6,182,212,0.42)]`}
    >
      <span className="grid h-full w-full place-items-center rounded-[9.5px] bg-[#050814]">
        <svg viewBox="0 0 28 28" className="h-5 w-5" fill="none">
          <defs>
            <linearGradient id="lv-logo-grad" x1="2" y1="2" x2="26" y2="26" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#06B6D4" />
              <stop offset="52%" stopColor="#6366F1" />
              <stop offset="100%" stopColor="#A855F7" />
            </linearGradient>
          </defs>
          <path
            d="M7 5.5V19.5C7 21.2 8.3 22.5 10 22.5H21.5"
            stroke="url(#lv-logo-grad)"
            strokeWidth="3.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M12.5 6.5V16.5H19.5"
            stroke="#38BDF8"
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity="0.92"
          />
        </svg>
      </span>
    </span>
  );
}

export function PublicHeader() {
  const { lang } = useLanguage();
  const { user, profile } = useAuth();
  const { config, trackEvent } = useCms();
  const { liteMode, toggleLiteMode } = useLandingLiteMode();
  const location = useLocation();
  const navigate = useNavigate();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeHash, setActiveHash] = useState<string>('#home');

  const routes = resolveLandingRoutes(user, profile);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    if (location.pathname !== '/' || typeof IntersectionObserver === 'undefined') return;
    const ids = FLAGSHIP_NAV_ITEMS.map((item) => item.id);
    const elements = ids
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => Boolean(el));
    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (visible?.target?.id) {
          setActiveHash(`#${visible.target.id}`);
        }
      },
      { rootMargin: '-18% 0px -62% 0px', threshold: [0.05, 0.25] }
    );
    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [location.pathname]);

  const handleAnchorNav = (href: string) => {
    setMobileMenuOpen(false);
    setActiveHash(href);
    if (location.pathname !== '/') {
      navigate(`/${href}`);
      return;
    }
    const id = href.replace('#', '');
    if (!id || id === 'home') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <header className="sticky top-0 z-40 border-b border-cyan-400/18 bg-[#050814]/82 backdrop-blur-xl shadow-[0_8px_32px_rgba(2,5,18,0.65)]">
      <div className="mx-auto flex h-[64px] max-w-[1260px] items-center justify-between gap-3 px-4 sm:h-[70px] sm:px-6 lg:gap-5">
        {/* Zone 1: Glowing 3D L Logo + LINGUAVERSE AI Wordmark & Tagline */}
        <Link
          to="/"
          onClick={() => handleAnchorNav('#home')}
          className="flex shrink-0 items-center gap-2.5 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#06B6D4]"
        >
          <BrandLogoMark size="sm" />
          <span className="flex flex-col leading-none">
            <span className="font-display text-[15px] font-extrabold tracking-[-0.01em] text-white sm:text-[16px]">
              {config.settings.brandName || 'LINGUAVERSE AI'}
            </span>
            <span className="mt-0.5 hidden text-[10px] font-medium tracking-[0.02em] text-[#94B3DB] sm:block">
              {lang === 'bn'
                ? 'শিখুন। বলুন। উন্নত করুন। যোগাযোগ করুন।'
                : 'Learn. Speak. Improve. Communicate.'}
            </span>
          </span>
        </Link>

        {/* Zone 2: Clean Blueprint Navigation Links */}
        <nav
          aria-label="Primary navigation"
          className="hidden xl:flex items-center gap-5 text-[13px] font-medium text-[#B8C7E0]"
        >
          {FLAGSHIP_NAV_ITEMS.map((item) => {
            const isActive = activeHash === item.href;
            return (
              <a
                key={item.id}
                href={item.href}
                aria-current={isActive ? 'location' : undefined}
                onClick={(e) => {
                  e.preventDefault();
                  handleAnchorNav(item.href);
                }}
                className={`relative py-1 whitespace-nowrap shrink-0 transition-colors duration-150 ${
                  isActive ? 'text-white font-semibold' : 'hover:text-white'
                }`}
              >
                {lang === 'bn' ? item.labelBn : item.labelEn}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-0.5 h-[2px] rounded-full bg-gradient-to-r from-[#06B6D4] via-[#6366F1] to-[#A855F7]"
                  />
                )}
              </a>
            );
          })}
        </nav>

        {/* Zone 3: Lite Mode + EN/বাংলা + Login + Cyan-to-Violet Start Learning CTA */}
        <div className="hidden md:flex shrink-0 items-center gap-2">
          <button
            type="button"
            data-testid="landing-lite-mode-toggle"
            aria-pressed={liteMode}
            aria-label={
              liteMode
                ? 'Lite Performance Mode enabled. Switch to full 3D visual mode.'
                : 'Switch to Lite Performance Mode for lower-power devices.'
            }
            onClick={() => {
              playTapPop();
              toggleLiteMode();
            }}
            className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-full border px-3 py-1.5 text-[12px] font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              liteMode
                ? 'border-[#10B981]/50 bg-[#10B981]/15 text-[#A7F3D0]'
                : 'border-cyan-400/20 bg-[#0B122B]/80 text-[#B8C7E0] hover:border-cyan-400/45 hover:text-white'
            }`}
          >
            <Gauge className="h-3.5 w-3.5 shrink-0 text-[#06B6D4]" aria-hidden="true" />
            <span>{liteMode ? 'Lite: On' : 'Lite Mode'}</span>
          </button>

          <LanguageToggle compact />

          {routes.isSignedIn ? (
            <Link
              to={routes.primaryAuthRoute}
              className="lv-glow-cta inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-full px-4.5 py-2 text-[13px] font-bold text-white whitespace-nowrap shrink-0"
            >
              <span>{lang === 'bn' ? 'ওয়ার্কস্পেস' : 'Workspace'}</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          ) : (
            <>
              <Link
                to="/login"
                className="px-2.5 py-2 text-[13px] font-semibold text-[#D6E2F5] transition-colors hover:text-white whitespace-nowrap shrink-0"
              >
                {lang === 'bn' ? 'লগইন' : 'Login'}
              </Link>
              <Link
                to="/register"
                onClick={() => trackEvent('hero_cta_click', { location: 'navbar' })}
                className="lv-glow-cta inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-full px-4.5 py-2 text-[13px] font-bold text-white whitespace-nowrap shrink-0"
              >
                <span>{lang === 'bn' ? 'শেখা শুরু করুন' : 'Start Learning'}</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </>
          )}
        </div>

        {/* Mobile Controls (<= 64px header height, zero overflow at 390px) */}
        <div className="flex shrink-0 items-center gap-1.5 md:hidden">
          <LanguageToggle compact />
          <button
            type="button"
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-nav-drawer"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-cyan-400/25 bg-[#0B122B]/80 text-white cursor-pointer"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Responsive Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div
          id="mobile-nav-drawer"
          className="border-t border-cyan-400/18 bg-[#050814]/98 px-4 py-4 md:hidden"
        >
          <nav aria-label="Mobile navigation" className="flex flex-col gap-1">
            {FLAGSHIP_NAV_ITEMS.map((item) => (
              <a
                key={item.id}
                href={item.href}
                onClick={(e) => {
                  e.preventDefault();
                  handleAnchorNav(item.href);
                }}
                className="flex min-h-[44px] items-center rounded-xl px-3 py-2 text-[15px] font-medium text-[#D6E2F5] hover:bg-white/[0.06] hover:text-white"
              >
                {lang === 'bn' ? item.labelBn : item.labelEn}
              </a>
            ))}

            <button
              type="button"
              aria-pressed={liteMode}
              onClick={() => {
                playTapPop();
                toggleLiteMode();
              }}
              className="mt-1 flex min-h-[44px] items-center justify-between rounded-xl border border-cyan-400/20 bg-[#0B122B]/70 px-3 py-2 text-[14px] font-semibold text-[#D6E2F5] cursor-pointer"
            >
              <span className="inline-flex items-center gap-2">
                <Gauge className="h-4 w-4 text-[#06B6D4]" aria-hidden="true" />
                <span>{lang === 'bn' ? 'লাইট / পারফরম্যান্স মোড' : 'Lite / Performance Mode'}</span>
              </span>
              <span className="font-mono text-[12px] text-[#7DD3FC]">
                {liteMode ? 'ON' : 'OFF'}
              </span>
            </button>

            <div className="mt-3 flex flex-col gap-2.5 border-t border-cyan-400/15 pt-3.5">
              {routes.isSignedIn ? (
                <Link
                  to={routes.primaryAuthRoute}
                  onClick={() => setMobileMenuOpen(false)}
                  className="lv-glow-cta inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-full px-4 py-2.5 text-sm font-bold text-white"
                >
                  <span>{lang === 'bn' ? 'ওয়ার্কস্পেস খুলুন' : 'Open Workspace'}</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              ) : (
                <>
                  <Link
                    to="/login"
                    onClick={() => setMobileMenuOpen(false)}
                    className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-cyan-400/25 bg-[#0B122B]/80 px-4 py-2.5 text-sm font-semibold text-white"
                  >
                    {lang === 'bn' ? 'লগইন' : 'Login'}
                  </Link>
                  <Link
                    to="/register"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      trackEvent('hero_cta_click', { location: 'mobile_drawer' });
                    }}
                    className="lv-glow-cta inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-full px-4 py-2.5 text-sm font-bold text-white"
                  >
                    <span>{lang === 'bn' ? 'শেখা শুরু করুন' : 'Start Learning'}</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </>
              )}
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
