import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Award, CheckCircle2, Lock, Play, Sparkles } from 'lucide-react';
import type { UILanguage } from '../../types/domain';
import { playTapPop } from '../../utils/soundFx';

export interface SkillTreeNode {
  lessonId: string;
  titleEn: string;
  titleBn: string;
  cefrLevel: string;
  courseTitleEn: string;
  status: 'completed' | 'current' | 'available' | 'locked';
  masteryPercent: number;
  isMilestone?: boolean;
}

interface WindingSkillTreePathProps {
  lang: UILanguage;
  nodes: SkillTreeNode[];
}

export function WindingSkillTreePath({ lang, nodes }: WindingSkillTreePathProps) {
  const initialActive =
    nodes.find((n) => n.status === 'current')?.lessonId ?? nodes[0]?.lessonId ?? '';
  const [selectedId, setSelectedId] = useState<string>(initialActive);

  if (nodes.length === 0) return null;

  const activeNode = nodes.find((n) => n.lessonId === selectedId) ?? nodes[0];
  // Winding horizontal offsets (%) for Duolingo-style S-curve path
  const xOffsets = [50, 32, 24, 36, 56, 72, 66, 48, 30];

  return (
    <section
      aria-label={lang === 'bn' ? 'CEFR লার্নিং জার্নি ম্যাপ' : 'Interactive CEFR Journey Map'}
      className="lv-glass-stage rounded-2xl p-5 sm:p-6"
    >
      <div className="flex flex-col gap-2 border-b border-white/10 pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-semibold text-sky-300">
            {lang === 'bn' ? 'ইন্টারেক্টিভ CEFR জার্নি পাথ' : 'Interactive CEFR Journey Path'}
          </p>
          <h2 className="mt-0.5 text-lg font-bold text-white">
            {lang === 'bn'
              ? 'ধাপে ধাপে চেকপয়েন্ট আনলক করে ফ্লুয়েন্সি অর্জন করুন'
              : 'Unlock glowing skill checkpoints along your guided path'}
          </h2>
        </div>
        <div className="flex items-center gap-4 text-xs text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
            {lang === 'bn' ? 'সম্পন্ন' : 'Completed'}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Play className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
            {lang === 'bn' ? 'চলমান' : 'Active'}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Award className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
            {lang === 'bn' ? 'মাইলস্টোন' : 'Milestone'}
          </span>
        </div>
      </div>

      <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* Left: Winding S-Curve Checkpoint Trail */}
        <div className="relative rounded-2xl border border-slate-800/80 bg-[#070D21] px-4 py-6 lg:col-span-7">
          <div className="relative mx-auto max-w-md space-y-5">
            {nodes.slice(0, 9).map((node, index) => {
              const offsetPercent = xOffsets[index % xOffsets.length];
              const isSelected = activeNode.lessonId === node.lessonId;
              const isMilestone = node.isMilestone || (index + 1) % 3 === 0;

              let ringClass =
                'border-slate-700 bg-[#0E1836] text-slate-300 hover:border-sky-400';
              if (node.status === 'completed') {
                ringClass =
                  'border-emerald-400 bg-emerald-500/20 text-emerald-200 shadow-[0_0_24px_rgba(16,185,129,0.28)]';
              } else if (node.status === 'current') {
                ringClass =
                  'border-sky-400 bg-sky-500/25 text-white shadow-[0_0_28px_rgba(56,189,248,0.4)]';
              } else if (node.status === 'locked') {
                ringClass = 'border-slate-800 bg-[#090F20] text-slate-500';
              }

              return (
                <div
                  key={node.lessonId}
                  className="relative flex items-center"
                  style={{ paddingLeft: `calc(${offsetPercent}% - 28px)` }}
                >
                  {/* Vertical subtle connector to next node */}
                  {index < Math.min(nodes.length, 9) - 1 && (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute top-14 left-7 h-7 w-0.5 bg-gradient-to-b from-sky-500/40 to-violet-500/20"
                      style={{ marginLeft: `calc(${offsetPercent}% - 28px)` }}
                    />
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      playTapPop();
                      setSelectedId(node.lessonId);
                    }}
                    className={`lv-tactile-btn group relative flex items-center gap-3 rounded-2xl border px-3.5 py-2.5 text-left cursor-pointer ${ringClass} ${
                      isSelected ? 'ring-2 ring-sky-400/80 ring-offset-2 ring-offset-[#070D21]' : ''
                    }`}
                  >
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#070C1D]/70 font-mono text-xs font-bold">
                      {node.status === 'completed' ? (
                        <CheckCircle2 className="h-5 w-5 text-emerald-400" aria-hidden="true" />
                      ) : node.status === 'locked' ? (
                        <Lock className="h-4 w-4 text-slate-500" aria-hidden="true" />
                      ) : isMilestone ? (
                        <Award className="h-5 w-5 text-amber-400" aria-hidden="true" />
                      ) : (
                        <Play className="h-4 w-4 text-sky-300" aria-hidden="true" />
                      )}
                    </span>
                    <div className="min-w-0 max-w-[180px] sm:max-w-[230px]">
                      <div className="truncate text-xs font-bold text-white">
                        {index + 1}. {lang === 'bn' ? node.titleBn : node.titleEn}
                      </div>
                      <div className="mt-0.5 flex items-center gap-1.5 font-mono text-[11px] text-slate-400 tabular-nums">
                        <span>{node.cefrLevel}</span>
                        <span aria-hidden="true">·</span>
                        <span>{node.masteryPercent}%</span>
                      </div>
                    </div>
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right: Active Checkpoint Inspector & Instant Launch Card */}
        <div className="flex flex-col justify-between rounded-2xl border border-slate-800 bg-[#0A1229] p-5 lg:col-span-5">
          <div>
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span className="font-mono font-semibold text-sky-300">{activeNode.cefrLevel}</span>
              <span className="truncate max-w-[200px]">{activeNode.courseTitleEn}</span>
            </div>
            <h3 className="mt-2 text-lg font-bold text-white">
              {lang === 'bn' ? activeNode.titleBn : activeNode.titleEn}
            </h3>
            <p className="mt-1 text-xs text-slate-400">
              {lang === 'bn' ? activeNode.titleEn : activeNode.titleBn}
            </p>

            {/* Mastery Ring / Progress Meter */}
            <div className="mt-5 rounded-xl border border-slate-800 bg-[#070C1D] p-4">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-400">
                  {lang === 'bn' ? 'স্পেসড-রিপিটিশন মাস্টারি' : 'Spaced-Repetition Mastery'}
                </span>
                <span className="font-mono font-bold text-white tabular-nums">
                  {activeNode.masteryPercent}%
                </span>
              </div>
              <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-sky-400 to-emerald-400"
                  style={{ width: `${Math.min(100, Math.max(4, activeNode.masteryPercent))}%` }}
                />
              </div>
              <p className="mt-2.5 text-[11px] text-slate-400">
                {activeNode.status === 'completed'
                  ? lang === 'bn'
                    ? 'এই চেকপয়েন্টটি সম্পন্ন হয়েছে — দীর্ঘমেয়াদী স্মৃতির জন্য রিভিউ করুন।'
                    : 'Checkpoint cleared — replay anytime to strengthen spaced retention.'
                  : lang === 'bn'
                    ? '৭-ধাপের ইন্টার‍্যাক্টিভ লেসনে গাইডেড অনুশীলন, বাংলা ব্যাখ্যা ও অডিও রয়েছে।'
                    : 'Includes 7 interactive stages with bilingual concept rules, audio examples, and graded practice.'}
              </p>
            </div>
          </div>

          <div className="mt-5 flex flex-col gap-2.5">
            <Link
              to={`/app/learn/${activeNode.lessonId}`}
              className="lv-tactile-btn lv-portal-btn inline-flex items-center justify-center gap-2 rounded-xl px-4 py-3 text-xs font-bold text-white"
            >
              <span>
                {activeNode.status === 'completed'
                  ? lang === 'bn'
                    ? 'চেকপয়েন্ট রিভিউ করুন'
                    : 'Review Checkpoint'
                  : lang === 'bn'
                    ? 'এই লেসন শুরু করুন'
                    : 'Start Checkpoint Lesson'}
              </span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link
              to="/app/beginner"
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-[#070C1D] px-4 py-2.5 text-xs font-semibold text-slate-200 hover:border-sky-500"
            >
              <Sparkles className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
              <span>
                {lang === 'bn'
                  ? 'একদম নতুন? ৬০ সেকেন্ডের জিরো-স্টার্ট খুলুন'
                  : 'Absolute beginner? Launch 60s Zero-Start Studio'}
              </span>
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
