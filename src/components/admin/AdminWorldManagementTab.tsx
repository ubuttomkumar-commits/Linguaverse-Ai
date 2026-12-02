import React, { useMemo } from 'react';
import { Compass, Gamepad2, Globe2, Layers, ShieldCheck } from 'lucide-react';
import type { UILanguage } from '../../types/domain';
import { LEARNING_WORLD_REALMS } from '../../domain/learningWorldEngine';
import { BUILTIN_LEARNING_GAMES } from '../../domain/learningGameEngine';

interface AdminWorldManagementTabProps {
  lang: UILanguage;
  onOpenGamesTab?: () => void;
}

export function AdminWorldManagementTab({
  lang,
  onOpenGamesTab,
}: AdminWorldManagementTabProps) {
  const gamesByRealm = useMemo(() => {
    const map = new Map<string, number>();
    for (const game of BUILTIN_LEARNING_GAMES) {
      map.set(game.realmId, (map.get(game.realmId) ?? 0) + 1);
    }
    return map;
  }, []);

  const totalSkyBridges = useMemo(() => {
    const seen = new Set<string>();
    for (const realm of LEARNING_WORLD_REALMS) {
      for (const target of realm.connectedTo) {
        const key = [realm.id, target].sort().join('::');
        seen.add(key);
      }
    }
    return seen.size;
  }, []);

  return (
    <div className="space-y-6" data-testid="admin-world-management-tab">
      {/* Header & Accessibility Governance Banner */}
      <div className="rounded-2xl border border-slate-700/60 bg-[#0B132B]/85 p-5 backdrop-blur-md">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-cyan-300">
              <Globe2 className="h-4 w-4 text-cyan-400" aria-hidden="true" />
              <span>
                {lang === 'bn' ? 'হাইব্রিড ৩ডি লার্নিং ইউনিভার্স গভর্ন্যান্স' : 'Hybrid 3D Learning World Governance'}
              </span>
            </div>
            <h2 className="mt-1 text-base font-bold text-white">
              {lang === 'bn'
                ? '৮টি লার্নিং রেলম ও ২ডি/৩ডি অ্যাক্সেসিবিলিটি কনফিগারেশন'
                : '8 Learning Realms & Hybrid 3D / 2D Accessibility Configuration'}
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              {lang === 'bn'
                ? 'প্রতিটি রেলম সরাসরি লাইভ লেসন, লার্নিং গেম ও ল্যাবের সাথে যুক্ত এবং কম-ক্ষমতাসম্পন্ন ডিভাইসে স্বয়ংক্রিয়ভাবে ২ডি ম্যাপে রূপান্তরিত হয়।'
                : 'Every realm links directly to live lessons, games, and labs. WebGL-missing, low-memory (<=2GB), save-data, or reduced-motion devices automatically degrade to the 2D accessible realm map.'}
            </p>
          </div>
          {onOpenGamesTab && (
            <button
              type="button"
              onClick={onOpenGamesTab}
              className="inline-flex shrink-0 items-center gap-2 rounded-lg border border-sky-500/40 bg-sky-500/15 px-3.5 py-2 text-xs font-semibold text-sky-200 hover:bg-sky-500/25 cursor-pointer"
            >
              <Gamepad2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{lang === 'bn' ? 'গেম ম্যানেজমেন্ট খুলুন' : 'Manage Linked Games'}</span>
            </button>
          )}
        </div>

        <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-slate-800 bg-[#070C1D] p-3">
            <dt className="text-[11px] text-slate-400">{lang === 'bn' ? 'মোট রেলম' : 'Active Realms'}</dt>
            <dd className="mt-1 font-mono text-xl font-bold text-white tabular-nums">
              {LEARNING_WORLD_REALMS.length}
            </dd>
          </div>
          <div className="rounded-xl border border-slate-800 bg-[#070C1D] p-3">
            <dt className="text-[11px] text-slate-400">{lang === 'bn' ? 'স্কাই-ব্রিজ সংযোগ' : 'Sky-Bridge Routes'}</dt>
            <dd className="mt-1 font-mono text-xl font-bold text-cyan-300 tabular-nums">
              {totalSkyBridges}
            </dd>
          </div>
          <div className="rounded-xl border border-slate-800 bg-[#070C1D] p-3">
            <dt className="text-[11px] text-slate-400">{lang === 'bn' ? 'সর্বোচ্চ স্টার' : 'Max World Stars'}</dt>
            <dd className="mt-1 font-mono text-xl font-bold text-amber-300 tabular-nums">
              {LEARNING_WORLD_REALMS.length * 3}
            </dd>
          </div>
          <div className="rounded-xl border border-slate-800 bg-[#070C1D] p-3">
            <dt className="text-[11px] text-slate-400">{lang === 'bn' ? 'লক-ব্লকিং নীতি' : 'Access Guarantee'}</dt>
            <dd className="mt-1 text-xs font-semibold text-emerald-300">
              {lang === 'bn' ? '৩ডি কখনো শিক্ষা ব্লক করে না' : 'Non-blocking 3D + 2D'}
            </dd>
          </div>
        </dl>
      </div>

      {/* 8 Realms Registry Table / Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {LEARNING_WORLD_REALMS.map((realm) => {
          const linkedGames = gamesByRealm.get(realm.id) ?? 0;
          return (
            <article
              key={realm.id}
              className="rounded-2xl border border-slate-800/90 bg-[#0B132B]/80 p-4 backdrop-blur-md"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span
                      aria-hidden="true"
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{
                        backgroundColor: realm.primaryColorHex,
                        boxShadow: `0 0 10px ${realm.primaryColorHex}`,
                      }}
                    />
                    <h3 className="truncate text-sm font-bold text-white">
                      {realm.order}. {lang === 'bn' ? realm.nameBn : realm.nameEn}
                    </h3>
                  </div>
                  <p className="mt-1 text-xs text-slate-400">
                    {lang === 'bn' ? realm.taglineBn : realm.taglineEn}
                  </p>
                </div>
                <span className="shrink-0 font-mono text-[11px] font-semibold text-slate-300">
                  {realm.cefrSpan}
                </span>
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-slate-800/80 pt-3 text-[11px] text-slate-400">
                <span className="inline-flex items-center gap-1">
                  <Compass className="h-3 w-3 text-sky-400" aria-hidden="true" />
                  {realm.focusSkill}
                </span>
                <span>·</span>
                <span className="inline-flex items-center gap-1 tabular-nums">
                  <Gamepad2 className="h-3 w-3 text-emerald-400" aria-hidden="true" />
                  {linkedGames} {lang === 'bn' ? 'টি গেম' : 'linked game(s)'}
                </span>
                <span>·</span>
                <span className="inline-flex items-center gap-1 tabular-nums">
                  <Layers className="h-3 w-3 text-indigo-400" aria-hidden="true" />
                  {realm.connectedTo.length} {lang === 'bn' ? 'সংযুক্ত ব্রিজ' : 'bridges'}
                </span>
              </div>

              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] text-slate-500">
                <span>Core: {realm.primaryCoreRoute}</span>
                <span>
                  3D ({realm.position3D.x}, {realm.position3D.y}, {realm.position3D.z})
                </span>
              </div>
            </article>
          );
        })}
      </div>

      {/* Policy Verification Footer */}
      <div className="flex items-start gap-3 rounded-xl border border-emerald-500/30 bg-emerald-950/20 px-4 py-3 text-xs text-emerald-200">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
        <p>
          {lang === 'bn'
            ? 'ডাটাবেস প্রগ্রেস পারসিস্টেন্স: user_world_progress টেবিলে প্রতিটি রেলমের মিশন, স্টার (০–৩) ও সেরা নির্ভুলতা সার্ভার-সাইডে সংরক্ষিত হয়।'
            : 'Server-Verified Persistence: user_world_progress records per-realm missions completed, best accuracy, and 0–3 stars directly from validated game and lesson submissions.'}
        </p>
      </div>
    </div>
  );
}
