import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildAdminMemoryNodes,
  buildAiLatencyAnalytics,
  buildCurriculumCoverageByCourse,
  buildMistakeCategoryBreakdown,
  buildUserRoleDistribution,
} from './adminAnalyticsEngine';
import { getAllCourses } from './curriculumData';
import type { AdminUserSummary, AiTelemetryEvent, MistakeMemoryItem } from '../types/domain';

test('buildAdminMemoryNodes returns 8 nodes reflecting strictly real counts with zero fabrication', () => {
  const emptyNodes = buildAdminMemoryNodes({
    stats: null,
    coursesCount: 3,
    lessonsCount: 9,
    auditCount: 0,
  });
  assert.equal(emptyNodes.length, 8);
  const learners = emptyNodes.find((n) => n.id === 'node_learners');
  const aiOps = emptyNodes.find((n) => n.id === 'node_ai_ops');
  assert.equal(learners?.metricValue, 0);
  assert.equal(learners?.hasLiveData, false);
  assert.equal(aiOps?.metricValue, 0);
  assert.equal(aiOps?.hasLiveData, false);

  const populatedNodes = buildAdminMemoryNodes({
    stats: {
      totalUsers: 12,
      verifiedUsers: 10,
      suspendedUsers: 1,
      lessonsCompleted: 18,
      speakingSessions: 4,
      transferAttempts: 2,
      aiCalls: 6,
      activeMistakes: 9,
      flaggedMistakes: 1,
    },
    coursesCount: 5,
    lessonsCount: 15,
    auditCount: 7,
  });
  assert.equal(populatedNodes.find((n) => n.id === 'node_learners')?.metricValue, 12);
  assert.equal(populatedNodes.find((n) => n.id === 'node_learners')?.hasLiveData, true);
  assert.equal(populatedNodes.find((n) => n.id === 'node_audit')?.metricValue, 7);
});

test('buildUserRoleDistribution returns empty array for empty users and accurate shares for real accounts', () => {
  assert.deepEqual(buildUserRoleDistribution([]), []);

  const users: AdminUserSummary[] = [
    {
      id: 'u1',
      name: 'Admin One',
      email: 'a@example.com',
      role: 'super_admin',
      plan: 'free',
      emailVerified: true,
      accountStatus: 'active',
      lessonsCompleted: 0,
      speakingSessions: 0,
      activeMistakes: 0,
      createdAt: '2026-11-28T00:00:00Z',
    },
    {
      id: 'u2',
      name: 'Learner One',
      email: 'l1@example.com',
      role: 'learner',
      plan: 'free',
      emailVerified: true,
      accountStatus: 'active',
      lessonsCompleted: 2,
      speakingSessions: 1,
      activeMistakes: 0,
      createdAt: '2026-11-28T00:00:00Z',
    },
    {
      id: 'u3',
      name: 'Learner Two',
      email: 'l2@example.com',
      role: 'learner',
      plan: 'pro',
      emailVerified: false,
      accountStatus: 'active',
      lessonsCompleted: 0,
      speakingSessions: 0,
      activeMistakes: 0,
      createdAt: '2026-11-28T00:00:00Z',
    },
  ];

  const dist = buildUserRoleDistribution(users);
  assert.equal(dist.length, 2);
  assert.equal(dist[0].role, 'learner');
  assert.equal(dist[0].count, 2);
  assert.equal(dist[0].sharePercent, 67);
  assert.equal(dist[1].role, 'super_admin');
  assert.equal(dist[1].count, 1);
  assert.equal(dist[1].sharePercent, 33);
});

test('buildCurriculumCoverageByCourse computes real module and lesson totals from live catalog', () => {
  const coverage = buildCurriculumCoverageByCourse(getAllCourses());
  assert.ok(coverage.length >= 3);
  assert.ok(coverage.every((c) => c.modulesCount >= 1 && c.lessonsCount >= 1));
});

test('buildAiLatencyAnalytics reports hasData=false when empty and accurate p95/avg when populated', () => {
  const empty = buildAiLatencyAnalytics([]);
  assert.equal(empty.hasData, false);
  assert.equal(empty.totalCalls, 0);

  const events: AiTelemetryEvent[] = [
    {
      id: 'e1',
      correlationId: 'corr_1',
      timestamp: '2026-11-28T00:00:00Z',
      endpoint: 'speaking_evaluate',
      model: 'gemini-4-hydrogen',
      promptVersion: 'v5.0',
      latencyMs: 300,
      estimatedInputTokens: 100,
      estimatedOutputTokens: 50,
      estimatedCostUsd: 0.0002,
      status: 'success',
    },
    {
      id: 'e2',
      correlationId: 'corr_2',
      timestamp: '2026-11-28T00:01:00Z',
      endpoint: 'transfer_evaluate',
      model: 'gemini-4-hydrogen',
      promptVersion: 'v5.1',
      latencyMs: 900,
      estimatedInputTokens: 200,
      estimatedOutputTokens: 100,
      estimatedCostUsd: 0.0005,
      status: 'error',
      errorCode: 'TIMEOUT',
    },
  ];
  const stats = buildAiLatencyAnalytics(events);
  assert.equal(stats.hasData, true);
  assert.equal(stats.totalCalls, 2);
  assert.equal(stats.successCalls, 1);
  assert.equal(stats.failedCalls, 1);
  assert.equal(stats.avgLatencyMs, 600);
  assert.equal(stats.p95LatencyMs, 900);
  assert.equal(stats.totalTokens, 450);
  assert.equal(stats.estimatedCostUsd, 0.0007);
});

test('buildMistakeCategoryBreakdown aggregates real flagged mistakes honestly', () => {
  assert.deepEqual(buildMistakeCategoryBreakdown([]), []);
  const items = [
    { category: 'Preposition' },
    { category: 'Preposition' },
    { category: 'Tense' },
  ] as unknown as MistakeMemoryItem[];
  const breakdown = buildMistakeCategoryBreakdown(items);
  assert.equal(breakdown[0].category, 'Preposition');
  assert.equal(breakdown[0].count, 2);
  assert.equal(breakdown[0].sharePercent, 67);
});
