import React, { useState } from 'react';
import { ExternalLink, Gauge, LogOut, ShieldCheck } from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';
import { useLandingLiteMode } from '../../hooks/useLandingLiteMode';
import { AuthProvider } from '../../context/AuthContext';
import { CmsProvider } from '../../context/CmsContext';
import { AdminControlCenterPage } from './AdminControlCenterPage';
import { ADMIN_ROLE_LABELS } from '../../domain/adminGovernanceEngine';
import type { AdminPortalUser } from '../../services/adminPortalApi';

interface AuthenticatedAdminPortalProps {
  adminUser: AdminPortalUser;
  onSignOut: () => Promise<void>;
}

export function AuthenticatedAdminPortal({
  adminUser,
  onSignOut,
}: AuthenticatedAdminPortalProps) {
  const { lang, setLang } = useLanguage();
  const { liteMode, toggleLiteMode } = useLandingLiteMode();
  const [signingOut, setSigningOut] = useState(false);

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await onSignOut();
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <CmsProvider skipDocumentSeo>
      <AuthProvider>
        <div
          data-lite-mode={liteMode ? 'true' : 'false'}
          className="relative min-h-screen bg-[#050814] text-slate-100 flex flex-col overflow-x-clip"
        >
          {/* Ambient Cosmic Cyan & Violet Volumetric Glow Orbs (Auto-hidden in Lite Mode) */}
          <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
            <div className="lv-cosmic-orb absolute -left-32 -top-24 h-[460px] w-[460px] rounded-full bg-[radial-gradient(circle,rgba(6,182,212,0.16)_0%,rgba(99,102,241,0.06)_50%,transparent_75%)] blur-3xl" />
            <div className="lv-cosmic-orb absolute -right-36 top-[18%] h-[500px] w-[500px] rounded-full bg-[radial-gradient(circle,rgba(139,92,246,0.16)_0%,rgba(168,85,247,0.07)_52%,transparent_76%)] blur-3xl" />
          </div>

          {/* Dedicated Standalone Admin Portal Frosted Glass Header (Zero Learner Chrome) */}
          <header className="sticky top-0 z-40 border-b border-cyan-400/18 bg-[#050814]/84 backdrop-blur-xl shadow-[0_8px_32px_rgba(2,5,18,0.65)]">
            <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#06B6D4] via-[#6366F1] to-[#A855F7] text-white shadow-[0_0_20px_rgba(6,182,212,0.4)]">
                  <ShieldCheck className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-display text-sm font-extrabold tracking-tight text-white">
                      LINGUAVERSE AI
                    </span>
                    <span className="rounded-full border border-cyan-400/35 bg-cyan-500/12 px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase text-cyan-200">
                      Enterprise Admin
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400">
                    {adminUser.email} ·{' '}
                    <span className="font-mono text-slate-200">
                      {lang === 'bn'
                        ? ADMIN_ROLE_LABELS[adminUser.role].bn
                        : ADMIN_ROLE_LABELS[adminUser.role].en}
                    </span>
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={toggleLiteMode}
                  aria-pressed={liteMode}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                    liteMode
                      ? 'border-emerald-400/45 bg-emerald-500/15 text-emerald-200'
                      : 'border-cyan-400/22 bg-[#0B122B]/80 text-slate-200 hover:border-cyan-400/50'
                  }`}
                >
                  <Gauge className="h-3.5 w-3.5 text-[#06B6D4]" aria-hidden="true" />
                  <span>{liteMode ? 'Lite: On' : 'Lite Mode'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setLang(lang === 'en' ? 'bn' : 'en')}
                  className="rounded-full border border-cyan-400/22 bg-[#0B122B]/80 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-cyan-400/50 cursor-pointer"
                >
                  {lang === 'en' ? 'বাংলা' : 'English'}
                </button>
                <a
                  href="/"
                  className="inline-flex items-center gap-1.5 rounded-full border border-cyan-400/20 bg-[#0B122B]/80 px-3 py-1.5 text-xs font-medium text-slate-300 hover:border-cyan-400/45 hover:text-white"
                >
                  <span>{lang === 'bn' ? 'লার্নার অ্যাপ' : 'User App'}</span>
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
                <button
                  type="button"
                  onClick={() => void handleSignOut()}
                  disabled={signingOut}
                  className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/40 bg-rose-950/35 px-3 py-1.5 text-xs font-semibold text-rose-200 hover:bg-rose-900/45 disabled:opacity-60 cursor-pointer"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{lang === 'bn' ? 'সাইন আউট' : 'Sign Out'}</span>
                </button>
              </div>
            </div>
          </header>

          <main
            id="admin-main-content"
            className="relative z-10 mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 sm:py-8"
          >
            <AdminControlCenterPage standaloneAdmin={adminUser} />
          </main>
        </div>
      </AuthProvider>
    </CmsProvider>
  );
}
