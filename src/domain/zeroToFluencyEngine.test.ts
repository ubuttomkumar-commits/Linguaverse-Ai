import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CONVERSATIONAL_SENTENCE_FRAMES,
  SHADOWING_LISTEN_DRILLS,
  TPR_ACTION_CATALOG,
  assembleSentenceFrame,
  evaluateListenTapChunks,
  evaluateTprSelection,
  getScaffoldVisibility,
} from './zeroToFluencyEngine';

test('getScaffoldVisibility fades Bangla scaffolding cleanly from Full Bangla to English Immersion', () => {
  assert.deepEqual(getScaffoldVisibility('full_bangla'), {
    showBanglaTranslation: true,
    showBanglaPronunciation: true,
    showPhoneticIpa: true,
  });
  assert.deepEqual(getScaffoldVisibility('guided_hints'), {
    showBanglaTranslation: false,
    showBanglaPronunciation: true,
    showPhoneticIpa: true,
  });
  assert.deepEqual(getScaffoldVisibility('english_immersion'), {
    showBanglaTranslation: false,
    showBanglaPronunciation: false,
    showPhoneticIpa: false,
  });
});

test('assembleSentenceFrame constructs natural English sentence, Bangla translation, and Bangla phonetic guide', () => {
  const frame = CONVERSATIONAL_SENTENCE_FRAMES[0];
  const built = assembleSentenceFrame(frame, 'slot-tea');
  assert.equal(built.english, 'Can I have a cup of tea, please?');
  assert.equal(built.bangla, 'আমি কি এক কাপ চা পেতে পারি, দয়া করে?');
  assert.equal(built.banglaPronunciation, 'ক্যান আই হ্যাভ আ কাপ অব টি, প্লিজ?');
});

test('evaluateTprSelection and evaluateListenTapChunks verify learner answers accurately', () => {
  const tpr = TPR_ACTION_CATALOG[0];
  assert.equal(evaluateTprSelection(tpr, tpr.englishPhrase).correct, true);
  assert.equal(evaluateTprSelection(tpr, tpr.distractorPhrases[0]).correct, false);

  const drill = SHADOWING_LISTEN_DRILLS[0];
  assert.equal(evaluateListenTapChunks(drill, drill.chunks).correct, true);
  assert.equal(
    evaluateListenTapChunks(drill, [...drill.chunks.slice(0, 3), drill.distractorChunk]).correct,
    false
  );
});
