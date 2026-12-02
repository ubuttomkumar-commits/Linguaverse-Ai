import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BANGLA_BRIDGE_EXERCISES,
  BANGLA_BRIDGE_PATTERNS,
  detectBanglaInterferenceInEnglish,
  evaluateBanglaBridgeDeterministically,
  normalizeBanglaBridgeEvaluation,
  validateBanglaBridgeInput,
} from './banglaBridgeEngine.ts';

test('Bangla Bridge catalog provides multi-register alternatives and never enforces single rigid translations', () => {
  assert.ok(BANGLA_BRIDGE_PATTERNS.length >= 8);
  assert.ok(BANGLA_BRIDGE_EXERCISES.length >= 6);
  for (const ex of BANGLA_BRIDGE_EXERCISES) {
    const registers = new Set(ex.acceptedExamples.map((a) => a.register));
    assert.ok(registers.has('everyday'), `${ex.id} must include everyday register`);
    assert.ok(registers.has('workplace'), `${ex.id} must include workplace register`);
    assert.ok(registers.has('formal'), `${ex.id} must include formal register`);
  }
});

test('validateBanglaBridgeInput enforces length bounds and sanitizes enum options', () => {
  assert.equal(validateBanglaBridgeInput(null).ok, false);
  assert.equal(validateBanglaBridgeInput({ banglaText: 'hi' }).ok, false);
  assert.equal(validateBanglaBridgeInput({ banglaText: 'আ'.repeat(650) }).ok, false);

  const valid = validateBanglaBridgeInput({
    banglaText: 'আমি আপনার সাথে একমত।',
    learnerAttemptEn: 'I am agree with you.',
    targetRegister: 'workplace',
    explanationMode: 'english_only',
  });
  assert.equal(valid.ok, true);
  assert.equal(valid.cleaned?.targetRegister, 'workplace');
  assert.equal(valid.cleaned?.explanationMode, 'english_only');
});

test('detectBanglaInterferenceInEnglish catches common Bangla-L1 traps without false positives on clean English', () => {
  const traps = detectBanglaInterferenceInEnglish(
    'I am agree that we should discuss about this and return back the report, since two years we cope up with it.'
  );
  const ids = new Set(traps.map((t) => t.patternId));
  assert.ok(ids.has('bb_copula_agree'));
  assert.ok(ids.has('bb_prep_discuss'));
  assert.ok(ids.has('bb_collocation_return'));
  assert.ok(ids.has('bb_collocation_cope'));
  assert.ok(ids.has('bb_since_duration'));

  const clean = detectBanglaInterferenceInEnglish(
    'I completely agree that we should discuss this tomorrow and return the report on time.'
  );
  assert.equal(clean.length, 0);
});

test('evaluateBanglaBridgeDeterministically tags output honestly as deterministic_rules and refines detected traps', () => {
  const validated = validateBanglaBridgeInput({
    banglaText: 'আমি আপনার সাথে একমত।',
    learnerAttemptEn: 'I am agree with you.',
    targetRegister: 'workplace',
    explanationMode: 'bilingual',
  });
  assert.ok(validated.cleaned);
  const res = evaluateBanglaBridgeDeterministically(validated.cleaned);
  assert.equal(res.evaluationSource, 'deterministic_rules');
  assert.equal(res.naturalAlternatives.length, 3);
  assert.equal(res.interferenceWarnings.length, 1);
  assert.equal(res.attemptFeedback?.clarityAssessment, 'understandable_with_improvements');
  assert.match(res.attemptFeedback?.refinedVersionEn ?? '', /^I agree with you\.$/);
});

test('normalizeBanglaBridgeEvaluation merges AI alternatives with deterministic trap checks', () => {
  const validated = validateBanglaBridgeInput({
    banglaText: 'আমরা আজকে বাজেট নিয়ে আলোচনা করব।',
    learnerAttemptEn: 'We will discuss about the budget today.',
    targetRegister: 'workplace',
    explanationMode: 'bilingual',
  });
  assert.ok(validated.cleaned);
  const normalized = normalizeBanglaBridgeEvaluation(
    {
      meaningSummaryEn: 'Planning a budget review session.',
      naturalAlternatives: [
        { register: 'everyday', english: 'We will talk about the budget today.', contextNoteEn: 'Casual' },
        { register: 'workplace', english: 'Let us discuss the budget today.', contextNoteEn: 'Workplace' },
      ],
      clarityAssessment: 'understandable_with_improvements',
      refinedVersionEn: 'We will discuss the budget today.',
    },
    validated.cleaned,
    'gemini-4-hydrogen'
  );
  assert.equal(normalized.evaluationSource, 'gemini_ai');
  assert.equal(normalized.modelUsed, 'gemini-4-hydrogen');
  assert.equal(normalized.naturalAlternatives.length, 2);
  assert.ok(normalized.interferenceWarnings.some((w) => w.patternId === 'bb_prep_discuss'));
});
