import React, { useCallback, useEffect, useState } from 'react';
import {
  AudioWaveform,
  BookMarked,
  CheckCircle2,
  Plus,
  RefreshCw,
  Save,
  ShieldCheck,
  Volume2,
} from 'lucide-react';
import type { UILanguage } from '../../types/domain';
import { GAME_CEFR_LEVELS, type GameCefrLevel } from '../../domain/learningGameEngine';
import {
  createDefaultAcousticOpsConfig,
  createDefaultSrsVaultConfig,
  type AcousticOpsConfig,
  type AdminEnterpriseHudTelemetry,
  type SrsVaultConfig,
} from '../../domain/adminEnterpriseOpsEngine';
import {
  fetchAdminEnterpriseConfig,
  fetchAdminEnterpriseHud,
  saveAdminEnterpriseSection,
} from '../../services/adminEnterpriseApi';

interface AdminAcousticSrsTabProps {
  lang: UILanguage;
  canWriteAcoustic: boolean;
  canWriteSrs: boolean;
}

export function AdminAcousticSrsTab({
  lang,
  canWriteAcoustic,
  canWriteSrs,
}: AdminAcousticSrsTabProps) {
  const [acoustic, setAcoustic] = useState<AcousticOpsConfig>(() => createDefaultAcousticOpsConfig());
  const [srs, setSrs] = useState<SrsVaultConfig>(() => createDefaultSrsVaultConfig());
  const [hud, setHud] = useState<AdminEnterpriseHudTelemetry | null>(null);
  const [loading, setLoading] = useState(true);
  const [savingSection, setSavingSection] = useState<'acoustic' | 'srs' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Add Phrase to First/Selected SRS Deck
  const [selectedDeckId, setSelectedDeckId] = useState<string>('');
  const [newPhraseEn, setNewPhraseEn] = useState('');
  const [newGlossBn, setNewGlossBn] = useState('');
  const [newIpa, setNewIpa] = useState('');
  const [newContextEn, setNewContextEn] = useState('');
  const [newAudioUrl, setNewAudioUrl] = useState('');
  const [newCefr, setNewCefr] = useState<GameCefrLevel>('B1');

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [cfgRes, hudRes] = await Promise.all([
        fetchAdminEnterpriseConfig(),
        fetchAdminEnterpriseHud(),
      ]);
      setAcoustic(cfgRes.config.acoustic_ops);
      setSrs(cfgRes.config.srs_vault);
      setHud(hudRes.hud);
      if (cfgRes.config.srs_vault.decks.length > 0) {
        setSelectedDeckId((prev) =>
          cfgRes.config.srs_vault.decks.some((d) => d.id === prev)
            ? prev
            : cfgRes.config.srs_vault.decks[0].id
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load Acoustic Ops & SRS Vault.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleSaveAcoustic = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canWriteAcoustic) return;
    setSavingSection('acoustic');
    setError(null);
    setNotice(null);
    try {
      const res = await saveAdminEnterpriseSection('acoustic_ops', acoustic);
      setAcoustic(res.data);
      setNotice('Pronunciation & Accent-Fairness guardrails saved and logged.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save acoustic ops settings.');
    } finally {
      setSavingSection(null);
    }
  };

  const handleReviewPronunciationFlag = async (
    flagId: string,
    nextStatus: 'upheld_accent_fair' | 'confirmed_issue'
  ) => {
    if (!canWriteAcoustic) return;
    const updated: AcousticOpsConfig = {
      ...acoustic,
      falseFlags: acoustic.falseFlags.map((f) =>
        f.id === flagId
          ? { ...f, status: nextStatus, reviewedAt: new Date().toISOString() }
          : f
      ),
    };
    setSavingSection('acoustic');
    try {
      const res = await saveAdminEnterpriseSection('acoustic_ops', updated);
      setAcoustic(res.data);
      setNotice(`Updated pronunciation flag ${flagId} -> ${nextStatus}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update pronunciation flag.');
    } finally {
      setSavingSection(null);
    }
  };

  const handleSaveSrs = async (nextSrs: SrsVaultConfig) => {
    if (!canWriteSrs) return;
    setSavingSection('srs');
    setError(null);
    setNotice(null);
    try {
      const res = await saveAdminEnterpriseSection('srs_vault', nextSrs);
      setSrs(res.data);
      setNotice('SRS interval rules and collocation vault saved and logged.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save SRS Vault.');
    } finally {
      setSavingSection(null);
    }
  };

  const handleAddPhrase = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canWriteSrs || !newPhraseEn.trim()) return;
    const deckId = selectedDeckId || srs.decks[0]?.id;
    if (!deckId) return;
    const nextDecks = srs.decks.map((deck) =>
      deck.id === deckId
        ? {
            ...deck,
            updatedAt: new Date().toISOString(),
            items: [
              ...deck.items,
              {
                id: `srs_${Date.now()}`,
                phraseEn: newPhraseEn.trim(),
                glossBn: newGlossBn.trim(),
                ipa: newIpa.trim(),
                contextSentenceEn: newContextEn.trim(),
                audioClipUrl: newAudioUrl.trim(),
                cefrLevel: newCefr,
              },
            ],
          }
        : deck
    );
    await handleSaveSrs({ ...srs, decks: nextDecks });
    setNewPhraseEn('');
    setNewGlossBn('');
    setNewIpa('');
    setNewContextEn('');
    setNewAudioUrl('');
  };

  const activeDeck = srs.decks.find((d) => d.id === selectedDeckId) ?? srs.decks[0] ?? null;

  return (
    <div className="space-y-6" data-testid="admin-acoustic-srs-tab">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-white">
            {lang === 'bn'
              ? 'অ্যাকোস্টিক প্রনানসিয়েশন অপস এবং SRS কলোকেশন ভল্ট'
              : 'Pronunciation & Acoustic Ops + SRS Collocation Vault'}
          </h2>
          <p className="mt-1 text-xs text-slate-400">
            {lang === 'bn'
              ? 'STT ল্যাটেন্সি, অ্যাকসেন্ট-ফেয়ারনেস থ্রেশহোল্ড, ফলস-ফ্ল্যাগ রিভিউ এবং মেমোরি ইন্টারভাল ডেক পরিচালনা করুন।'
              : 'Monitor STT latency, calibrate accent-fairness guardrails for South Asian/global speakers, and manage active-recall SRS collocation decks.'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadAll()}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#0A0F1C] px-3 py-1.5 text-xs font-medium text-slate-200 hover:text-white cursor-pointer"
        >
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Refresh</span>
        </button>
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-rose-500/40 bg-rose-950/30 px-4 py-3 text-xs text-rose-200">
          {error}
        </div>
      )}
      {notice && (
        <div role="status" className="flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-950/30 px-4 py-3 text-xs text-emerald-200">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
          <span>{notice}</span>
        </div>
      )}

      {loading ? (
        <div className="rounded-xl border border-slate-800 bg-[#111827] p-6 text-xs text-slate-400">
          Loading Acoustic Ops & SRS Vault...
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
          {/* SECTION 1: ELSA-Inspired Pronunciation & Acoustic Ops Monitor */}
          <section className="space-y-4 rounded-xl border border-slate-800 bg-[#111827] p-5">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="inline-flex items-center gap-2 text-sm font-bold text-white">
                <AudioWaveform className="h-4 w-4 text-cyan-400" aria-hidden="true" />
                <span>Pronunciation & Acoustic Ops Monitor</span>
              </h3>
              <span className="font-mono text-[11px] text-emerald-300">Accent-Fair Mode</span>
            </div>

            <div className="grid grid-cols-3 gap-3 text-xs">
              <div className="rounded-lg border border-slate-800 bg-[#0A0F1C] p-3">
                <p className="text-[11px] text-slate-400">STT Events Logged</p>
                <p className="mt-1 font-mono text-lg font-bold text-white tabular-nums">
                  {hud?.aiHealth.sttEventsCount ?? 0}
                </p>
              </div>
              <div className="rounded-lg border border-slate-800 bg-[#0A0F1C] p-3">
                <p className="text-[11px] text-slate-400">Avg STT Latency</p>
                <p className="mt-1 font-mono text-lg font-bold text-cyan-300 tabular-nums">
                  {hud?.aiHealth.avgSttLatencyMs ?? 0}ms
                </p>
              </div>
              <div className="rounded-lg border border-slate-800 bg-[#0A0F1C] p-3">
                <p className="text-[11px] text-slate-400">Open Accent Flags</p>
                <p className="mt-1 font-mono text-lg font-bold text-amber-300 tabular-nums">
                  {acoustic.falseFlags.filter((f) => f.status === 'open').length}
                </p>
              </div>
            </div>

            <form onSubmit={handleSaveAcoustic} className="space-y-3 text-xs">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block space-y-1">
                  <span className="text-slate-300">
                    Intelligibility Threshold ({acoustic.intelligibilityThresholdPercent}%)
                  </span>
                  <input
                    type="range"
                    min={50}
                    max={95}
                    disabled={!canWriteAcoustic}
                    value={acoustic.intelligibilityThresholdPercent}
                    onChange={(e) =>
                      setAcoustic((prev) => ({
                        ...prev,
                        intelligibilityThresholdPercent: Number(e.target.value),
                      }))
                    }
                    className="w-full accent-sky-500"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-slate-300">Accent Fairness Calibration</span>
                  <select
                    disabled={!canWriteAcoustic}
                    value={acoustic.accentFairnessMode}
                    onChange={(e) =>
                      setAcoustic((prev) => ({
                        ...prev,
                        accentFairnessMode: e.target.value as AcousticOpsConfig['accentFairnessMode'],
                      }))
                    }
                    className="w-full rounded-lg border border-slate-700 bg-[#0A0F1C] px-3 py-2 text-xs text-white"
                  >
                    <option value="south_asian_inclusive">South Asian & Global Inclusive</option>
                    <option value="global_standard">Global Standard Intelligibility</option>
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="text-slate-300">STT Timeout (ms)</span>
                  <input
                    type="number"
                    min={3000}
                    max={30000}
                    step={500}
                    disabled={!canWriteAcoustic}
                    value={acoustic.sttTimeoutMs}
                    onChange={(e) =>
                      setAcoustic((prev) => ({ ...prev, sttTimeoutMs: Number(e.target.value) }))
                    }
                    className="w-full rounded-lg border border-slate-700 bg-[#0A0F1C] px-3 py-1.5 font-mono text-white"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-slate-300">Max Audio Clip (sec)</span>
                  <input
                    type="number"
                    min={15}
                    max={120}
                    disabled={!canWriteAcoustic}
                    value={acoustic.maxAudioSeconds}
                    onChange={(e) =>
                      setAcoustic((prev) => ({ ...prev, maxAudioSeconds: Number(e.target.value) }))
                    }
                    className="w-full rounded-lg border border-slate-700 bg-[#0A0F1C] px-3 py-1.5 font-mono text-white"
                  />
                </label>
              </div>

              <label className="flex items-center gap-2 text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  disabled={!canWriteAcoustic}
                  checked={acoustic.allowNonNativeProsodyVariance}
                  onChange={(e) =>
                    setAcoustic((prev) => ({
                      ...prev,
                      allowNonNativeProsodyVariance: e.target.checked,
                    }))
                  }
                  className="h-4 w-4 accent-sky-500"
                />
                <span>Never penalize natural South Asian / global accent rhythm when intelligible</span>
              </label>

              {canWriteAcoustic && (
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={savingSection === 'acoustic'}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-sky-500 disabled:opacity-50 cursor-pointer"
                  >
                    <Save className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{savingSection === 'acoustic' ? 'Saving...' : 'Save Acoustic Policy'}</span>
                  </button>
                </div>
              )}
            </form>

            {/* Learner-Reported False Pronunciation Flags Queue */}
            <div className="space-y-2 border-t border-slate-800 pt-4">
              <p className="text-xs font-semibold text-white">
                Learner-Reported False Pronunciation Flags ({acoustic.falseFlags.length})
              </p>
              {acoustic.falseFlags.length === 0 ? (
                <div className="rounded-lg border border-slate-800 bg-[#0A0F1C] p-3.5 text-xs text-slate-400">
                  No false pronunciation flags reported yet (0). When learners flag unfair accent scoring, review cases appear here.
                </div>
              ) : (
                <div className="space-y-2">
                  {acoustic.falseFlags.map((flag) => (
                    <div
                      key={flag.id}
                      className="rounded-lg border border-slate-800 bg-[#0A0F1C] p-3 text-xs space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-white">&ldquo;{flag.phrase}&rdquo;</span>
                        <span className="font-mono text-[11px] text-amber-300">{flag.status}</span>
                      </div>
                      <p className="text-slate-400">
                        {flag.reportedAccent} — {flag.reason}
                      </p>
                      {canWriteAcoustic && flag.status === 'open' && (
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => void handleReviewPronunciationFlag(flag.id, 'upheld_accent_fair')}
                            className="rounded bg-emerald-700 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-600 cursor-pointer"
                          >
                            Uphold Accent Fairness
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleReviewPronunciationFlag(flag.id, 'confirmed_issue')}
                            className="rounded border border-slate-700 px-2.5 py-1 text-[11px] text-slate-300 hover:text-white cursor-pointer"
                          >
                            Confirm Pronunciation Issue
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>

          {/* SECTION 2: Memrise-Inspired SRS & Collocation Vault */}
          <section className="space-y-4 rounded-xl border border-slate-800 bg-[#111827] p-5">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="inline-flex items-center gap-2 text-sm font-bold text-white">
                <BookMarked className="h-4 w-4 text-violet-400" aria-hidden="true" />
                <span>SRS & Collocation Vault</span>
              </h3>
              <span className="inline-flex items-center gap-1 font-mono text-[11px] text-emerald-300">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                Active Production Gate
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs">
              <label className="block space-y-1">
                <span className="text-slate-300">
                  SRS Interval Multiplier ({srs.intervalMultiplier}x)
                </span>
                <input
                  type="range"
                  min={0.5}
                  max={2.5}
                  step={0.1}
                  disabled={!canWriteSrs}
                  value={srs.intervalMultiplier}
                  onChange={(e) =>
                    setSrs((prev) => ({ ...prev, intervalMultiplier: Number(e.target.value) }))
                  }
                  className="w-full accent-violet-500"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-slate-300">Delayed Recall Gate (hours)</span>
                <input
                  type="number"
                  min={6}
                  max={168}
                  disabled={!canWriteSrs}
                  value={srs.delayedRecallHours}
                  onChange={(e) =>
                    setSrs((prev) => ({ ...prev, delayedRecallHours: Number(e.target.value) }))
                  }
                  className="w-full rounded-lg border border-slate-700 bg-[#0A0F1C] px-3 py-1.5 font-mono text-white"
                />
              </label>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <label className="flex items-center gap-2 text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  disabled={!canWriteSrs}
                  checked={srs.requireActiveProductionForMastery}
                  onChange={(e) =>
                    setSrs((prev) => ({
                      ...prev,
                      requireActiveProductionForMastery: e.target.checked,
                    }))
                  }
                  className="h-4 w-4 accent-violet-500"
                />
                <span>Require active sentence production before marking SRS Mastered</span>
              </label>
              {canWriteSrs && (
                <button
                  type="button"
                  disabled={savingSection === 'srs'}
                  onClick={() => void handleSaveSrs(srs)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-violet-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-violet-500 disabled:opacity-50 cursor-pointer"
                >
                  <Save className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{savingSection === 'srs' ? 'Saving...' : 'Save SRS Rules'}</span>
                </button>
              )}
            </div>

            {/* Phrase Deck Inspector & Add Item */}
            {activeDeck && (
              <div className="space-y-3 border-t border-slate-800 pt-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <select
                    value={activeDeck.id}
                    onChange={(e) => setSelectedDeckId(e.target.value)}
                    className="rounded-lg border border-slate-700 bg-[#0A0F1C] px-3 py-1.5 text-xs font-semibold text-white"
                  >
                    {srs.decks.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.titleEn} ({d.cefrLevel} · {d.items.length} phrases)
                      </option>
                    ))}
                  </select>
                </div>

                <div className="max-h-52 space-y-2 overflow-y-auto pr-1">
                  {activeDeck.items.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-lg border border-slate-800 bg-[#0A0F1C] p-3 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-white">{item.phraseEn}</span>
                        <span className="font-mono text-[11px] text-slate-400">
                          {item.ipa || 'IPA —'} · {item.cefrLevel}
                        </span>
                      </div>
                      <p className="mt-0.5 text-sky-300">{item.glossBn}</p>
                      <p className="mt-1 text-[11px] text-slate-400">{item.contextSentenceEn}</p>
                      {item.audioClipUrl && (
                        <p className="mt-1 inline-flex items-center gap-1 font-mono text-[10px] text-emerald-300">
                          <Volume2 className="h-3 w-3" aria-hidden="true" />
                          <span>{item.audioClipUrl}</span>
                        </p>
                      )}
                    </div>
                  ))}
                </div>

                {canWriteSrs && (
                  <form onSubmit={handleAddPhrase} className="grid grid-cols-1 gap-2 border-t border-slate-800 pt-3 sm:grid-cols-2">
                    <input
                      type="text"
                      required
                      value={newPhraseEn}
                      onChange={(e) => setNewPhraseEn(e.target.value)}
                      placeholder="Collocation / Phrase (EN)"
                      className="rounded-lg border border-slate-700 bg-[#0A0F1C] px-2.5 py-1.5 text-xs text-white"
                    />
                    <input
                      type="text"
                      required
                      value={newGlossBn}
                      onChange={(e) => setNewGlossBn(e.target.value)}
                      placeholder="বাংলা অর্থ (Bangla Gloss)"
                      className="rounded-lg border border-slate-700 bg-[#0A0F1C] px-2.5 py-1.5 text-xs text-white"
                    />
                    <input
                      type="text"
                      value={newIpa}
                      onChange={(e) => setNewIpa(e.target.value)}
                      placeholder="IPA (optional)"
                      className="rounded-lg border border-slate-700 bg-[#0A0F1C] px-2.5 py-1.5 text-xs text-white"
                    />
                    <select
                      value={newCefr}
                      onChange={(e) => setNewCefr(e.target.value as GameCefrLevel)}
                      className="rounded-lg border border-slate-700 bg-[#0A0F1C] px-2.5 py-1.5 text-xs text-white"
                    >
                      {GAME_CEFR_LEVELS.map((lv) => (
                        <option key={lv} value={lv}>
                          CEFR: {lv}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      required
                      value={newContextEn}
                      onChange={(e) => setNewContextEn(e.target.value)}
                      placeholder="Real-world context sentence (EN)"
                      className="rounded-lg border border-slate-700 bg-[#0A0F1C] px-2.5 py-1.5 text-xs text-white sm:col-span-2"
                    />
                    <input
                      type="url"
                      value={newAudioUrl}
                      onChange={(e) => setNewAudioUrl(e.target.value)}
                      placeholder="Optional HTTPS native audio clip URL"
                      className="rounded-lg border border-slate-700 bg-[#0A0F1C] px-2.5 py-1.5 text-xs text-white sm:col-span-2"
                    />
                    <div className="sm:col-span-2 flex justify-end">
                      <button
                        type="submit"
                        disabled={savingSection === 'srs'}
                        className="inline-flex items-center gap-1 rounded-lg bg-sky-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-500 disabled:opacity-50 cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Add Phrase to Deck</span>
                      </button>
                    </div>
                  </form>
                )}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
