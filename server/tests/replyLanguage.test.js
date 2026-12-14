const test = require('node:test');
const assert = require('node:assert/strict');
const { resolveReplyLanguage: resolve } = require('../services/replyLanguage');
const { classifyAndResolveFollowUp } = require('../services/chatFollowUp');
const { smallTalkReply } = require('../services/conversationUnderstanding');
test('Hindi is default, saved English is preserved', () => {
  for (const preference of [undefined, 'auto', 'tamil']) assert.equal(resolve('How can I find peace?', preference).language, 'hindi');
  assert.equal(resolve('How can I find peace?', 'english').language, 'english');
});
test('explicit language commands override preferences', () => {
  for (const question of ['hindi m do', 'hindi m likh k do', 'हिंदी में लिखिए', 'please translate this to Hindi']) assert.deepEqual(resolve(question, 'english'), { language: 'hindi', explicit: true, only: true });
  assert.equal(resolve('English mein batao', 'hindi').language, 'english');
  assert.equal(resolve('Hinglish me do', 'hindi').language, 'hinglish');
  assert.deepEqual(resolve('hindi me batao bhajan kaise karu', 'english'), { language: 'hindi', explicit: true, only: false });
});
test('incidental mentions and negations do not switch', () => {
  for (const question of ['Hindi films make me angry', 'hindi me mat bolo', 'do not reply in English']) assert.equal(resolve(question, 'hinglish').language, 'hinglish');
});
test('language-only follow-up retains sources and skips classifier', async () => {
  const result = await classifyAndResolveFollowUp({ question: 'hindi m likh k do', history: [{ role: 'assistant', content: 'Attachment causes suffering.' }], previousSources: [{ quote: 'मोह से दुख होता है' }], callClassifier: () => { throw new Error('must not call classifier'); } });
  assert.equal(result.intent, 'SAME_CONTEXT');
});
test('explicit Hinglish is Roman; default greeting is Hindi', () => {
  assert.ok(!/[ऀ-ॿ]/u.test(smallTalkReply('नमस्ते', 'hinglish').answer));
  assert.match(smallTalkReply('hi', resolve('hi').language).answer, /[ऀ-ॿ]/u);
});
