import type {
  AdminOverviewStats,
  AdminRole,
  AdminUserSummary,
  AiTelemetryEvent,
  CurriculumCourse,
  MistakeMemoryItem,
} from '../types/domain';
import { ADMIN_ROLE_LABELS } from './adminGovernanceEngine';
import { BUILTIN_LEARNING_GAMES } from './learningGameEngine';
import { LEARNING_WORLD_REALMS } from './learningWorldEngine';

export interface AdminMemoryNode {
  id: string;
  labelEn: string;
  labelBn: string;
  metricValue: number;
  metricUnitEn: string;
  metricUnitBn: string;
  secondaryEn: string;
  secondaryBn: string;
  accentHex: string;
  targetSection: string;
  xPercent: number;
  yPercent: number;
  zDepth: number;
  hasLiveData: boolean;
}

export interface RoleDistributionDatum {
  role: AdminRole;
  labelEn: string;
  labelBn: string;
  count: number;
  sharePercent: number;
}

export interface CourseCoverageDatum {
  courseId: string;
  titleEn: string;
  titleBn: string;
  cefrRange: string;
  modulesCount: number;
  lessonsCount: number;
}

export interface MistakeCategoryDatum {
  category: string;
  count: number;
  sharePercent: number;
}

export interface AiLatencyAnalytics {
  hasData: boolean;
  totalCalls: number;
  successCalls: number;
  failedCalls: number;
  avgLatencyMs: number;
  p95LatencyMs: number;
  totalTokens: number;
  estimatedCostUsd: number;
}

export function buildAdminMemoryNodes(input: {
  stats: AdminOverviewStats | null;
  coursesCount: number;
  lessonsCount: number;
  auditCount: number;
  gamesCount?: number;
  realmsCount?: number;
}): AdminMemoryNode[] {
  const s = input.stats ?? {
    totalUsers: 0,
    verifiedUsers: 0,
    suspendedUsers: 0,
    lessonsCompleted: 0,
    speakingSessions: 0,
    transferAttempts: 0,
    aiCalls: 0,
    activeMistakes: 0,
    flaggedMistakes: 0,
  };
  const gamesCount = input.gamesCount ?? BUILTIN_LEARNING_GAMES.length;
  const realmsCount = input.realmsCount ?? LEARNING_WORLD_REALMS.length;

  return [
    {
      id: 'node_learners',
      labelEn: 'Learner Accounts',
      labelBn: 'শিক্ষার্থী অ্যাকাউন্ট',
      metricValue: s.totalUsers,
      metricUnitEn: 'registered',
      metricUnitBn: 'নিবন্ধিত',
      secondaryEn: `${s.verifiedUsers} OTP-verified · ${s.suspendedUsers} suspended`,
      secondaryBn: `${s.verifiedUsers} যাচাইকৃত · ${s.suspendedUsers} স্থগিত`,
      accentHex: '#38BDF8',
      targetSection: 'users',
      xPercent: 18,
      yPercent: 24,
      zDepth: 1.0,
      hasLiveData: s.totalUsers > 0,
    },
    {
      id: 'node_curriculum',
      labelEn: 'CEFR Academy',
      labelBn: 'CEFR একাডেমি',
      metricValue: input.lessonsCount,
      metricUnitEn: 'lessons',
      metricUnitBn: 'লেসন',
      secondaryEn: `${input.coursesCount} courses · ${s.lessonsCompleted} attempts`,
      secondaryBn: `${input.coursesCount} কোর্স · ${s.lessonsCompleted} সম্পন্ন`,
      accentHex: '#818CF8',
      targetSection: 'curriculum',
      xPercent: 44,
      yPercent: 16,
      zDepth: 0.9,
      hasLiveData: input.lessonsCount > 0,
    },
    {
      id: 'node_games',
      labelEn: 'Learning Games',
      labelBn: 'লার্নিং গেমস',
      metricValue: gamesCount,
      metricUnitEn: 'games',
      metricUnitBn: 'গেম',
      secondaryEn: 'Server-validated XP · Anti-replay 409',
      secondaryBn: 'সার্ভার-ভেরিফাইড XP · অ্যান্টি-চিট',
      accentHex: '#34D399',
      targetSection: 'games',
      xPercent: 74,
      yPercent: 22,
      zDepth: 1.0,
      hasLiveData: gamesCount > 0,
    },
    {
      id: 'node_world',
      labelEn: '3D Learning World',
      labelBn: '৩ডি লার্নিং ওয়ার্ল্ড',
      metricValue: realmsCount,
      metricUnitEn: 'realms',
      metricUnitBn: 'রেলম',
      secondaryEn: 'Hybrid 3D + 2D Accessible Map',
      secondaryBn: 'হাইব্রিড ৩ডি + ২ডি ম্যাপ',
      accentHex: '#22D3EE',
      targetSection: 'world_management',
      xPercent: 86,
      yPercent: 54,
      zDepth: 0.85,
      hasLiveData: realmsCount > 0,
    },
    {
      id: 'node_mistakes',
      labelEn: 'Mistake Memory',
      labelBn: 'ভুলের মেমরি',
      metricValue: s.activeMistakes,
      metricUnitEn: 'patterns',
      metricUnitBn: 'প্যাটার্ন',
      secondaryEn: `${s.flaggedMistakes} flagged for review`,
      secondaryBn: `${s.flaggedMistakes}টি রিভিউ বাকি`,
      accentHex: '#F59E0B',
      targetSection: 'mistakes',
      xPercent: 56,
      yPercent: 52,
      zDepth: 1.05,
      hasLiveData: s.activeMistakes > 0 || s.flaggedMistakes > 0,
    },
    {
      id: 'node_pipeline',
      labelEn: 'Content Pipeline',
      labelBn: 'কন্টেন্ট পাইপলাইন',
      metricValue: input.coursesCount,
      metricUnitEn: 'tracks',
      metricUnitBn: 'ট্র্যাক',
      secondaryEn: 'SSRF-guarded · Human review gate',
      secondaryBn: 'SSRF-সুরক্ষিত · হিউম্যান রিভিউ',
      accentHex: '#C084FC',
      targetSection: 'content_pipeline',
      xPercent: 28,
      yPercent: 58,
      zDepth: 0.92,
      hasLiveData: true,
    },
    {
      id: 'node_ai_ops',
      labelEn: 'AI Telemetry',
      labelBn: 'AI টেলিমেট্রি',
      metricValue: s.aiCalls,
      metricUnitEn: 'API calls',
      metricUnitBn: 'API কল',
      secondaryEn: `${s.speakingSessions} speaking · ${s.transferAttempts} transfer`,
      secondaryBn: `${s.speakingSessions} স্পিকিং · ${s.transferAttempts} ট্রান্সফার`,
      accentHex: '#60A5FA',
      targetSection: 'ai_ops',
      xPercent: 42,
      yPercent: 82,
      zDepth: 0.88,
      hasLiveData: s.aiCalls > 0,
    },
    {
      id: 'node_audit',
      labelEn: 'Audit & RBAC',
      labelBn: 'অডিট ও RBAC',
      metricValue: input.auditCount,
      metricUnitEn: 'events',
      metricUnitBn: 'ইভেন্ট',
      secondaryEn: '10-role least-privilege governance',
      secondaryBn: '১০-রোল নিরাপত্তা গভর্ন্যান্স',
      accentHex: '#10B981',
      targetSection: 'audit',
      xPercent: 72,
      yPercent: 80,
      zDepth: 0.96,
      hasLiveData: input.auditCount > 0,
    },
  ];
}

export function buildUserRoleDistribution(users: AdminUserSummary[]): RoleDistributionDatum[] {
  if (users.length === 0) return [];
  const counts = new Map<AdminRole, number>();
  for (const u of users) {
    counts.set(u.role, (counts.get(u.role) ?? 0) + 1);
  }
  return Array.from(counts.entries())
    .map(([role, count]) => ({
      role,
      labelEn: ADMIN_ROLE_LABELS[role]?.en ?? role,
      labelBn: ADMIN_ROLE_LABELS[role]?.bn ?? role,
      count,
      sharePercent: Math.round((count / users.length) * 100),
    }))
    .sort((a, b) => b.count - a.count || a.role.localeCompare(b.role));
}

export function buildCurriculumCoverageByCourse(courses: CurriculumCourse[]): CourseCoverageDatum[] {
  return courses.map((course) => ({
    courseId: course.id,
    titleEn: course.titleEn,
    titleBn: course.titleBn,
    cefrRange: course.cefrRange,
    modulesCount: course.modules.length,
    lessonsCount: course.modules.reduce((sum, m) => sum + m.lessons.length, 0),
  }));
}

export function buildMistakeCategoryBreakdown(mistakes: MistakeMemoryItem[]): MistakeCategoryDatum[] {
  if (mistakes.length === 0) return [];
  const map = new Map<string, number>();
  for (const m of mistakes) {
    const key = m.category || 'Uncategorized';
    map.set(key, (map.get(key) ?? 0) + 1);
  }
  return Array.from(map.entries())
    .map(([category, count]) => ({
      category,
      count,
      sharePercent: Math.round((count / mistakes.length) * 100),
    }))
    .sort((a, b) => b.count - a.count || a.category.localeCompare(b.category));
}

export function buildAiLatencyAnalytics(events: AiTelemetryEvent[]): AiLatencyAnalytics {
  if (events.length === 0) {
    return {
      hasData: false,
      totalCalls: 0,
      successCalls: 0,
      failedCalls: 0,
      avgLatencyMs: 0,
      p95LatencyMs: 0,
      totalTokens: 0,
      estimatedCostUsd: 0,
    };
  }
  const latencies = events
    .map((e) => Math.max(0, Number(e.latencyMs || 0)))
    .sort((a, b) => a - b);
  const totalLatency = latencies.reduce((a, b) => a + b, 0);
  const p95Idx = Math.min(latencies.length - 1, Math.floor(latencies.length * 0.95));
  const successCalls = events.filter((e) => e.status === 'success').length;
  const totalTokens = events.reduce(
    (sum, e) =>
      sum +
      Math.max(0, Number(e.estimatedInputTokens || 0)) +
      Math.max(0, Number(e.estimatedOutputTokens || 0)),
    0
  );
  const estimatedCostUsd = events.reduce(
    (sum, e) => sum + Math.max(0, Number(e.estimatedCostUsd || 0)),
    0
  );

  return {
    hasData: true,
    totalCalls: events.length,
    successCalls,
    failedCalls: events.length - successCalls,
    avgLatencyMs: Math.round(totalLatency / events.length),
    p95LatencyMs: Math.round(latencies[p95Idx] ?? 0),
    totalTokens,
    estimatedCostUsd: Number(estimatedCostUsd.toFixed(6)),
  };
}
