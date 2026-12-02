import React, { useMemo } from 'react';
import { BarChart3, BookOpen, Cpu, ShieldAlert, Users } from 'lucide-react';
import type {
  AdminOverviewStats,
  AdminUserSummary,
  AiTelemetryEvent,
  CurriculumCourse,
  MistakeMemoryItem,
  UILanguage,
} from '../../types/domain';
import {
  buildAiLatencyAnalytics,
  buildCurriculumCoverageByCourse,
  buildMistakeCategoryBreakdown,
  buildUserRoleDistribution,
} from '../../domain/adminAnalyticsEngine';

interface AdminLearningAnalyticsTabProps {
  lang: UILanguage;
  stats: AdminOverviewStats | null;
  users: AdminUserSummary[];
  courses: CurriculumCourse[];
  flaggedMistakes: MistakeMemoryItem[];
  aiTelemetry: AiTelemetryEvent[];
}

export function AdminLearningAnalyticsTab({
  lang,
  stats,
  users,
  courses,
  flaggedMistakes,
  aiTelemetry,
}: AdminLearningAnalyticsTabProps) {
  const roleDistribution = useMemo(() => buildUserRoleDistribution(users), [users]);
  const courseCoverage = useMemo(() => buildCurriculumCoverageByCourse(courses), [courses]);
  const mistakeBreakdown = useMemo(
    () => buildMistakeCategoryBreakdown(flaggedMistakes),
    [flaggedMistakes]
  );
  const aiLatency = useMemo(() => buildAiLatencyAnalytics(aiTelemetry), [aiTelemetry]);

  const maxLessonsInCourse = Math.max(1, ...courseCoverage.map((c) => c.lessonsCount));

  const totalUsers = stats?.totalUsers ?? users.length;
  const verifiedUsers = stats?.verifiedUsers ?? users.filter((u) => u.emailVerified).length;
  const verificationRate = totalUsers > 0 ? Math.round((verifiedUsers / totalUsers) * 100) : 0;

  return (
    <div className="space-y-6" data-testid="admin-learning-analytics-tab">
      {/* Header Banner */}
      <div className="rounded-2xl border border-slate-700/60 bg-[#0B132B]/85 p-5 backdrop-blur-md">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-white">
              {lang === 'bn'
                ? 'লার্নিং ও প্ল্যাটফর্ম অ্যানালিটিক্স (১০০% বাস্তব ডেটা)'
                : 'Learning & Platform Analytics (100% Real Database Records)'}
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              {lang === 'bn'
                ? 'সব চার্ট ও সূচক সরাসরি প্রকৃত অ্যাকাউন্ট, কারিকুলাম, AI লগ ও ভুল সংশোধন রেকর্ড থেকে তৈরি — কোনো অনুমানকৃত চার্ট নেই।'
                : 'Every chart and metric below is aggregated from persisted accounts, curriculum catalog, AI telemetry, and review queues — zero synthetic placeholders.'}
            </p>
          </div>
          <div className="font-mono text-xs text-slate-400 tabular-nums">
            {totalUsers} {lang === 'bn' ? 'অ্যাকাউন্ট' : 'accounts'} · {verificationRate}%{' '}
            {lang === 'bn' ? 'ভেরিফায়েড' : 'verified'}
          </div>
        </div>

        {/* Summary Metric Strip */}
        <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="rounded-xl border border-slate-800/90 bg-[#070C1D] p-3.5">
            <div className="text-[11px] font-medium text-slate-400">
              {lang === 'bn' ? 'সম্পন্ন লেসন অ্যাটempt' : 'Lesson Attempts'}
            </div>
            <div className="mt-1.5 font-mono text-2xl font-bold text-white tabular-nums">
              {stats?.lessonsCompleted ?? 0}
            </div>
          </div>
          <div className="rounded-xl border border-slate-800/90 bg-[#070C1D] p-3.5">
            <div className="text-[11px] font-medium text-slate-400">
              {lang === 'bn' ? 'স্পিকিং ও ট্রান্সফার সেশন' : 'Speaking + Transfer'}
            </div>
            <div className="mt-1.5 font-mono text-2xl font-bold text-white tabular-nums">
              {(stats?.speakingSessions ?? 0) + (stats?.transferAttempts ?? 0)}
            </div>
          </div>
          <div className="rounded-xl border border-slate-800/90 bg-[#070C1D] p-3.5">
            <div className="text-[11px] font-medium text-slate-400">
              {lang === 'bn' ? 'গড় AI ল্যাটেন্সি' : 'Avg AI Latency'}
            </div>
            <div className="mt-1.5 font-mono text-2xl font-bold text-sky-300 tabular-nums">
              {aiLatency.hasData ? `${aiLatency.avgLatencyMs}ms` : '—'}
            </div>
          </div>
          <div className="rounded-xl border border-slate-800/90 bg-[#070C1D] p-3.5">
            <div className="text-[11px] font-medium text-slate-400">
              {lang === 'bn' ? 'P95 AI ল্যাটেন্সি' : 'P95 AI Latency'}
            </div>
            <div className="mt-1.5 font-mono text-2xl font-bold text-indigo-300 tabular-nums">
              {aiLatency.hasData ? `${aiLatency.p95LatencyMs}ms` : '—'}
            </div>
          </div>
        </div>
      </div>

      {/* 2-Column Analytical Visualizations */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Curriculum Coverage Bar Chart */}
        <section className="rounded-2xl border border-slate-700/60 bg-[#0B132B]/85 p-5 backdrop-blur-md">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <BookOpen className="h-4 w-4 text-indigo-400" aria-hidden="true" />
              <h3>{lang === 'bn' ? 'কোর্সভিত্তিক লেসন কভারেজ' : 'Curriculum Coverage by Course'}</h3>
            </div>
            <span className="font-mono text-xs text-slate-400 tabular-nums">
              {courseCoverage.length} {lang === 'bn' ? 'কোর্স' : 'courses'}
            </span>
          </div>

          {courseCoverage.length === 0 ? (
            <div className="mt-4 rounded-xl border border-dashed border-slate-700 bg-[#070C1D] p-6 text-center text-xs text-slate-400">
              {lang === 'bn'
                ? 'এখনো কোনো প্রকাশিত কোর্স নেই।'
                : 'No published courses recorded yet.'}
            </div>
          ) : (
            <div className="mt-4 space-y-3.5">
              {courseCoverage.map((course) => {
                const widthPct = Math.max(
                  6,
                  Math.round((course.lessonsCount / maxLessonsInCourse) * 100)
                );
                return (
                  <div key={course.courseId}>
                    <div className="flex items-baseline justify-between gap-2 text-xs">
                      <span className="truncate font-medium text-slate-200">
                        {lang === 'bn' ? course.titleBn : course.titleEn}
                      </span>
                      <span className="shrink-0 font-mono text-[11px] text-slate-400 tabular-nums">
                        {course.cefrRange} · {course.modulesCount}m · {course.lessonsCount}L
                      </span>
                    </div>
                    <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-800/90">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-sky-500 to-indigo-400"
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* User Role Distribution Chart */}
        <section className="rounded-2xl border border-slate-700/60 bg-[#0B132B]/85 p-5 backdrop-blur-md">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <Users className="h-4 w-4 text-sky-400" aria-hidden="true" />
              <h3>{lang === 'bn' ? 'অ্যাকাউন্ট রোল ডিস্ট্রিবিউশন' : 'Account Role Distribution'}</h3>
            </div>
            <span className="font-mono text-xs text-slate-400 tabular-nums">
              {users.length} {lang === 'bn' ? 'মোট' : 'total'}
            </span>
          </div>

          {roleDistribution.length === 0 ? (
            <div className="mt-4 rounded-xl border border-dashed border-slate-700 bg-[#070C1D] p-6 text-center text-xs text-slate-400">
              {lang === 'bn'
                ? 'এই ভিউয়ের জন্য এখনো কোনো ইউজার রেকর্ড লোড হয়নি (অথবা users:manage অনুমতি প্রয়োজন)।'
                : 'No user account rows available yet in this workspace (or requires users:manage scope).'}
            </div>
          ) : (
            <div className="mt-4 space-y-3">
              {roleDistribution.map((row) => (
                <div key={row.role}>
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-200">
                      {lang === 'bn' ? row.labelBn : row.labelEn}
                    </span>
                    <span className="font-mono text-slate-300 tabular-nums">
                      {row.count} ({row.sharePercent}%)
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-800/90">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-cyan-400"
                      style={{ width: `${Math.max(4, row.sharePercent)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Mistake Category Breakdown */}
        <section className="rounded-2xl border border-slate-700/60 bg-[#0B132B]/85 p-5 backdrop-blur-md">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <ShieldAlert className="h-4 w-4 text-amber-400" aria-hidden="true" />
              <h3>
                {lang === 'bn'
                  ? 'রিপোর্টকৃত ভুলের ক্যাটাগরি বিশ্লেষণ'
                  : 'Flagged Mistake Category Breakdown'}
              </h3>
            </div>
            <span className="font-mono text-xs text-slate-400 tabular-nums">
              {flaggedMistakes.length} {lang === 'bn' ? 'টি' : 'items'}
            </span>
          </div>

          {mistakeBreakdown.length === 0 ? (
            <div className="mt-4 rounded-xl border border-dashed border-slate-700 bg-[#070C1D] p-6 text-center text-xs text-slate-400">
              {lang === 'bn'
                ? 'কোনো রিপোর্টকৃত ভুলের প্যাটার্ন কিউতে নেই — সম্পূর্ণ বাস্তব শূন্য অবস্থা।'
                : 'Zero flagged mistake items in the review queue — honest empty state.'}
            </div>
          ) : (
            <div className="mt-4 space-y-3">
              {mistakeBreakdown.map((item) => (
                <div key={item.category}>
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-200">{item.category}</span>
                    <span className="font-mono text-slate-300 tabular-nums">
                      {item.count} ({item.sharePercent}%)
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-800/90">
                    <div
                      className="h-full rounded-full bg-amber-400"
                      style={{ width: `${Math.max(4, item.sharePercent)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Real AI Telemetry & Cost Health */}
        <section className="rounded-2xl border border-slate-700/60 bg-[#0B132B]/85 p-5 backdrop-blur-md">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <Cpu className="h-4 w-4 text-cyan-400" aria-hidden="true" />
              <h3>
                {lang === 'bn' ? 'AI টোকেন ও কল টেলিমেট্রি' : 'AI Token & Call Telemetry'}
              </h3>
            </div>
            <BarChart3 className="h-4 w-4 text-slate-500" aria-hidden="true" />
          </div>

          {!aiLatency.hasData ? (
            <div className="mt-4 rounded-xl border border-dashed border-slate-700 bg-[#070C1D] p-6 text-center text-xs text-slate-400">
              {lang === 'bn'
                ? 'এখনো কোনো বাস্তব AI কল রেকর্ড হয়নি। শিক্ষার্থী AI স্টুডিও ব্যবহার করলে এখানে বাস্তব ল্যাটেন্সি ও খরচ দেখা যাবে।'
                : 'No real AI calls logged yet. Actual latency, token volume, and estimated cost appear automatically once learners invoke AI features.'}
            </div>
          ) : (
            <dl className="mt-4 grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-xl border border-slate-800 bg-[#070C1D] p-3">
                <dt className="text-slate-400">{lang === 'bn' ? 'সফল / ব্যর্থ কল' : 'Success / Failed'}</dt>
                <dd className="mt-1 font-mono text-base font-bold text-white tabular-nums">
                  {aiLatency.successCalls} / {aiLatency.failedCalls}
                </dd>
              </div>
              <div className="rounded-xl border border-slate-800 bg-[#070C1D] p-3">
                <dt className="text-slate-400">{lang === 'bn' ? 'মোট টোকেন' : 'Total Tokens'}</dt>
                <dd className="mt-1 font-mono text-base font-bold text-sky-300 tabular-nums">
                  {aiLatency.totalTokens.toLocaleString()}
                </dd>
              </div>
              <div className="rounded-xl border border-slate-800 bg-[#070C1D] p-3">
                <dt className="text-slate-400">{lang === 'bn' ? 'আনুমানিক খরচ' : 'Estimated Cost'}</dt>
                <dd className="mt-1 font-mono text-base font-bold text-emerald-300 tabular-nums">
                  ${aiLatency.estimatedCostUsd.toFixed(6)}
                </dd>
              </div>
              <div className="rounded-xl border border-slate-800 bg-[#070C1D] p-3">
                <dt className="text-slate-400">{lang === 'bn' ? 'মোট লগড কল' : 'Logged Calls'}</dt>
                <dd className="mt-1 font-mono text-base font-bold text-white tabular-nums">
                  {aiLatency.totalCalls}
                </dd>
              </div>
            </dl>
          )}
        </section>
      </div>
    </div>
  );
}
