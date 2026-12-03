import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  KeyRound,
  Layers,
  RefreshCw,
  Server,
  ShieldCheck,
  ShieldAlert,
  Zap,
} from 'lucide-react';
import type { UILanguage } from '../../types/domain';
import type {
  ProductionShieldReport,
  SecurityLayerId,
} from '../../domain/productionShieldEngine';
import {
  disableAdminMfa,
  fetchAdminSecurityShieldStatus,
  setupAdminMfa,
  verifyAdminMfa,
} from '../../services/adminEnterpriseApi';

interface AdminSecurityShieldWidgetProps {
  lang: UILanguage;
}

export function AdminSecurityShieldWidget({ lang }: AdminSecurityShieldWidgetProps) {
  const [report, setReport] = useState<ProductionShieldReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [expandedLayer, setExpandedLayer] = useState<SecurityLayerId | null>(
    'layer_01_input_injection'
  );

  // Admin TOTP MFA Enrollment State
  const [mfaSetup, setMfaSetup] = useState<{
    secretBase32: string;
    otpauthUri: string;
    recoveryCodes: string[];
  } | null>(null);
  const [mfaCode, setMfaCode] = useState('');
  const [mfaBusy, setMfaBusy] = useState(false);
  const [mfaNotice, setMfaNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [copiedKey, setCopiedKey] = useState(false);

  const loadStatus = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchAdminSecurityShieldStatus();
      if (res.report) setReport(res.report);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to load runtime security shield telemetry.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  const handleStartMfaSetup = async () => {
    setMfaBusy(true);
    setMfaNotice(null);
    try {
      const res = await setupAdminMfa();
      setMfaSetup({
        secretBase32: res.secretBase32,
        otpauthUri: res.otpauthUri,
        recoveryCodes: res.recoveryCodes,
      });
      setMfaCode('');
    } catch (err) {
      setMfaNotice({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to start MFA setup.',
      });
    } finally {
      setMfaBusy(false);
    }
  };

  const handleVerifyMfa = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mfaCode.trim()) return;
    setMfaBusy(true);
    setMfaNotice(null);
    try {
      await verifyAdminMfa(mfaCode.trim());
      setMfaSetup(null);
      setMfaCode('');
      setMfaNotice({
        type: 'ok',
        text:
          lang === 'bn'
            ? 'TOTP ২-ধাপ যাচাই সফলভাবে সক্রিয় হয়েছে (২০/২০ শিল্ড সম্পূর্ণ)!'
            : 'RFC 6238 TOTP MFA verified and activated for this admin account.',
      });
      await loadStatus();
    } catch (err) {
      setMfaNotice({
        type: 'err',
        text: err instanceof Error ? err.message : 'Invalid authenticator code.',
      });
    } finally {
      setMfaBusy(false);
    }
  };

  const handleDisableMfa = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mfaCode.trim()) return;
    setMfaBusy(true);
    setMfaNotice(null);
    try {
      await disableAdminMfa(mfaCode.trim());
      setMfaCode('');
      setMfaNotice({
        type: 'ok',
        text:
          lang === 'bn'
            ? 'এই অ্যাকাউন্ট থেকে TOTP ২-ধাপ যাচাই বন্ধ করা হয়েছে।'
            : 'TOTP MFA has been disabled for this admin account.',
      });
      await loadStatus();
    } catch (err) {
      setMfaNotice({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to disable MFA.',
      });
    } finally {
      setMfaBusy(false);
    }
  };

  const handleCopySecret = async () => {
    if (!mfaSetup?.secretBase32) return;
    try {
      await navigator.clipboard.writeText(mfaSetup.secretBase32);
      setCopiedKey(true);
      setTimeout(() => setCopiedKey(false), 1800);
    } catch {
      // Clipboard fallback ignored safely
    }
  };

  const score = report?.overallScore ?? 0;
  const maxScore = report?.maxScore ?? 20;
  const gradeColor =
    report?.grade === 'SHIELDED'
      ? 'text-emerald-400 border-emerald-500/40 bg-emerald-500/10'
      : report?.grade === 'HARDENED'
      ? 'text-cyan-300 border-cyan-500/40 bg-cyan-500/10'
      : 'text-amber-300 border-amber-500/40 bg-amber-500/10';

  return (
    <section
      data-testid="admin-security-shield-widget"
      className="rounded-2xl border border-cyan-500/25 bg-[#0B132B]/90 p-5 backdrop-blur-md"
    >
      {/* Header Row */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-cyan-400" aria-hidden="true" />
            <h2 className="text-base font-bold text-white">
              {lang === 'bn'
                ? '৪-স্তর ২০-পয়েন্ট প্রোডাকশন সিকিউরিটি শিল্ড ও স্কেলিং টেলিমেট্রি'
                : '4-Layer 20-Point Production Security Shield & Scaling Telemetry'}
            </h2>
          </div>
          <p className="mt-1 text-xs text-slate-400">
            {lang === 'bn'
              ? 'সরাসরি Cloudflare Worker, KV এজ ক্যাশ, সার্কিট ব্রেকার এবং অ্যাডমিন ২FA অবস্থা থেকে রিয়েল-টাইম যাচাইকৃত।'
              : 'Live server-evaluated runtime telemetry across Edge KV caching, AI circuit breaker failover, and all 20 security controls.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {report && (
            <span
              data-testid="security-shield-score"
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1 font-mono text-xs font-bold tabular-nums ${gradeColor}`}
            >
              <span>
                {score}/{maxScore}
              </span>
              <span>{report.grade}</span>
            </span>
          )}
          <button
            type="button"
            onClick={() => void loadStatus()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#070C1D] px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:border-cyan-500/50 hover:text-white disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>{lang === 'bn' ? 'রিফ্রেশ' : 'Refresh'}</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="mt-4 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200">
          {error}
        </div>
      )}

      {/* High-Scale Edge Architecture Strip */}
      {report && (
        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-xl border border-slate-800 bg-[#070C1D]/90 p-3.5">
            <div className="flex items-center justify-between text-[11px] font-medium text-slate-400">
              <span>{lang === 'bn' ? 'এজ লোড ব্যালেন্সিং' : 'Anycast Edge Routing'}</span>
              <Server className="h-3.5 w-3.5 text-cyan-400" aria-hidden="true" />
            </div>
            <p className="mt-1.5 font-mono text-sm font-bold text-white uppercase">
              {report.scaling.anycastEdgeRouting === 'active'
                ? 'CLOUDFLARE ANYCAST'
                : 'LOCAL DEV PARITY'}
            </p>
            <p className="mt-1 text-[11px] text-slate-400">
              Env: <span className="font-mono text-slate-300">{report.environment}</span> · D1{' '}
              {report.scaling.d1DatabaseBound ? 'Connected' : 'Offline'}
            </p>
          </div>

          <div className="rounded-xl border border-slate-800 bg-[#070C1D]/90 p-3.5">
            <div className="flex items-center justify-between text-[11px] font-medium text-slate-400">
              <span>{lang === 'bn' ? 'মাল্টি-টিয়ার KV এজ ক্যাশ' : 'Multi-Tier KV Edge Cache'}</span>
              <Zap className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
            </div>
            <p className="mt-1.5 font-mono text-sm font-bold text-white tabular-nums">
              {report.scaling.edgeCacheHits} HIT · {report.scaling.edgeCacheMisses} MISS
            </p>
            <p className="mt-1 text-[11px] text-slate-400">
              {report.scaling.cachedPublicEndpoints.length} public cached · private{' '}
              <span className="font-mono text-emerald-300">no-store</span>
            </p>
          </div>

          <div className="rounded-xl border border-slate-800 bg-[#070C1D]/90 p-3.5">
            <div className="flex items-center justify-between text-[11px] font-medium text-slate-400">
              <span>{lang === 'bn' ? 'AI সার্কিট ব্রেকার' : 'Gemini Circuit Breaker'}</span>
              <Activity className="h-3.5 w-3.5 text-violet-400" aria-hidden="true" />
            </div>
            <p
              className={`mt-1.5 font-mono text-sm font-bold uppercase ${
                report.scaling.geminiCircuit.state === 'closed'
                  ? 'text-emerald-400'
                  : report.scaling.geminiCircuit.state === 'half_open'
                  ? 'text-amber-300'
                  : 'text-rose-400'
              }`}
            >
              {report.scaling.geminiCircuit.state}
            </p>
            <p className="mt-1 text-[11px] text-slate-400">
              Fallback:{' '}
              <span className="font-mono text-slate-300">
                {report.scaling.geminiCircuit.failoverModel}
              </span>{' '}
              ({report.scaling.geminiCircuit.totalFailovers} failovers)
            </p>
          </div>

          <div className="rounded-xl border border-slate-800 bg-[#070C1D]/90 p-3.5">
            <div className="flex items-center justify-between text-[11px] font-medium text-slate-400">
              <span>{lang === 'bn' ? 'ক্রন ও রেট-লিমিট শিল্ড' : 'Cron & Rate-Limit KV'}</span>
              <Layers className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
            </div>
            <p className="mt-1.5 font-mono text-sm font-bold text-white">
              {report.scaling.cronAutoIngestionActive ? 'CRON ACTIVE' : 'MANUAL'}
            </p>
            <p className="mt-1 text-[11px] text-slate-400">
              Rate-Limit KV:{' '}
              <span className="font-mono text-slate-300">
                {report.scaling.rateLimitKvBound ? 'BOUND' : 'MEMORY-DEV'}
              </span>
            </p>
          </div>
        </div>
      )}

      {/* 4-Layer Expandable 20-Point Matrix */}
      {report && (
        <div className="mt-5 grid grid-cols-1 gap-3 lg:grid-cols-2">
          {report.layers.map((layer) => {
            const isOpen = expandedLayer === layer.id;
            const allPass = layer.passed === layer.total;
            return (
              <div
                key={layer.id}
                className="rounded-xl border border-slate-800 bg-[#070C1D]/95 overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => setExpandedLayer(isOpen ? null : layer.id)}
                  className="flex w-full items-center justify-between gap-2 px-4 py-3 text-left transition-colors hover:bg-slate-900/60"
                >
                  <div className="min-w-0">
                    <span className="font-mono text-[10px] font-semibold tracking-wider text-cyan-400">
                      {layer.code}
                    </span>
                    <h3 className="truncate text-xs font-bold text-white">
                      {lang === 'bn' ? layer.titleBn : layer.titleEn}
                    </h3>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <span
                      className={`font-mono text-xs font-bold tabular-nums ${
                        allPass ? 'text-emerald-400' : 'text-amber-300'
                      }`}
                    >
                      {layer.passed}/{layer.total}
                    </span>
                    {isOpen ? (
                      <ChevronUp className="h-4 w-4 text-slate-400" aria-hidden="true" />
                    ) : (
                      <ChevronDown className="h-4 w-4 text-slate-400" aria-hidden="true" />
                    )}
                  </div>
                </button>

                {isOpen && (
                  <ul className="divide-y divide-slate-800/80 border-t border-slate-800/80 px-4 py-2">
                    {layer.controls.map((ctrl) => (
                      <li key={ctrl.id} className="flex items-start gap-2.5 py-2.5 text-xs">
                        {ctrl.status === 'pass' ? (
                          <CheckCircle2
                            className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400"
                            aria-hidden="true"
                          />
                        ) : (
                          <ShieldAlert
                            className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${
                              ctrl.status === 'fail' ? 'text-rose-400' : 'text-amber-300'
                            }`}
                            aria-hidden="true"
                          />
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center justify-between gap-1">
                            <span className="font-semibold text-slate-100">
                              #{ctrl.id} {lang === 'bn' ? ctrl.titleBn : ctrl.titleEn}
                            </span>
                            <span className="font-mono text-[10px] text-slate-500">
                              {ctrl.code}
                            </span>
                          </div>
                          <p className="mt-0.5 text-[11px] leading-relaxed text-slate-400">
                            {lang === 'bn' ? ctrl.detailBn : ctrl.detailEn}
                          </p>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Shield #9: Admin TOTP 2FA (RFC 6238) Enrollment & Verification Panel */}
      {report && (
        <div
          data-testid="admin-mfa-panel"
          className="mt-5 rounded-xl border border-slate-800 bg-[#070C1D]/95 p-4"
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-2.5">
              <KeyRound className="mt-0.5 h-4 w-4 shrink-0 text-cyan-400" aria-hidden="true" />
              <div>
                <h3 className="text-xs font-bold text-white">
                  {lang === 'bn'
                    ? 'অ্যাডমিন TOTP ২-ধাপ যাচাই (Shield #9 — RFC 6238)'
                    : 'Admin Multi-Factor Authentication (Shield #9 — RFC 6238 TOTP)'}
                </h3>
                <p className="mt-0.5 text-[11px] text-slate-400">
                  {report.adminMfa.enrolled
                    ? lang === 'bn'
                      ? `সক্রিয় ও যাচাইকৃত · ${report.adminMfa.recoveryCodesRemaining}টি রিকভারি কোড সংরক্ষিত`
                      : `Active & verified (${report.adminMfa.recoveryCodesRemaining} recovery codes stored as SHA-256 hashes).`
                    : lang === 'bn'
                    ? 'Google Authenticator / 1Password / Authy যুক্ত করে অ্যাডমিন পোর্টালকে ২০/২০ শিল্ড করুন।'
                    : 'Pair Google Authenticator, 1Password, or Authy to reach 20/20 Shielded status.'}
                </p>
              </div>
            </div>

            {!report.adminMfa.enrolled && !mfaSetup && (
              <button
                type="button"
                onClick={() => void handleStartMfaSetup()}
                disabled={mfaBusy}
                className="shrink-0 rounded-lg border border-cyan-500/50 bg-cyan-500/15 px-3.5 py-1.5 text-xs font-semibold text-cyan-200 transition-colors hover:bg-cyan-500/25 disabled:opacity-50"
              >
                {lang === 'bn' ? 'TOTP ২FA এনরোল করুন' : 'Enroll TOTP 2FA'}
              </button>
            )}
          </div>

          {mfaNotice && (
            <div
              className={`mt-3 rounded-lg border px-3 py-2 text-xs ${
                mfaNotice.type === 'ok'
                  ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
                  : 'border-rose-500/40 bg-rose-500/10 text-rose-200'
              }`}
            >
              {mfaNotice.text}
            </div>
          )}

          {mfaSetup && !report.adminMfa.enrolled && (
            <div className="mt-4 space-y-3 border-t border-slate-800 pt-4 text-xs">
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <div className="rounded-lg border border-slate-800 bg-[#0B132B] p-3">
                  <p className="text-[11px] font-semibold text-slate-300">
                    {lang === 'bn' ? '১. সিক্রেট কী যোগ করুন' : '1. Add Secret Key to Authenticator App'}
                  </p>
                  <div className="mt-2 flex items-center justify-between gap-2 rounded bg-[#050814] px-2.5 py-2 font-mono text-[11px] text-cyan-300">
                    <span className="truncate">{mfaSetup.secretBase32}</span>
                    <button
                      type="button"
                      onClick={() => void handleCopySecret()}
                      className="inline-flex shrink-0 items-center gap-1 text-[11px] text-slate-300 hover:text-white"
                    >
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{copiedKey ? 'Copied' : 'Copy'}</span>
                    </button>
                  </div>
                  <p className="mt-2 break-all font-mono text-[10px] text-slate-500">
                    {mfaSetup.otpauthUri}
                  </p>
                </div>

                <div className="rounded-lg border border-slate-800 bg-[#0B132B] p-3">
                  <p className="text-[11px] font-semibold text-slate-300">
                    {lang === 'bn'
                      ? '২. রিকভারি কোড সংরক্ষণ করুন (একবার দেখানো হয়)'
                      : '2. Save Recovery Codes (Shown Once)'}
                  </p>
                  <div className="mt-2 grid grid-cols-2 gap-1.5 font-mono text-[11px] text-amber-200">
                    {mfaSetup.recoveryCodes.map((rc) => (
                      <span key={rc} className="rounded bg-[#050814] px-2 py-1 text-center">
                        {rc}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <form onSubmit={(e) => void handleVerifyMfa(e)} className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={mfaCode}
                  onChange={(e) => setMfaCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="Enter 6-digit TOTP code"
                  aria-label="6-digit TOTP verification code"
                  className="w-52 rounded-lg border border-slate-700 bg-[#050814] px-3 py-1.5 font-mono text-xs text-white placeholder-slate-500 focus:border-cyan-400 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={mfaBusy || mfaCode.length !== 6}
                  className="rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-500 disabled:opacity-50"
                >
                  {lang === 'bn' ? 'যাচাই ও সক্রিয় করুন' : 'Verify & Activate 2FA'}
                </button>
                <button
                  type="button"
                  onClick={() => setMfaSetup(null)}
                  className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-300 hover:text-white"
                >
                  {lang === 'bn' ? 'বাতিল' : 'Cancel'}
                </button>
              </form>
            </div>
          )}

          {report.adminMfa.enrolled && (
            <form
              onSubmit={(e) => void handleDisableMfa(e)}
              className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-800 pt-3"
            >
              <input
                type="text"
                value={mfaCode}
                onChange={(e) => setMfaCode(e.target.value)}
                placeholder="6-digit TOTP or recovery code to disable"
                aria-label="TOTP or recovery code to disable MFA"
                className="w-64 rounded-lg border border-slate-700 bg-[#050814] px-3 py-1.5 font-mono text-xs text-white placeholder-slate-500 focus:border-rose-400 focus:outline-none"
              />
              <button
                type="submit"
                disabled={mfaBusy || mfaCode.trim().length < 6}
                className="rounded-lg border border-rose-500/50 bg-rose-500/15 px-3 py-1.5 text-xs font-semibold text-rose-200 transition-colors hover:bg-rose-500/25 disabled:opacity-50"
              >
                {lang === 'bn' ? '২FA বন্ধ করুন' : 'Disable 2FA'}
              </button>
            </form>
          )}
        </div>
      )}
    </section>
  );
}
