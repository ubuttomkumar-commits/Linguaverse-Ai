import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Database,
  History,
  PauseCircle,
  Plus,
  RefreshCw,
  RotateCcw,
  Send,
  ShieldAlert,
  Sparkles,
  XCircle,
} from 'lucide-react';
import type { UILanguage } from '../../types/domain';
import {
  GAME_CEFR_LEVELS,
  GAME_SKILL_CATEGORIES,
  type GameCefrLevel,
  type GameSkillCategory,
} from '../../domain/learningGameEngine';
import type {
  ContentPipelineItemRecord,
  ContentSourceRecord,
  ContentSourceType,
  PipelineContentType,
  PipelineTransitionAction,
} from '../../domain/contentPipelineEngine';
import {
  createAdminContentSource,
  fetchAdminContentSources,
  fetchAdminPipelineItems,
  fetchAdminPipelineRevisions,
  ingestAdminPipelineCandidate,
  transitionAdminPipelineItem,
  triggerAdminFreshDailyDrop,
  type PipelineRevisionView,
} from '../../services/prd90Api';
import {
  MULTI_LANGUAGE_ZERO_TRACKS,
  type ZeroStartTargetLangCode,
} from '../../domain/multiLanguageZeroStartEngine';

interface AdminContentPipelineTabProps {
  lang: UILanguage;
  canManagePipeline: boolean;
}

export function AdminContentPipelineTab({
  lang,
  canManagePipeline,
}: AdminContentPipelineTabProps) {
  const [sources, setSources] = useState<ContentSourceRecord[]>([]);
  const [items, setItems] = useState<ContentPipelineItemRecord[]>([]);
  const [selectedRevisions, setSelectedRevisions] = useState<{
    itemId: string;
    revisions: PipelineRevisionView[];
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // New Source Form
  const [srcName, setSrcName] = useState('');
  const [srcType, setSrcType] = useState<ContentSourceType>('licensed');
  const [srcUrl, setSrcUrl] = useState('');
  const [srcLicense, setSrcLicense] = useState('CC-BY-4.0');
  const [srcAttribution, setSrcAttribution] = useState('');

  // Ingest Candidate Form
  const [candSourceId, setCandSourceId] = useState('');
  const [candTitleEn, setCandTitleEn] = useState('');
  const [candTitleBn, setCandTitleBn] = useState('');
  const [candSkill, setCandSkill] = useState<GameSkillCategory>('reading');
  const [candCefr, setCandCefr] = useState<GameCefrLevel>('B1');
  const [candType, setCandType] = useState<PipelineContentType>('lesson');
  const [candSummaryEn, setCandSummaryEn] = useState('');
  const [candPassageEn, setCandPassageEn] = useState('');

  // 1-Click Fresh Daily Drop state
  const [dropTargetLang, setDropTargetLang] = useState<ZeroStartTargetLangCode>('en');
  const [dropCefr, setDropCefr] = useState<'A1' | 'A2' | 'B1' | 'B2'>('B1');
  const [generatingDrop, setGeneratingDrop] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [srcRes, itemsRes] = await Promise.all([
        fetchAdminContentSources(),
        fetchAdminPipelineItems(),
      ]);
      setSources(srcRes.sources);
      setItems(itemsRes.items);
      if (srcRes.sources.length > 0 && !candSourceId) {
        setCandSourceId(srcRes.sources[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load content pipeline.');
    } finally {
      setLoading(false);
    }
  }, [candSourceId]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleAddSource = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManagePipeline) return;
    setError(null);
    setNotice(null);
    try {
      const res = await createAdminContentSource({
        name: srcName,
        sourceType: srcType,
        sourceUrl: srcUrl,
        licenseName: srcLicense,
        attributionText: srcAttribution,
      });
      setSources((prev) => [...prev, res.source]);
      setCandSourceId(res.source.id);
      setSrcName('');
      setSrcUrl('');
      setSrcAttribution('');
      setNotice(`Registered approved source "${res.source.name}".`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to register source.');
    }
  };

  const handleIngest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManagePipeline) return;
    setError(null);
    setNotice(null);
    try {
      const res = await ingestAdminPipelineCandidate({
        sourceId: candSourceId || sources[0]?.id,
        titleEn: candTitleEn,
        titleBn: candTitleBn || candTitleEn,
        skill: candSkill,
        cefrLevel: candCefr,
        contentType: candType,
        body: {
          summaryEn: candSummaryEn,
          passageEn: candPassageEn || undefined,
        },
      });
      setItems((prev) => [res.item, ...prev]);
      setCandTitleEn('');
      setCandTitleBn('');
      setCandSummaryEn('');
      setCandPassageEn('');
      setNotice(
        `Ingested "${res.item.titleEn}" — quality score ${res.item.qualityScore}/100 (${res.item.status}).`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ingestion failed.');
    }
  };

  const handleTransition = async (item: ContentPipelineItemRecord, action: PipelineTransitionAction) => {
    if (!canManagePipeline) return;
    setError(null);
    setNotice(null);
    try {
      const scheduledPublishAt =
        action === 'schedule'
          ? new Date(Date.now() + 60 * 60 * 1000).toISOString()
          : undefined;
      const res = await transitionAdminPipelineItem(item.id, {
        action,
        scheduledPublishAt,
        notes: `Admin ${action} via Content Pipeline Studio`,
      });
      setItems((prev) => prev.map((it) => (it.id === item.id ? res.item : it)));
      setNotice(`Item "${res.item.titleEn}" moved to "${res.item.status}" (v${res.item.version}).`);
    } catch (err) {
      setError(err instanceof Error ? err.message : `Failed to ${action} item.`);
    }
  };

  const handleViewRevisions = async (itemId: string) => {
    try {
      const res = await fetchAdminPipelineRevisions(itemId);
      setSelectedRevisions({ itemId, revisions: res.revisions });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to fetch revision history.');
    }
  };

  const handleGenerateFreshDailyDrop = async () => {
    if (!canManagePipeline || generatingDrop) return;
    setGeneratingDrop(true);
    setError(null);
    setNotice(null);
    try {
      const res = await triggerAdminFreshDailyDrop({
        targetLang: dropTargetLang,
        cefrLevel: dropCefr,
      });
      setItems((prev) => [res.item, ...prev.filter((x) => x.id !== res.item.id)]);
      setNotice(
        `Published fresh daily drop "${res.item.titleEn}" (${dropTargetLang.toUpperCase()} · ${dropCefr}) to the Live Fresh Today Feed.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate daily drop.');
    } finally {
      setGeneratingDrop(false);
    }
  };

  return (
    <div className="space-y-6" data-testid="admin-content-pipeline-tab">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-white">
            {lang === 'bn'
              ? 'অটোমেটিক কন্টেন্ট ইন্টেলিজেন্স পাইপলাইন'
              : 'Automatic Learning Content Pipeline'}
          </h2>
          <p className="text-xs text-slate-400">
            {lang === 'bn'
              ? 'অনুমোদিত সোর্স নিবন্ধন, মান যাচাই, ডুপ্লিকেট শনাক্তকরণ, হিউম্যান রিভিউ, শিডিউলড পাবলিশ এবং রোলব্যাক।'
              : 'SSRF-safe approved sources, license provenance, quality scoring, human approval gate, scheduled publishing, and rollback.'}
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
        <div className="rounded-xl border border-rose-500/40 bg-rose-950/30 px-4 py-3 text-xs text-rose-200">
          {error}
        </div>
      )}
      {notice && (
        <div className="rounded-xl border border-emerald-500/40 bg-emerald-950/30 px-4 py-3 text-xs text-emerald-200">
          {notice}
        </div>
      )}

      {/* 1-Click Fresh Daily Drop Generator (Promotes straight to Live Fresh Today Feed) */}
      {canManagePipeline && (
        <div
          data-testid="admin-fresh-daily-drop-bar"
          className="rounded-xl border border-sky-500/35 bg-gradient-to-r from-[#0E1B3A] via-[#111827] to-[#1A1335] p-5"
        >
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-300">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {lang === 'bn'
                    ? 'লাইভ অটো-ফ্রেশ কন্টেন্ট ইঞ্জিন'
                    : 'Live Zero-Boredom Daily Drop Publisher'}
                </span>
              </div>
              <h3 className="mt-1 text-sm font-bold text-white">
                {lang === 'bn'
                  ? '১-ক্লিকে নতুন দৈনিক গল্প ও ভোকাবুলারি ড্রপ প্রকাশ করুন'
                  : 'Generate & Publish Fresh Daily Story + Vocab Drop'}
              </h3>
              <p className="mt-0.5 text-xs text-slate-300">
                {lang === 'bn'
                  ? 'লাইসেন্স-যাচাইকৃত কন্টেন্ট পাইপলাইন ও অডিট লগসহ সরাসরি লার্নার ড্যাশবোর্ড এবং রিডারে লাইভ হবে।'
                  : 'Validates provenance, records an immutable audit log, and immediately promotes a fresh story to the learner dashboard and reader.'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <select
                aria-label="Target language for daily drop"
                data-testid="daily-drop-lang-select"
                value={dropTargetLang}
                onChange={(e) => setDropTargetLang(e.target.value as ZeroStartTargetLangCode)}
                className="rounded-lg border border-slate-700 bg-[#0A0F1C] px-3 py-2 text-xs font-semibold text-white"
              >
                {MULTI_LANGUAGE_ZERO_TRACKS.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.code.toUpperCase()} — {l.englishName}
                  </option>
                ))}
              </select>

              <select
                aria-label="CEFR level for daily drop"
                data-testid="daily-drop-cefr-select"
                value={dropCefr}
                onChange={(e) => setDropCefr(e.target.value as 'A1' | 'A2' | 'B1' | 'B2')}
                className="rounded-lg border border-slate-700 bg-[#0A0F1C] px-3 py-2 text-xs font-semibold text-white"
              >
                {(['A1', 'A2', 'B1', 'B2'] as const).map((lv) => (
                  <option key={lv} value={lv}>
                    CEFR {lv}
                  </option>
                ))}
              </select>

              <button
                type="button"
                data-testid="trigger-fresh-daily-drop-btn"
                disabled={generatingDrop}
                onClick={() => void handleGenerateFreshDailyDrop()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-sky-500 to-indigo-500 px-4 py-2 text-xs font-bold text-white shadow-sm hover:brightness-110 disabled:opacity-60 cursor-pointer"
              >
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {generatingDrop
                    ? lang === 'bn'
                      ? 'প্রকাশ হচ্ছে...'
                      : 'Publishing...'
                    : lang === 'bn'
                      ? 'আজকের ফ্রেশ ড্রপ প্রকাশ করুন'
                      : 'Generate & Publish Daily Drop'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Approved Sources Registry */}
      <div className="rounded-xl border border-slate-800 bg-[#111827] p-5 space-y-4">
        <div className="flex items-center gap-2 text-sm font-semibold text-white">
          <Database className="h-4 w-4 text-sky-400" aria-hidden="true" />
          <span>Approved Content Source Registry ({sources.length})</span>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {sources.map((src) => (
            <div
              key={src.id}
              className="rounded-lg border border-slate-800 bg-[#0A0F1C] p-3.5 text-xs"
            >
              <div className="font-semibold text-white">{src.name}</div>
              <div className="mt-1 text-slate-400">
                {src.sourceType} · {src.licenseName}
              </div>
              <div className="mt-1 truncate text-sky-400">{src.sourceUrl}</div>
              <div className="mt-1 text-[11px] text-slate-400">{src.attributionText}</div>
            </div>
          ))}
        </div>

        {canManagePipeline && (
          <form onSubmit={handleAddSource} className="grid grid-cols-1 gap-2.5 border-t border-slate-800 pt-4 sm:grid-cols-2">
            <input
              type="text"
              required
              value={srcName}
              onChange={(e) => setSrcName(e.target.value)}
              placeholder="Approved Source Name"
              className="rounded-lg border border-slate-700 bg-[#0A0F1C] px-3 py-2 text-xs text-white"
            />
            <select
              value={srcType}
              onChange={(e) => setSrcType(e.target.value as ContentSourceType)}
              className="rounded-lg border border-slate-700 bg-[#0A0F1C] px-3 py-2 text-xs text-white"
            >
              <option value="original">Original Editorial</option>
              <option value="public_domain">Public Domain</option>
              <option value="licensed">Licensed Provider</option>
              <option value="authorized_partner">Authorized Partner</option>
            </select>
            <input
              type="url"
              required
              value={srcUrl}
              onChange={(e) => setSrcUrl(e.target.value)}
              placeholder="Public HTTPS URL (SSRF-checked)"
              className="rounded-lg border border-slate-700 bg-[#0A0F1C] px-3 py-2 text-xs text-white"
            />
            <input
              type="text"
              required
              value={srcLicense}
              onChange={(e) => setSrcLicense(e.target.value)}
              placeholder="License (e.g., CC-BY-4.0)"
              className="rounded-lg border border-slate-700 bg-[#0A0F1C] px-3 py-2 text-xs text-white"
            />
            <input
              type="text"
              required
              value={srcAttribution}
              onChange={(e) => setSrcAttribution(e.target.value)}
              placeholder="Required Attribution Notice"
              className="rounded-lg border border-slate-700 bg-[#0A0F1C] px-3 py-2 text-xs text-white sm:col-span-2"
            />
            <div className="sm:col-span-2 flex justify-end">
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-sky-500 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Register Approved Source</span>
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Ingest New Content Candidate */}
      {canManagePipeline && (
        <form
          onSubmit={handleIngest}
          className="rounded-xl border border-slate-800 bg-[#111827] p-5 space-y-3"
        >
          <div className="text-sm font-semibold text-white">
            Ingest & Validate Learning Content Candidate
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <select
              value={candSourceId}
              onChange={(e) => setCandSourceId(e.target.value)}
              className="rounded-lg border border-slate-700 bg-[#0A0F1C] px-3 py-2 text-xs text-white sm:col-span-2"
            >
              {sources.map((s) => (
                <option key={s.id} value={s.id}>
                  Source: {s.name}
                </option>
              ))}
            </select>
            <select
              value={candType}
              onChange={(e) => setCandType(e.target.value as PipelineContentType)}
              className="rounded-lg border border-slate-700 bg-[#0A0F1C] px-3 py-2 text-xs text-white"
            >
              <option value="lesson">Lesson</option>
              <option value="reading_passage">Reading Passage</option>
              <option value="vocabulary_pack">Vocabulary Pack</option>
              <option value="exercise">Exercise</option>
              <option value="game_question_bank">Game Question Bank</option>
            </select>
            <input
              type="text"
              required
              value={candTitleEn}
              onChange={(e) => setCandTitleEn(e.target.value)}
              placeholder="Candidate Title (English)"
              className="rounded-lg border border-slate-700 bg-[#0A0F1C] px-3 py-2 text-xs text-white"
            />
            <input
              type="text"
              value={candTitleBn}
              onChange={(e) => setCandTitleBn(e.target.value)}
              placeholder="Candidate Title (Bangla)"
              className="rounded-lg border border-slate-700 bg-[#0A0F1C] px-3 py-2 text-xs text-white"
            />
            <div className="flex gap-2">
              <select
                value={candSkill}
                onChange={(e) => setCandSkill(e.target.value as GameSkillCategory)}
                className="flex-1 rounded-lg border border-slate-700 bg-[#0A0F1C] px-2.5 py-2 text-xs text-white"
              >
                {GAME_SKILL_CATEGORIES.map((sk) => (
                  <option key={sk} value={sk}>
                    {sk}
                  </option>
                ))}
              </select>
              <select
                value={candCefr}
                onChange={(e) => setCandCefr(e.target.value as GameCefrLevel)}
                className="w-24 rounded-lg border border-slate-700 bg-[#0A0F1C] px-2.5 py-2 text-xs text-white"
              >
                {GAME_CEFR_LEVELS.map((lv) => (
                  <option key={lv} value={lv}>
                    {lv}
                  </option>
                ))}
              </select>
            </div>
            <textarea
              required
              rows={2}
              value={candSummaryEn}
              onChange={(e) => setCandSummaryEn(e.target.value)}
              placeholder="Summary (English, min 15 chars — screened for safety & duplicates)"
              className="rounded-lg border border-slate-700 bg-[#0A0F1C] px-3 py-2 text-xs text-white sm:col-span-3"
            />
            <textarea
              rows={2}
              value={candPassageEn}
              onChange={(e) => setCandPassageEn(e.target.value)}
              placeholder="Optional graded reading passage (min 60 chars if reading_passage)"
              className="rounded-lg border border-slate-700 bg-[#0A0F1C] px-3 py-2 text-xs text-white sm:col-span-3"
            />
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-500 cursor-pointer"
            >
              <Send className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Run Validation & Submit to Review Queue</span>
            </button>
          </div>
        </form>
      )}

      {/* Review & Publishing Queue */}
      <div className="rounded-xl border border-slate-800 bg-[#111827] p-5 space-y-4">
        <div className="text-sm font-semibold text-white">
          Content Review & Publishing Queue ({items.length})
        </div>

        {loading ? (
          <p className="text-xs text-slate-400">Loading pipeline queue...</p>
        ) : items.length === 0 ? (
          <p className="text-xs text-slate-400">
            No candidates ingested yet. Submit a candidate above to start the human-approved pipeline.
          </p>
        ) : (
          <div className="space-y-3">
            {items.map((item) => (
              <div
                key={item.id}
                className="rounded-xl border border-slate-800 bg-[#0A0F1C] p-4 text-xs space-y-2"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="font-semibold text-white">
                      {item.titleEn}{' '}
                      <span className="font-normal text-slate-400">
                        · {item.cefrLevel} · {item.skill} · v{item.version}
                      </span>
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-400">
                      License: {item.licenseName} · Quality Score:{' '}
                      <span className="font-semibold text-emerald-400">{item.qualityScore}/100</span> · Status:{' '}
                      <span className="font-semibold text-sky-400">{item.status}</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleViewRevisions(item.id)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-2.5 py-1 text-[11px] text-slate-300 hover:text-white cursor-pointer"
                  >
                    <History className="h-3 w-3" aria-hidden="true" />
                    <span>Revisions</span>
                  </button>
                </div>

                {item.validationIssues.length > 0 && (
                  <div className="rounded-lg border border-amber-500/30 bg-amber-950/20 p-2 text-[11px] text-amber-200 flex items-start gap-1.5">
                    <ShieldAlert className="h-3.5 w-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{item.validationIssues.join(' ')}</span>
                  </div>
                )}

                {canManagePipeline && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {['pending_review', 'paused', 'rolled_back'].includes(item.status) && (
                      <button
                        type="button"
                        onClick={() => void handleTransition(item, 'approve')}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-600 cursor-pointer"
                      >
                        <CheckCircle2 className="h-3 w-3" aria-hidden="true" /> Approve
                      </button>
                    )}
                    {['approved', 'paused'].includes(item.status) && (
                      <button
                        type="button"
                        onClick={() => void handleTransition(item, 'schedule')}
                        className="inline-flex items-center gap-1 rounded-lg bg-indigo-700 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-indigo-600 cursor-pointer"
                      >
                        <Clock className="h-3 w-3" aria-hidden="true" /> Schedule (+1h)
                      </button>
                    )}
                    {['approved', 'scheduled', 'paused'].includes(item.status) && (
                      <button
                        type="button"
                        onClick={() => void handleTransition(item, 'publish')}
                        className="inline-flex items-center gap-1 rounded-lg bg-sky-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-sky-500 cursor-pointer"
                      >
                        <Send className="h-3 w-3" aria-hidden="true" /> Publish Now
                      </button>
                    )}
                    {['published', 'scheduled'].includes(item.status) && (
                      <button
                        type="button"
                        onClick={() => void handleTransition(item, 'pause')}
                        className="inline-flex items-center gap-1 rounded-lg border border-amber-500/50 px-2.5 py-1 text-[11px] font-semibold text-amber-300 hover:bg-amber-950/40 cursor-pointer"
                      >
                        <PauseCircle className="h-3 w-3" aria-hidden="true" /> Pause
                      </button>
                    )}
                    {['published', 'paused', 'scheduled'].includes(item.status) && (
                      <button
                        type="button"
                        onClick={() => void handleTransition(item, 'rollback')}
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-500/50 px-2.5 py-1 text-[11px] font-semibold text-rose-300 hover:bg-rose-950/40 cursor-pointer"
                      >
                        <RotateCcw className="h-3 w-3" aria-hidden="true" /> Rollback
                      </button>
                    )}
                    {['pending_review', 'approved', 'scheduled', 'paused'].includes(item.status) && (
                      <button
                        type="button"
                        onClick={() => void handleTransition(item, 'reject')}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-2.5 py-1 text-[11px] text-slate-300 hover:text-white cursor-pointer"
                      >
                        <XCircle className="h-3 w-3" aria-hidden="true" /> Reject
                      </button>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {selectedRevisions && (
          <div className="rounded-lg border border-slate-700 bg-[#090F22] p-4 text-xs space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-white">
                Revision History ({selectedRevisions.itemId})
              </span>
              <button
                type="button"
                onClick={() => setSelectedRevisions(null)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                Close
              </button>
            </div>
            <div className="space-y-1.5">
              {selectedRevisions.revisions.map((rev) => (
                <div
                  key={rev.id}
                  className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-1.5 text-[11px] text-slate-300"
                >
                  <span>
                    v{rev.version} · <strong className="text-sky-300">{rev.action}</strong> by{' '}
                    {rev.actorEmail}
                    {rev.notes ? ` — ${rev.notes}` : ''}
                  </span>
                  <span className="text-slate-500">{rev.createdAt}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
