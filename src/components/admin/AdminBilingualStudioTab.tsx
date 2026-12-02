import React, { useCallback, useEffect, useState } from 'react';
import { BookOpen, Eye, Languages, Plus, RefreshCw, Save, Trash2 } from 'lucide-react';
import type { UILanguage } from '../../types/domain';
import { GAME_CEFR_LEVELS, type GameCefrLevel } from '../../domain/learningGameEngine';
import type {
  BilingualDialogueRecord,
  BilingualDialogueTurn,
} from '../../domain/adminEnterpriseOpsEngine';
import {
  fetchAdminEnterpriseConfig,
  saveAdminEnterpriseSection,
} from '../../services/adminEnterpriseApi';

interface AdminBilingualStudioTabProps {
  lang: UILanguage;
  canWrite: boolean;
}

export function AdminBilingualStudioTab({ lang, canWrite }: AdminBilingualStudioTabProps) {
  const [dialogues, setDialogues] = useState<BilingualDialogueRecord[]>([]);
  const [selectedId, setSelectedId] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [previewGrammarOpen, setPreviewGrammarOpen] = useState(true);

  const loadConfig = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchAdminEnterpriseConfig();
      setDialogues(res.config.bilingual_dialogues);
      if (res.config.bilingual_dialogues.length > 0) {
        setSelectedId((prev) =>
          res.config.bilingual_dialogues.some((d) => d.id === prev)
            ? prev
            : res.config.bilingual_dialogues[0].id
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load bilingual dialogue studio.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadConfig();
  }, [loadConfig]);

  const activeDialogue = dialogues.find((d) => d.id === selectedId) ?? dialogues[0] ?? null;

  const updateActive = (patch: Partial<BilingualDialogueRecord>) => {
    if (!activeDialogue) return;
    setDialogues((prev) =>
      prev.map((d) => (d.id === activeDialogue.id ? { ...d, ...patch } : d))
    );
  };

  const updateTurn = (turnId: string, patch: Partial<BilingualDialogueTurn>) => {
    if (!activeDialogue) return;
    updateActive({
      turns: activeDialogue.turns.map((t) => (t.id === turnId ? { ...t, ...patch } : t)),
    });
  };

  const handleAddDialogue = () => {
    const newId = `dlg_${Date.now()}`;
    const created: BilingualDialogueRecord = {
      id: newId,
      titleEn: 'New Situational Dialogue',
      titleBn: 'নতুন বাস্তব সংলাপ',
      cefrLevel: 'A2',
      targetLocale: 'bn',
      situationEn: 'Real-world conversation practice linked to Transfer Lab.',
      culturalNoteEn: 'Explain pragmatic politeness and tone expectations.',
      culturalNoteBn: 'ভদ্রতা এবং বাস্তব কথোপকথনের প্রেক্ষাপট ব্যাখ্যা করুন।',
      grammarPopupTitleEn: 'Key Structure Rule',
      grammarPopupEn: 'Explain why this sentence structure works naturally.',
      grammarPopupBn: 'কেন এই বাক্য গঠনটি স্বাভাবিকভাবে কাজ করে তা ব্যাখ্যা করুন।',
      status: 'draft',
      turns: [
        {
          id: `turn_${Date.now()}_1`,
          speaker: 'Partner',
          textEn: 'How can I help you today?',
          textBn: 'আজ আমি আপনাকে কীভাবে সাহায্য করতে পারি?',
          grammarTipEn: 'Standard polite service opening.',
          grammarTipBn: 'ভদ্রভাবে কথোপকথন শুরুর অভিব্যক্তি।',
        },
      ],
      updatedAt: new Date().toISOString(),
      updatedBy: 'admin',
    };
    setDialogues((prev) => [created, ...prev]);
    setSelectedId(newId);
    setNotice(null);
  };

  const handleAddTurn = () => {
    if (!activeDialogue) return;
    const nextTurn: BilingualDialogueTurn = {
      id: `turn_${Date.now()}`,
      speaker: activeDialogue.turns.length % 2 === 0 ? 'Partner' : 'Learner',
      textEn: '',
      textBn: '',
      grammarTipEn: '',
      grammarTipBn: '',
    };
    updateActive({ turns: [...activeDialogue.turns, nextTurn] });
  };

  const handleRemoveTurn = (turnId: string) => {
    if (!activeDialogue) return;
    updateActive({ turns: activeDialogue.turns.filter((t) => t.id !== turnId) });
  };

  const handleSaveAll = async () => {
    if (!canWrite) return;
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const res = await saveAdminEnterpriseSection('bilingual_dialogues', dialogues);
      setDialogues(res.data);
      setNotice(
        lang === 'bn'
          ? 'দ্বিভাষিক সংলাপ ও গ্রামার পপআপ সার্ভার ডাটাবেসে সংরক্ষিত এবং অডিট লগে যুক্ত হয়েছে।'
          : 'Bilingual dialogues, cultural notes, and inline grammar popups saved and audit logged.'
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save bilingual dialogues.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6" data-testid="admin-bilingual-studio-tab">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-bold text-white">
            <Languages className="h-5 w-5 text-sky-400" aria-hidden="true" />
            <span>
              {lang === 'bn'
                ? 'দ্বিভাষিক সংলাপ ও গ্রামার স্টুডিও'
                : 'Bilingual Dialogue & Grammar Studio'}
            </span>
          </h2>
          <p className="mt-1 text-xs text-slate-400">
            {lang === 'bn'
              ? 'পাশাপাশি English + বাংলা সংলাপ, কালচারাল নোট এবং ইনলাইন গ্রামার পপআপ সম্পাদনা ও লাইভ প্রিভিউ করুন।'
              : 'Author side-by-side English + Bangla situational dialogues, cultural notes, and inline grammar popups with live learner preview.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void loadConfig()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#0A0F1C] px-3 py-1.5 text-xs font-medium text-slate-200 hover:text-white cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Refresh</span>
          </button>
          {canWrite && (
            <>
              <button
                type="button"
                onClick={handleAddDialogue}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#0A0F1C] px-3 py-1.5 text-xs font-semibold text-sky-300 hover:border-sky-500 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>New Dialogue</span>
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSaveAll()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-sky-500 disabled:opacity-50 cursor-pointer"
              >
                <Save className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{saving ? 'Saving...' : 'Save & Publish'}</span>
              </button>
            </>
          )}
        </div>
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-rose-500/40 bg-rose-950/30 px-4 py-3 text-xs text-rose-200">
          {error}
        </div>
      )}
      {notice && (
        <div role="status" className="rounded-xl border border-emerald-500/40 bg-emerald-950/30 px-4 py-3 text-xs text-emerald-200">
          {notice}
        </div>
      )}

      {loading ? (
        <div className="rounded-xl border border-slate-800 bg-[#111827] p-6 text-xs text-slate-400">
          Loading bilingual dialogue studio...
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
          {/* Dialogue List Rail */}
          <div className="space-y-2 xl:col-span-3">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Dialogues ({dialogues.length})
            </p>
            {dialogues.map((dlg) => {
              const selected = activeDialogue?.id === dlg.id;
              return (
                <button
                  key={dlg.id}
                  type="button"
                  onClick={() => setSelectedId(dlg.id)}
                  className={`w-full rounded-xl border p-3 text-left text-xs transition-colors cursor-pointer ${
                    selected
                      ? 'border-sky-500 bg-sky-500/10 text-white'
                      : 'border-slate-800 bg-[#111827] text-slate-300 hover:border-slate-700'
                  }`}
                >
                  <div className="font-semibold truncate">{dlg.titleEn}</div>
                  <div className="mt-1 font-mono text-[11px] text-slate-400">
                    {dlg.cefrLevel} · {dlg.targetLocale.toUpperCase()} · {dlg.status}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Side-by-Side Bilingual Editor */}
          {activeDialogue && (
            <div className="min-w-0 space-y-4 overflow-hidden rounded-xl border border-slate-800 bg-[#111827] p-5 xl:col-span-5">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <input
                  type="text"
                  disabled={!canWrite}
                  value={activeDialogue.titleEn}
                  onChange={(e) => updateActive({ titleEn: e.target.value })}
                  placeholder="Dialogue Title (EN)"
                  className="w-full min-w-0 rounded-lg border border-slate-700 bg-[#0A0F1C] px-3 py-2 text-xs text-white"
                />
                <input
                  type="text"
                  disabled={!canWrite}
                  value={activeDialogue.titleBn}
                  onChange={(e) => updateActive({ titleBn: e.target.value })}
                  placeholder="সংলাপের শিরোনাম (বাংলা)"
                  className="w-full min-w-0 rounded-lg border border-slate-700 bg-[#0A0F1C] px-3 py-2 text-xs text-white"
                />
                <div className="grid grid-cols-1 gap-2 sm:col-span-2 sm:grid-cols-3">
                  <select
                    disabled={!canWrite}
                    value={activeDialogue.cefrLevel}
                    onChange={(e) => updateActive({ cefrLevel: e.target.value as GameCefrLevel })}
                    className="w-full min-w-0 rounded-lg border border-slate-700 bg-[#0A0F1C] px-2.5 py-2 text-xs text-white"
                  >
                    {GAME_CEFR_LEVELS.map((lvl) => (
                      <option key={lvl} value={lvl}>
                        CEFR: {lvl}
                      </option>
                    ))}
                  </select>
                  <select
                    disabled={!canWrite}
                    value={activeDialogue.targetLocale}
                    onChange={(e) =>
                      updateActive({
                        targetLocale: e.target.value as BilingualDialogueRecord['targetLocale'],
                      })
                    }
                    className="w-full min-w-0 rounded-lg border border-slate-700 bg-[#0A0F1C] px-2.5 py-2 text-xs text-white"
                  >
                    <option value="bn">Bangla (BN)</option>
                    <option value="hi">Hindi (HI)</option>
                    <option value="ur">Urdu (UR)</option>
                    <option value="es">Spanish (ES)</option>
                  </select>
                  <select
                    disabled={!canWrite}
                    value={activeDialogue.status}
                    onChange={(e) =>
                      updateActive({ status: e.target.value as 'draft' | 'published' })
                    }
                    className="w-full min-w-0 rounded-lg border border-slate-700 bg-[#0A0F1C] px-2.5 py-2 text-xs text-white"
                  >
                    <option value="published">Published</option>
                    <option value="draft">Draft</option>
                  </select>
                </div>
              </div>

              <input
                type="text"
                disabled={!canWrite}
                value={activeDialogue.situationEn}
                onChange={(e) => updateActive({ situationEn: e.target.value })}
                placeholder="Real-world situation context"
                className="w-full rounded-lg border border-slate-700 bg-[#0A0F1C] px-3 py-2 text-xs text-white"
              />

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <textarea
                  rows={2}
                  disabled={!canWrite}
                  value={activeDialogue.culturalNoteEn}
                  onChange={(e) => updateActive({ culturalNoteEn: e.target.value })}
                  placeholder="Cultural Note (English)"
                  className="rounded-lg border border-slate-700 bg-[#0A0F1C] px-3 py-2 text-xs text-white"
                />
                <textarea
                  rows={2}
                  disabled={!canWrite}
                  value={activeDialogue.culturalNoteBn}
                  onChange={(e) => updateActive({ culturalNoteBn: e.target.value })}
                  placeholder="কালচারাল নোট (বাংলা)"
                  className="rounded-lg border border-slate-700 bg-[#0A0F1C] px-3 py-2 text-xs text-white"
                />
              </div>

              <div className="space-y-2 rounded-lg border border-slate-800 bg-[#0A0F1C] p-3">
                <p className="text-[11px] font-semibold text-indigo-300">Inline Grammar Popup</p>
                <input
                  type="text"
                  disabled={!canWrite}
                  value={activeDialogue.grammarPopupTitleEn}
                  onChange={(e) => updateActive({ grammarPopupTitleEn: e.target.value })}
                  placeholder="Grammar Popup Heading"
                  className="w-full rounded-lg border border-slate-700 bg-[#111827] px-3 py-1.5 text-xs text-white"
                />
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <textarea
                    rows={2}
                    disabled={!canWrite}
                    value={activeDialogue.grammarPopupEn}
                    onChange={(e) => updateActive({ grammarPopupEn: e.target.value })}
                    placeholder="Why this sentence works (EN)"
                    className="rounded-lg border border-slate-700 bg-[#111827] px-3 py-1.5 text-xs text-white"
                  />
                  <textarea
                    rows={2}
                    disabled={!canWrite}
                    value={activeDialogue.grammarPopupBn}
                    onChange={(e) => updateActive({ grammarPopupBn: e.target.value })}
                    placeholder="গ্রামার ব্যাখ্যা (বাংলা)"
                    className="rounded-lg border border-slate-700 bg-[#111827] px-3 py-1.5 text-xs text-white"
                  />
                </div>
              </div>

              {/* Dialogue Turns */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-white">
                    Dialogue Turns ({activeDialogue.turns.length})
                  </span>
                  {canWrite && (
                    <button
                      type="button"
                      onClick={handleAddTurn}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-2.5 py-1 text-[11px] text-sky-300 hover:border-sky-500 cursor-pointer"
                    >
                      <Plus className="h-3 w-3" aria-hidden="true" />
                      <span>Add Turn</span>
                    </button>
                  )}
                </div>
                {activeDialogue.turns.map((turn, idx) => (
                  <div
                    key={turn.id}
                    className="space-y-2 rounded-lg border border-slate-800 bg-[#0A0F1C] p-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <input
                        type="text"
                        disabled={!canWrite}
                        value={turn.speaker}
                        onChange={(e) => updateTurn(turn.id, { speaker: e.target.value })}
                        placeholder={`Speaker #${idx + 1}`}
                        className="w-36 rounded border border-slate-700 bg-[#111827] px-2 py-1 text-xs font-semibold text-white"
                      />
                      {canWrite && activeDialogue.turns.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveTurn(turn.id)}
                          className="text-slate-400 hover:text-rose-400 cursor-pointer"
                          aria-label="Remove turn"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <input
                        type="text"
                        disabled={!canWrite}
                        value={turn.textEn}
                        onChange={(e) => updateTurn(turn.id, { textEn: e.target.value })}
                        placeholder="English line"
                        className="rounded border border-slate-700 bg-[#111827] px-2.5 py-1.5 text-xs text-white"
                      />
                      <input
                        type="text"
                        disabled={!canWrite}
                        value={turn.textBn}
                        onChange={(e) => updateTurn(turn.id, { textBn: e.target.value })}
                        placeholder="বাংলা অনুবাদ"
                        className="rounded border border-slate-700 bg-[#111827] px-2.5 py-1.5 text-xs text-white"
                      />
                      <input
                        type="text"
                        disabled={!canWrite}
                        value={turn.grammarTipEn}
                        onChange={(e) => updateTurn(turn.id, { grammarTipEn: e.target.value })}
                        placeholder="Inline grammar tip (EN)"
                        className="rounded border border-slate-800 bg-[#111827] px-2.5 py-1 text-[11px] text-slate-300 sm:col-span-2"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Live Learner Preview Panel */}
          {activeDialogue && (
            <div className="space-y-4 rounded-xl border border-slate-800 bg-[#0B132B] p-5 xl:col-span-4">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-300">
                  <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Live Learner Preview</span>
                </span>
                <span className="font-mono text-[11px] text-slate-400">
                  {activeDialogue.cefrLevel}
                </span>
              </div>

              <div>
                <h3 className="text-sm font-bold text-white">{activeDialogue.titleEn}</h3>
                <p className="text-xs text-sky-300">{activeDialogue.titleBn}</p>
                <p className="mt-1.5 text-xs text-slate-400">{activeDialogue.situationEn}</p>
              </div>

              <div className="space-y-2.5">
                {activeDialogue.turns.map((turn) => (
                  <div
                    key={turn.id}
                    className="rounded-lg border border-slate-800 bg-[#070C1D] p-3 text-xs"
                  >
                    <p className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
                      {turn.speaker}
                    </p>
                    <p className="mt-1 font-medium text-white">{turn.textEn || '...'}</p>
                    <p className="mt-0.5 text-sky-300/90">{turn.textBn || '...'}</p>
                    {turn.grammarTipEn && (
                      <p className="mt-1.5 border-t border-slate-800 pt-1.5 text-[11px] text-amber-200/90">
                        {turn.grammarTipEn}
                      </p>
                    )}
                  </div>
                ))}
              </div>

              <div className="rounded-lg border border-indigo-500/30 bg-indigo-950/20 p-3 text-xs">
                <button
                  type="button"
                  onClick={() => setPreviewGrammarOpen((v) => !v)}
                  className="flex w-full items-center justify-between font-semibold text-indigo-200 cursor-pointer"
                >
                  <span className="inline-flex items-center gap-1.5">
                    <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{activeDialogue.grammarPopupTitleEn}</span>
                  </span>
                  <span className="text-[11px]">{previewGrammarOpen ? 'Hide' : 'Show'}</span>
                </button>
                {previewGrammarOpen && (
                  <div className="mt-2 space-y-1.5 text-[11px] text-slate-300">
                    <p>{activeDialogue.grammarPopupEn}</p>
                    <p className="text-sky-200/90">{activeDialogue.grammarPopupBn}</p>
                  </div>
                )}
              </div>

              <div className="rounded-lg border border-slate-800 bg-[#070C1D] p-3 text-[11px] text-slate-300">
                <p className="font-semibold text-white">Cultural Context</p>
                <p className="mt-1">{activeDialogue.culturalNoteEn}</p>
                <p className="mt-1 text-slate-400">{activeDialogue.culturalNoteBn}</p>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
