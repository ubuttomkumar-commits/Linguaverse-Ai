import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_APPROVED_CONTENT_SOURCES,
  computeContentFingerprint,
  isSafeApprovedSourceUrl,
  resolvePipelineStatusTransition,
  validateAndScoreContentCandidate,
  validateContentSourceInput,
  type ContentSourceRecord,
} from './contentPipelineEngine.ts';

test('isSafeApprovedSourceUrl enforces HTTPS and blocks SSRF loopback, private IP, metadata, and embedded creds', () => {
  const blocked = [
    'http://example.com/feed',
    'https://localhost/admin',
    'https://127.0.0.1/secret',
    'https://169.254.169.254/latest/meta-data',
    'https://10.0.0.1/internal',
    'https://172.16.5.2/private',
    'https://192.168.1.1/router',
    'https://user:pass@example.com/feed',
    'https://internalhost/data',
    'javascript:alert(1)',
  ];
  for (const url of blocked) {
    assert.equal(isSafeApprovedSourceUrl(url).ok, false, `Expected URL to be blocked: ${url}`);
  }

  const allowed = [
    'https://linguaverse.ai/editorial-curriculum',
    'https://www.gutenberg.org/ebooks/11',
    'https://openeducational.example.org/cefr/b1',
  ];
  for (const url of allowed) {
    assert.equal(isSafeApprovedSourceUrl(url).ok, true, `Expected URL to be allowed: ${url}`);
  }
});

test('validateContentSourceInput requires explicit license and attribution provenance', () => {
  const missingLicense = validateContentSourceInput({
    name: 'Open Grammar Feed',
    sourceType: 'licensed',
    sourceUrl: 'https://open.example.org/grammar',
    licenseName: '',
    attributionText: 'Adapted from Open Grammar.',
  });
  assert.equal(missingLicense.ok, false);

  const valid = validateContentSourceInput({
    name: 'British Council Licensed Pack',
    sourceType: 'licensed',
    sourceUrl: 'https://partners.example.org/packs',
    licenseName: 'CC-BY-4.0',
    attributionText: 'Licensed under CC-BY-4.0 by Partner Studio.',
  });
  assert.equal(valid.ok, true);
});

test('validateAndScoreContentCandidate validates, deduplicates, and rejects unsafe payloads while enforcing human review', () => {
  const source: ContentSourceRecord = {
    ...DEFAULT_APPROVED_CONTENT_SOURCES[0],
    createdAt: '2026-11-28T00:00:00.000Z',
    updatedAt: '2026-11-28T00:00:00.000Z',
  };

  const goodRes = validateAndScoreContentCandidate(
    {
      titleEn: 'Workplace Email Clarifications (B1)',
      titleBn: 'কর্মক্ষেত্রের ইমেইল স্পষ্টীকরণ',
      skill: 'writing',
      cefrLevel: 'B1',
      contentType: 'exercise',
      body: {
        summaryEn: 'Learn concise polite follow-up phrases for delayed project deliverables.',
        summaryBn: 'প্রজেক্ট বিলম্বের ক্ষেত্রে ভদ্র ও স্পষ্ট ফলো-আপ বাক্য শিখুন।',
        exercises: [
          {
            promptEn: 'Could you please ____ the updated timeline by Friday?',
            acceptedAnswers: ['share', 'send'],
            explanationEn: '"Share" or "send" pairs naturally with "updated timeline".',
          },
        ],
      },
    },
    { source, existingFingerprints: new Set() }
  );

  assert.equal(goodRes.ok, true);
  if (goodRes.ok) {
    assert.equal(goodRes.candidate.recommendedStatus, 'pending_review');
    assert.equal(goodRes.candidate.requiresHumanReview, true);
    assert.equal(goodRes.candidate.qualityScore, 100);

    // Duplicate detection on identical fingerprint
    const dupRes = validateAndScoreContentCandidate(
      {
        titleEn: 'Workplace Email Clarifications (B1)',
        titleBn: 'কর্মক্ষেত্রের ইমেইল স্পষ্টীকরণ',
        skill: 'writing',
        cefrLevel: 'B1',
        contentType: 'exercise',
        body: {
          summaryEn: 'Learn concise polite follow-up phrases for delayed project deliverables.',
          exercises: [
            {
              promptEn: 'Could you please ____ the updated timeline by Friday?',
              acceptedAnswers: ['share'],
              explanationEn: '"Share" pairs naturally with timeline.',
            },
          ],
        },
      },
      { source, existingFingerprints: new Set([goodRes.candidate.fingerprintSha256]) }
    );
    assert.equal(dupRes.ok, true);
    if (dupRes.ok) {
      assert.equal(dupRes.candidate.recommendedStatus, 'rejected');
      assert.ok(dupRes.candidate.validationIssues.some((i) => i.includes('Duplicate')));
    }
  }

  // Unsafe script injection must be rejected with qualityScore 0
  const xssRes = validateAndScoreContentCandidate(
    {
      titleEn: 'Injected Lesson <script>alert(1)</script>',
      skill: 'reading',
      cefrLevel: 'B1',
      contentType: 'lesson',
      body: {
        summaryEn: 'A normal looking summary with enough length to pass length checks.',
      },
    },
    { source, existingFingerprints: new Set() }
  );
  assert.equal(xssRes.ok, true);
  if (xssRes.ok) {
    assert.equal(xssRes.candidate.qualityScore, 0);
    assert.equal(xssRes.candidate.recommendedStatus, 'rejected');
  }
});

test('resolvePipelineStatusTransition enforces full human-in-the-loop review, schedule, publish, pause, and rollback lifecycle', () => {
  // Cannot publish straight from pending_review without human approval
  assert.equal(resolvePipelineStatusTransition('pending_review', 'publish').ok, false);
  assert.equal(resolvePipelineStatusTransition('pending_review', 'schedule').ok, false);

  // Full valid lifecycle
  const approved = resolvePipelineStatusTransition('pending_review', 'approve');
  assert.equal(approved.ok && approved.nextStatus === 'approved', true);

  const scheduled = resolvePipelineStatusTransition('approved', 'schedule');
  assert.equal(scheduled.ok && scheduled.nextStatus === 'scheduled', true);

  const published = resolvePipelineStatusTransition('scheduled', 'publish');
  assert.equal(published.ok && published.nextStatus === 'published', true);

  const paused = resolvePipelineStatusTransition('published', 'pause');
  assert.equal(paused.ok && paused.nextStatus === 'paused', true);

  const rolledBack = resolvePipelineStatusTransition('paused', 'rollback');
  assert.equal(rolledBack.ok && rolledBack.nextStatus === 'rolled_back', true);
});

test('computeContentFingerprint is deterministic and case/whitespace normalized', () => {
  const fp1 = computeContentFingerprint({
    titleEn: 'Daily Greetings',
    skill: 'speaking',
    cefrLevel: 'A1',
    summaryEn: 'Natural greetings for everyday life.',
  });
  const fp2 = computeContentFingerprint({
    titleEn: '  daily   greetings ',
    skill: 'speaking',
    cefrLevel: 'a1',
    summaryEn: 'Natural  greetings for everyday life.',
  });
  assert.equal(fp1, fp2);
});
