const test = require('node:test');
const assert = require('node:assert/strict');
const {
  classifyAndResolveFollowUp,
  normalizePreviousSources,
  parseClassificationJson,
} = require('../services/chatFollowUp');

test('returns NEW_TOPIC immediately when history is empty', async () => {
  let called = false;
  const res = await classifyAndResolveFollowUp({
    question: 'naam jap kaise kare',
    history: [],
    previousSources: [],
    callClassifier: async () => {
      called = true;
      return '{}';
    },
  });
  assert.equal(called, false);
  assert.deepEqual(res, { intent: 'NEW_TOPIC', standaloneHindiQuery: '' });
});

test('routes SAME_CONTEXT when previousSources exist', async () => {
  const res = await classifyAndResolveFollowUp({
    question: 'asan sabdo m smjhao . isi ko',
    history: [
      { role: 'user', content: 'man budhi y sab kya h?' },
      { role: 'assistant', content: 'मन और बुद्धि प्रकृति के यंत्र हैं...' },
    ],
    previousSources: [{ videoId: 'abc', quote: 'मन और बुद्धि...' }],
    callClassifier: async () => '{"intent":"SAME_CONTEXT","standaloneHindiQuery":""}',
  });
  assert.equal(res.intent, 'SAME_CONTEXT');
});

test('downgrades SAME_CONTEXT to NEW_SEARCH when previousSources are empty', async () => {
  const res = await classifyAndResolveFollowUp({
    question: 'asan sabdo m smjhao',
    history: [
      { role: 'user', content: 'man budhi y sab kya h?' },
      { role: 'assistant', content: 'कुछ उत्तर' },
    ],
    previousSources: [],
    callClassifier: async () => '{"intent":"SAME_CONTEXT","standaloneHindiQuery":"मन बुद्धि क्या हैं"}',
  });
  assert.equal(res.intent, 'NEW_SEARCH');
  assert.equal(res.standaloneHindiQuery, 'मन बुद्धि क्या हैं');
});

test('falls back safely when classifier returns malformed output', async () => {
  const res = await classifyAndResolveFollowUp({
    question: 'antahkarn kya hai',
    history: [{ role: 'user', content: 'man kya hai' }],
    previousSources: [],
    callClassifier: async () => 'not json at all',
  });
  assert.deepEqual(res, { intent: 'NEW_TOPIC', standaloneHindiQuery: '' });
});

test('parseClassificationJson strips markdown fences', () => {
  const parsed = parseClassificationJson('```json\n{"intent":"NEW_SEARCH","standaloneHindiQuery":"मन और अंतःकरण"}\n```');
  assert.deepEqual(parsed, { intent: 'NEW_SEARCH', standaloneHindiQuery: 'मन और अंतःकरण' });
});

test('normalizePreviousSources preserves required citation fields', () => {
  const normalized = normalizePreviousSources([
    { videoId: 'v1', title: '#483', url: 'https://yt', startTime: 100, endTime: 150, quote: 'मन बुद्धि' },
    { videoId: 'v2' }, // missing quote -> filtered out
  ]);
  assert.equal(normalized.length, 1);
  assert.equal(normalized[0].videoId, 'v1');
  assert.equal(normalized[0].quote, 'मन बुद्धि');
});
