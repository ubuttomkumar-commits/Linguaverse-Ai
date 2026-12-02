import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Copy, Edit3, Flame, Gamepad2, Plus, RefreshCw, Save, ShieldCheck, X } from 'lucide-react';
import type { UILanguage } from '../../types/domain';
import {
  GAME_CEFR_LEVELS,
  GAME_SKILL_CATEGORIES,
  type GameCefrLevel,
  type GameDifficulty,
  type GameRealmId,
  type GameSkillCategory,
  type LearningGameDefinition,
} from '../../domain/learningGameEngine';
import { LEARNING_WORLD_REALMS } from '../../domain/learningWorldEngine';
import {
  createDefaultLiveOpsConfig,
  type AdminEnterpriseHudTelemetry,
  type LiveOpsGamificationConfig,
} from '../../domain/adminEnterpriseOpsEngine';
import {
  createAdminManagedGame,
  fetchAdminManagedGames,
  patchAdminManagedGame,
} from '../../services/prd90Api';
import {
  cloneAdminManagedGame,
  fetchAdminEnterpriseConfig,
  fetchAdminEnterpriseHud,
  saveAdminEnterpriseSection,
} from '../../services/adminEnterpriseApi';

interface AdminGamesTabProps {
  lang: UILanguage;
  canManageGames: boolean;
}

export function AdminGamesTab({ lang, canManageGames }: AdminGamesTabProps) {
  const [games, setGames] = useState<LearningGameDefinition[]>([]);
  const [skillFilter, setSkillFilter] = useState<'all' | GameSkillCategory>('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Inline Edit Game State
  const [editingGameId, setEditingGameId] = useState<string | null>(null);
  const [editTitleEn, setEditTitleEn] = useState('');
  const [editTitleBn, setEditTitleBn] = useState('');
  const [editDescEn, setEditDescEn] = useState('');
  const [editSkill, setEditSkill] = useState<GameSkillCategory>('vocabulary');
  const [editCefr, setEditCefr] = useState<GameCefrLevel>('B1');
  const [editDifficulty, setEditDifficulty] = useState<GameDifficulty>('standard');
  const [editRealmId, setEditRealmId] = useState<GameRealmId>('word_island');
  const [editMaxXp, setEditMaxXp] = useState(60);
  const [editPassThreshold, setEditPassThreshold] = useState(60);
  const [editStatus, setEditStatus] = useState<LearningGameDefinition['publishedStatus']>('published');
  const [updatingEdit, setUpdatingEdit] = useState(false);

  // Create Game Form
  const [titleEn, setTitleEn] = useState('');
  const [titleBn, setTitleBn] = useState('');
  const [descriptionEn, setDescriptionEn] = useState('');
  const [skill, setSkill] = useState<GameSkillCategory>('vocabulary');
  const [cefrLevel, setCefrLevel] = useState<GameCefrLevel>('B1');
  const [difficulty, setDifficulty] = useState<GameDifficulty>('standard');
  const [realmId, setRealmId] = useState<GameRealmId>('word_island');
  const [objectiveEn, setObjectiveEn] = useState('');
  const [maxXpReward, setMaxXpReward] = useState(60);
  const [promptEn, setPromptEn] = useState('');
  const [optionsCsv, setOptionsCsv] = useState('');
  const [acceptedAnswer, setAcceptedAnswer] = useState('');
  const [explanationEn, setExplanationEn] = useState('');
  const [saving, setSaving] = useState(false);

  // LiveOps & Gamification Studio State
  const [liveOps, setLiveOps] = useState<LiveOpsGamificationConfig>(() => createDefaultLiveOpsConfig());
  const [funnel, setFunnel] = useState<AdminEnterpriseHudTelemetry['gameFunnel'] | null>(null);
  const [savingLiveOps, setSavingLiveOps] = useState(false);
  const [cloningId, setCloningId] = useState<string | null>(null);

  const visibleGames = useMemo(
    () => (skillFilter === 'all' ? games : games.filter((g) => g.skill === skillFilter)),
    [games, skillFilter]
  );

  const loadGames = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [res, cfgRes, hudRes] = await Promise.all([
        fetchAdminManagedGames(),
        fetchAdminEnterpriseConfig().catch(() => null),
        fetchAdminEnterpriseHud().catch(() => null),
      ]);
      setGames(res.games);
      if (cfgRes?.config?.liveops) setLiveOps(cfgRes.config.liveops);
      if (hudRes?.hud?.gameFunnel) setFunnel(hudRes.hud.gameFunnel);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load learning games.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadGames();
  }, [loadGames]);

  const handleSaveLiveOps = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManageGames) return;
    setSavingLiveOps(true);
    setError(null);
    setNotice(null);
    try {
      const res = await saveAdminEnterpriseSection('liveops', liveOps);
      setLiveOps(res.data);
      setNotice('LiveOps XP multiplier, Streak Freeze, and Quest rules saved and audit logged.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save LiveOps rules.');
    } finally {
      setSavingLiveOps(false);
    }
  };

  const handleCloneGame = async (game: LearningGameDefinition) => {
    if (!canManageGames) return;
    setCloningId(game.id);
    setError(null);
    setNotice(null);
    try {
      const res = await cloneAdminManagedGame(game.id, 'Copy');
      setGames((prev) => [...prev, res.game]);
      setNotice(`Cloned "${game.titleEn}" into draft "${res.game.titleEn}" (${res.game.id}).`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to clone learning game.');
    } finally {
      setCloningId(null);
    }
  };

  const handleToggleStatus = async (game: LearningGameDefinition) => {
    if (!canManageGames) return;
    setError(null);
    setNotice(null);
    const nextStatus = game.publishedStatus === 'published' ? 'paused' : 'published';
    try {
      const res = await patchAdminManagedGame(game.id, { publishedStatus: nextStatus });
      setGames((prev) => prev.map((g) => (g.id === game.id ? res.game : g)));
      setNotice(`Updated "${res.game.titleEn}" status to ${res.game.publishedStatus} (v${res.game.version}).`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update game status.');
    }
  };

  const openEditGame = (game: LearningGameDefinition) => {
    setEditingGameId(game.id);
    setEditTitleEn(game.titleEn);
    setEditTitleBn(game.titleBn);
    setEditDescEn(game.descriptionEn);
    setEditSkill(game.skill);
    setEditCefr(game.cefrLevel);
    setEditDifficulty(game.difficulty);
    setEditRealmId(game.realmId);
    setEditMaxXp(game.maxXpReward);
    setEditPassThreshold(game.passThresholdPercent);
    setEditStatus(game.publishedStatus);
    setError(null);
    setNotice(null);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManageGames || !editingGameId) return;
    setUpdatingEdit(true);
    setError(null);
    setNotice(null);
    try {
      const res = await patchAdminManagedGame(editingGameId, {
        titleEn: editTitleEn,
        titleBn: editTitleBn,
        descriptionEn: editDescEn,
        skill: editSkill,
        cefrLevel: editCefr,
        difficulty: editDifficulty,
        realmId: editRealmId,
        maxXpReward: editMaxXp,
        passThresholdPercent: editPassThreshold,
        publishedStatus: editStatus,
      });
      setGames((prev) => prev.map((g) => (g.id === editingGameId ? res.game : g)));
      setNotice(`Saved changes to "${res.game.titleEn}" (v${res.game.version}) with audit log.`);
      setEditingGameId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save game edits.');
    } finally {
      setUpdatingEdit(false);
    }
  };

  const handleCreateGame = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManageGames) return;
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const options = optionsCsv
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const res = await createAdminManagedGame({
        titleEn,
        titleBn: titleBn || titleEn,
        descriptionEn,
        skill,
        cefrLevel,
        difficulty,
        realmId,
        learningObjectives: [objectiveEn],
        maxXpReward,
        passThresholdPercent: 60,
        publishedStatus: 'published',
        questions: [
          {
            format: options.length >= 2 ? 'multiple_choice' : 'fill_repair',
            promptEn,
            options: options.length >= 2 ? options : undefined,
            acceptedAnswers: [acceptedAnswer],
            explanationEn,
          },
        ],
      });
      setGames((prev) => [...prev, res.game]);
      setNotice(`Published new learning game "${res.game.titleEn}" (${res.game.id}).`);
      setTitleEn('');
      setTitleBn('');
      setDescriptionEn('');
      setObjectiveEn('');
      setPromptEn('');
      setOptionsCsv('');
      setAcceptedAnswer('');
      setExplanationEn('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create learning game.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6" data-testid="admin-games-tab">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-white">
            {lang === 'bn' ? 'লার্নিং গেমস ম্যানেজার' : 'Learning Games Manager'}
          </h2>
          <p className="text-xs text-slate-400">
            {lang === 'bn'
              ? 'সার্ভার-ভেরিফাইড গেম ক্যাটালগ, XP সীমা এবং ৩ডি ওয়ার্ল্ড রেলম সংযোগ পরিচালনা করুন।'
              : 'Manage skill-mapped games, server-verified XP caps, difficulty tiers, and 3D World realm bindings.'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadGames()}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#0A0F1C] px-3 py-1.5 text-xs font-medium text-slate-200 hover:text-white cursor-pointer"
        >
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{lang === 'bn' ? 'রিফ্রেশ' : 'Refresh'}</span>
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

      {/* LiveOps Gamification Studio & Real Completion/Drop-Off Funnel */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <form
          onSubmit={handleSaveLiveOps}
          data-testid="admin-liveops-studio"
          className="space-y-3 rounded-xl border border-slate-800 bg-[#111827] p-4 xl:col-span-7"
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-300">
              <Flame className="h-3.5 w-3.5" aria-hidden="true" />
              <span>LiveOps & Gamification Rules</span>
            </h3>
            <span className="font-mono text-[11px] text-slate-400">
              Event: {liveOps.scheduledEventStatus}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
            <label className="space-y-1">
              <span className="text-[11px] text-slate-400">XP Multiplier</span>
              <input
                type="number"
                step={0.1}
                min={0.5}
                max={3.0}
                disabled={!canManageGames}
                value={liveOps.xpMultiplier}
                onChange={(e) => setLiveOps((p) => ({ ...p, xpMultiplier: Number(e.target.value) }))}
                className="w-full rounded-lg border border-slate-700 bg-[#0A0F1C] px-2.5 py-1.5 font-mono text-white"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[11px] text-slate-400">Streak Freezes / Mo</span>
              <input
                type="number"
                min={1}
                max={10}
                disabled={!canManageGames}
                value={liveOps.maxStreakFreezesPerMonth}
                onChange={(e) =>
                  setLiveOps((p) => ({ ...p, maxStreakFreezesPerMonth: Number(e.target.value) }))
                }
                className="w-full rounded-lg border border-slate-700 bg-[#0A0F1C] px-2.5 py-1.5 font-mono text-white"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[11px] text-slate-400">Daily Quest Target</span>
              <input
                type="number"
                min={1}
                max={10}
                disabled={!canManageGames}
                value={liveOps.dailyQuestTargetSessions}
                onChange={(e) =>
                  setLiveOps((p) => ({ ...p, dailyQuestTargetSessions: Number(e.target.value) }))
                }
                className="w-full rounded-lg border border-slate-700 bg-[#0A0F1C] px-2.5 py-1.5 font-mono text-white"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[11px] text-slate-400">Weekly Quest XP</span>
              <input
                type="number"
                min={50}
                max={2000}
                step={25}
                disabled={!canManageGames}
                value={liveOps.weeklyQuestTargetXp}
                onChange={(e) =>
                  setLiveOps((p) => ({ ...p, weeklyQuestTargetXp: Number(e.target.value) }))
                }
                className="w-full rounded-lg border border-slate-700 bg-[#0A0F1C] px-2.5 py-1.5 font-mono text-white"
              />
            </label>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
            <div className="flex flex-wrap items-center gap-3">
              <label className="inline-flex items-center gap-1.5 text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  disabled={!canManageGames}
                  checked={liveOps.streakFreezeEnabled}
                  onChange={(e) =>
                    setLiveOps((p) => ({ ...p, streakFreezeEnabled: e.target.checked }))
                  }
                  className="h-3.5 w-3.5 accent-sky-500"
                />
                <span>Streak Freeze Protection</span>
              </label>
              <select
                disabled={!canManageGames}
                value={liveOps.scheduledEventStatus}
                onChange={(e) =>
                  setLiveOps((p) => ({
                    ...p,
                    scheduledEventStatus: e.target.value as LiveOpsGamificationConfig['scheduledEventStatus'],
                  }))
                }
                className="rounded-lg border border-slate-700 bg-[#0A0F1C] px-2.5 py-1 text-[11px] text-white"
              >
                <option value="inactive">Event: Inactive</option>
                <option value="scheduled">Event: Scheduled</option>
                <option value="live">Event: Live</option>
              </select>
            </div>
            {canManageGames && (
              <button
                type="submit"
                disabled={savingLiveOps}
                className="inline-flex items-center gap-1 rounded-lg bg-sky-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-500 disabled:opacity-50 cursor-pointer"
              >
                <Save className="h-3 w-3" aria-hidden="true" />
                <span>{savingLiveOps ? 'Saving...' : 'Save LiveOps'}</span>
              </button>
            )}
          </div>
        </form>

        <div className="rounded-xl border border-slate-800 bg-[#111827] p-4 xl:col-span-5">
          <p className="text-xs font-bold uppercase tracking-wider text-sky-300">
            Completion & Drop-Off Funnel (Live DB)
          </p>
          <div className="mt-3 grid grid-cols-3 gap-2.5 text-xs">
            <div className="rounded-lg border border-slate-800 bg-[#0A0F1C] p-2.5">
              <span className="text-[10px] text-slate-400">Started</span>
              <p className="mt-0.5 font-mono text-lg font-bold text-white tabular-nums">
                {funnel?.sessionsStarted ?? 0}
              </p>
            </div>
            <div className="rounded-lg border border-slate-800 bg-[#0A0F1C] p-2.5">
              <span className="text-[10px] text-slate-400">Completed</span>
              <p className="mt-0.5 font-mono text-lg font-bold text-sky-300 tabular-nums">
                {funnel?.sessionsCompleted ?? 0} ({funnel?.completionRatePercent ?? 0}%)
              </p>
            </div>
            <div className="rounded-lg border border-slate-800 bg-[#0A0F1C] p-2.5">
              <span className="text-[10px] text-slate-400">Passed</span>
              <p className="mt-0.5 font-mono text-lg font-bold text-emerald-300 tabular-nums">
                {funnel?.sessionsPassed ?? 0} ({funnel?.passRatePercent ?? 0}%)
              </p>
            </div>
          </div>
          <p className="mt-2.5 text-[11px] text-slate-400">
            Drop-off rate:{' '}
            <span className="font-mono text-slate-200 tabular-nums">
              {funnel && funnel.sessionsStarted > 0 ? 100 - funnel.completionRatePercent : 0}%
            </span>{' '}
            across {funnel?.totalGamesPublished ?? games.length} published games.
          </p>
        </div>
      </div>

      {/* Category Filter Strip */}
      <div className="flex flex-wrap items-center gap-2">
        {(['all', ...GAME_SKILL_CATEGORIES] as const).map((cat) => {
          const count = cat === 'all' ? games.length : games.filter((g) => g.skill === cat).length;
          const active = skillFilter === cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setSkillFilter(cat)}
              className={`rounded-lg border px-2.5 py-1 text-xs font-medium capitalize transition-colors cursor-pointer ${
                active
                  ? 'border-sky-500 bg-sky-600 text-white'
                  : 'border-slate-800 bg-[#0A0F1C] text-slate-300 hover:border-slate-700'
              }`}
            >
              {cat} ({count})
            </button>
          );
        })}
      </div>

      {/* Inline Edit Panel */}
      {editingGameId && canManageGames && (
        <form
          onSubmit={handleSaveEdit}
          data-testid="admin-edit-game-form"
          className="space-y-3 rounded-xl border border-sky-500/40 bg-[#0D162C] p-5"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-white">
              Edit Learning Game ({editingGameId})
            </h3>
            <button
              type="button"
              onClick={() => setEditingGameId(null)}
              className="rounded-lg border border-slate-700 p-1 text-slate-400 hover:text-white cursor-pointer"
              aria-label="Close edit form"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <input
              type="text"
              required
              value={editTitleEn}
              onChange={(e) => setEditTitleEn(e.target.value)}
              placeholder="Title (English)"
              className="rounded-lg border border-slate-700 bg-[#0A0F1C] px-3 py-2 text-xs text-white"
            />
            <input
              type="text"
              value={editTitleBn}
              onChange={(e) => setEditTitleBn(e.target.value)}
              placeholder="Title (Bangla)"
              className="rounded-lg border border-slate-700 bg-[#0A0F1C] px-3 py-2 text-xs text-white"
            />
            <input
              type="text"
              required
              value={editDescEn}
              onChange={(e) => setEditDescEn(e.target.value)}
              placeholder="Description (English)"
              className="rounded-lg border border-slate-700 bg-[#0A0F1C] px-3 py-2 text-xs text-white sm:col-span-2"
            />
            <select
              value={editSkill}
              onChange={(e) => setEditSkill(e.target.value as GameSkillCategory)}
              className="rounded-lg border border-slate-700 bg-[#0A0F1C] px-3 py-2 text-xs text-white"
            >
              {GAME_SKILL_CATEGORIES.map((s) => (
                <option key={s} value={s}>
                  Skill: {s}
                </option>
              ))}
            </select>
            <select
              value={editCefr}
              onChange={(e) => setEditCefr(e.target.value as GameCefrLevel)}
              className="rounded-lg border border-slate-700 bg-[#0A0F1C] px-3 py-2 text-xs text-white"
            >
              {GAME_CEFR_LEVELS.map((lvl) => (
                <option key={lvl} value={lvl}>
                  CEFR: {lvl}
                </option>
              ))}
            </select>
            <select
              value={editRealmId}
              onChange={(e) => setEditRealmId(e.target.value as GameRealmId)}
              className="rounded-lg border border-slate-700 bg-[#0A0F1C] px-3 py-2 text-xs text-white"
            >
              {LEARNING_WORLD_REALMS.map((r) => (
                <option key={r.id} value={r.id}>
                  Realm: {r.nameEn}
                </option>
              ))}
            </select>
            <div className="flex gap-2">
              <select
                value={editDifficulty}
                onChange={(e) => setEditDifficulty(e.target.value as GameDifficulty)}
                className="flex-1 rounded-lg border border-slate-700 bg-[#0A0F1C] px-3 py-2 text-xs text-white"
              >
                <option value="beginner">Beginner</option>
                <option value="standard">Standard</option>
                <option value="challenge">Challenge</option>
                <option value="boss">Boss</option>
              </select>
              <select
                value={editStatus}
                onChange={(e) =>
                  setEditStatus(e.target.value as LearningGameDefinition['publishedStatus'])
                }
                className="flex-1 rounded-lg border border-slate-700 bg-[#0A0F1C] px-3 py-2 text-xs text-white"
              >
                <option value="published">Published</option>
                <option value="paused">Paused</option>
                <option value="draft">Draft</option>
                <option value="archived">Archived</option>
              </select>
            </div>
            <label className="flex items-center justify-between gap-2 rounded-lg border border-slate-700 bg-[#0A0F1C] px-3 py-2 text-xs text-slate-300">
              <span>Max XP (5–500)</span>
              <input
                type="number"
                min={5}
                max={500}
                value={editMaxXp}
                onChange={(e) => setEditMaxXp(Number(e.target.value))}
                className="w-20 bg-transparent text-right font-semibold text-white focus:outline-none"
              />
            </label>
            <label className="flex items-center justify-between gap-2 rounded-lg border border-slate-700 bg-[#0A0F1C] px-3 py-2 text-xs text-slate-300">
              <span>Pass Threshold % (40–100)</span>
              <input
                type="number"
                min={40}
                max={100}
                value={editPassThreshold}
                onChange={(e) => setEditPassThreshold(Number(e.target.value))}
                className="w-20 bg-transparent text-right font-semibold text-white focus:outline-none"
              />
            </label>
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setEditingGameId(null)}
              className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-300 hover:text-white cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={updatingEdit}
              className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-sky-500 disabled:opacity-50 cursor-pointer"
            >
              <Save className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{updatingEdit ? 'Saving...' : 'Save Changes'}</span>
            </button>
          </div>
        </form>
      )}

      {/* Existing Games Table */}
      <div className="overflow-x-auto rounded-xl border border-slate-800 bg-[#111827]">
        <table className="w-full min-w-[720px] text-left text-xs">
          <thead className="border-b border-slate-800 bg-[#0B1222] text-slate-400">
            <tr>
              <th className="px-4 py-3 font-semibold">Game ({visibleGames.length})</th>
              <th className="px-4 py-3 font-semibold">Skill & CEFR</th>
              <th className="px-4 py-3 font-semibold">3D Realm</th>
              <th className="px-4 py-3 font-semibold">Max XP</th>
              <th className="px-4 py-3 font-semibold">Status</th>
              <th className="px-4 py-3 font-semibold text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/80 text-slate-200">
            {loading ? (
              <tr>
                <td colSpan={6} className="px-4 py-6 text-center text-slate-400">
                  Loading games...
                </td>
              </tr>
            ) : (
              visibleGames.map((g) => (
                <tr key={g.id}>
                  <td className="px-4 py-3">
                    <div className="font-semibold text-white">{g.titleEn}</div>
                    <div className="text-[11px] text-slate-400">
                      {g.questions.length} question{g.questions.length === 1 ? '' : 's'} · v{g.version}
                    </div>
                  </td>
                  <td className="px-4 py-3 capitalize">
                    {g.skill} · {g.cefrLevel} ({g.difficulty})
                  </td>
                  <td className="px-4 py-3 text-slate-300">{g.realmId}</td>
                  <td className="px-4 py-3 font-semibold text-emerald-400">{g.maxXpReward} XP</td>
                  <td className="px-4 py-3">
                    <span
                      className={`font-semibold ${
                        g.publishedStatus === 'published'
                          ? 'text-emerald-400'
                          : g.publishedStatus === 'paused'
                            ? 'text-amber-400'
                            : 'text-slate-400'
                      }`}
                    >
                      {g.publishedStatus}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    {canManageGames ? (
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditGame(g)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-[#0A0F1C] px-2.5 py-1.5 text-xs font-medium text-sky-300 hover:border-sky-500 cursor-pointer"
                        >
                          <Edit3 className="h-3 w-3" aria-hidden="true" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          disabled={cloningId === g.id}
                          onClick={() => void handleCloneGame(g)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-[#0A0F1C] px-2.5 py-1.5 text-xs font-medium text-violet-300 hover:border-violet-500 disabled:opacity-50 cursor-pointer"
                        >
                          <Copy className="h-3 w-3" aria-hidden="true" />
                          <span>{cloningId === g.id ? 'Cloning...' : 'Clone'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleToggleStatus(g)}
                          className="rounded-lg border border-slate-700 bg-[#0A0F1C] px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:border-sky-500 cursor-pointer"
                        >
                          {g.publishedStatus === 'published' ? 'Pause' : 'Publish'}
                        </button>
                      </div>
                    ) : (
                      <span className="text-slate-500">Read-only</span>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Create New Validated Learning Game */}
      {canManageGames && (
        <form
          onSubmit={handleCreateGame}
          className="space-y-4 rounded-xl border border-slate-800 bg-[#111827] p-5"
        >
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <Gamepad2 className="h-4 w-4 text-sky-400" aria-hidden="true" />
            <span>Create Server-Validated Learning Game</span>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <input
              type="text"
              required
              value={titleEn}
              onChange={(e) => setTitleEn(e.target.value)}
              placeholder="Game Title (English)"
              className="rounded-lg border border-slate-700 bg-[#0A0F1C] px-3 py-2 text-xs text-white"
            />
            <input
              type="text"
              value={titleBn}
              onChange={(e) => setTitleBn(e.target.value)}
              placeholder="Game Title (Bangla — optional)"
              className="rounded-lg border border-slate-700 bg-[#0A0F1C] px-3 py-2 text-xs text-white"
            />
            <input
              type="text"
              required
              value={descriptionEn}
              onChange={(e) => setDescriptionEn(e.target.value)}
              placeholder="Description (min 10 chars)"
              className="rounded-lg border border-slate-700 bg-[#0A0F1C] px-3 py-2 text-xs text-white sm:col-span-2"
            />
            <select
              value={skill}
              onChange={(e) => setSkill(e.target.value as GameSkillCategory)}
              className="rounded-lg border border-slate-700 bg-[#0A0F1C] px-3 py-2 text-xs text-white"
            >
              {GAME_SKILL_CATEGORIES.map((s) => (
                <option key={s} value={s}>
                  Skill: {s}
                </option>
              ))}
            </select>
            <select
              value={cefrLevel}
              onChange={(e) => setCefrLevel(e.target.value as GameCefrLevel)}
              className="rounded-lg border border-slate-700 bg-[#0A0F1C] px-3 py-2 text-xs text-white"
            >
              {GAME_CEFR_LEVELS.map((lvl) => (
                <option key={lvl} value={lvl}>
                  CEFR: {lvl}
                </option>
              ))}
            </select>
            <select
              value={realmId}
              onChange={(e) => setRealmId(e.target.value as GameRealmId)}
              className="rounded-lg border border-slate-700 bg-[#0A0F1C] px-3 py-2 text-xs text-white"
            >
              {LEARNING_WORLD_REALMS.map((r) => (
                <option key={r.id} value={r.id}>
                  Realm: {r.nameEn}
                </option>
              ))}
            </select>
            <div className="flex gap-2">
              <select
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value as GameDifficulty)}
                className="flex-1 rounded-lg border border-slate-700 bg-[#0A0F1C] px-3 py-2 text-xs text-white"
              >
                <option value="beginner">Beginner</option>
                <option value="standard">Standard</option>
                <option value="challenge">Challenge</option>
                <option value="boss">Boss</option>
              </select>
              <input
                type="number"
                min={5}
                max={500}
                value={maxXpReward}
                onChange={(e) => setMaxXpReward(Number(e.target.value))}
                aria-label="Max XP Reward"
                className="w-24 rounded-lg border border-slate-700 bg-[#0A0F1C] px-3 py-2 text-xs text-white"
              />
            </div>
            <input
              type="text"
              required
              value={objectiveEn}
              onChange={(e) => setObjectiveEn(e.target.value)}
              placeholder="Measurable Learning Objective (required)"
              className="rounded-lg border border-slate-700 bg-[#0A0F1C] px-3 py-2 text-xs text-white sm:col-span-2"
            />
            <input
              type="text"
              required
              value={promptEn}
              onChange={(e) => setPromptEn(e.target.value)}
              placeholder="Question #1 Prompt (English)"
              className="rounded-lg border border-slate-700 bg-[#0A0F1C] px-3 py-2 text-xs text-white sm:col-span-2"
            />
            <input
              type="text"
              value={optionsCsv}
              onChange={(e) => setOptionsCsv(e.target.value)}
              placeholder="Options (comma-separated, leave blank for fill-in)"
              className="rounded-lg border border-slate-700 bg-[#0A0F1C] px-3 py-2 text-xs text-white"
            />
            <input
              type="text"
              required
              value={acceptedAnswer}
              onChange={(e) => setAcceptedAnswer(e.target.value)}
              placeholder="Server Answer Key (required)"
              className="rounded-lg border border-slate-700 bg-[#0A0F1C] px-3 py-2 text-xs text-white"
            />
            <input
              type="text"
              required
              value={explanationEn}
              onChange={(e) => setExplanationEn(e.target.value)}
              placeholder="Pedagogical Explanation (shown after server grading)"
              className="rounded-lg border border-slate-700 bg-[#0A0F1C] px-3 py-2 text-xs text-white sm:col-span-2"
            />
          </div>

          <div className="flex items-center justify-between pt-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] text-slate-400">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
              Answer keys stay server-side and are audit logged.
            </span>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-500 disabled:opacity-50 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{saving ? 'Publishing...' : 'Publish Game'}</span>
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
