const test = require('node:test');
const assert = require('node:assert/strict');
const { planConversationSearch, smallTalkReply } = require('../services/conversationUnderstanding');
const profile = require('../config/transcriptVocabulary.json');

test('greetings, thanks and identity are conversational without invented teachings', () => {
  for (const question of ['hi', 'hiiii bro', 'hello', 'हाय', 'राधे राधे 🙏', 'thx', 'thanks a lot', 'who are you']) {
    const reply = smallTalkReply(question);
    assert.ok(reply, question);
    assert.ok(!reply.answer.includes('[Source'));
  }
  assert.equal(smallTalkReply('who are you', 'english').intent, 'identity');
  assert.match(smallTalkReply('who are you', 'english').answer, /AI assistant/);
  assert.match(smallTalkReply('who are you', 'auto').answer, /^I'm/);
});
test('greeting plus a concern is never swallowed as small talk', () => {
  for (const question of ['hi bro tension ho rahi hai', 'hello how do I stop overthinking', 'thanks but mujhe gussa aata hai', 'shiva kya hai']) {
    assert.equal(smallTalkReply(question), null, question);
  }
});
test('casual phrases resolve to corpus-backed concepts with word boundaries', () => {
  const cases = [
    ['bro dimag band nhi hota yaar', 'overthinking'],
    ['mera breakup ho gya move on nahi ho raha', 'heartbreak'],
    ['exam ka stress hai', 'study'],
    ['phone addiction hai reels chhod nahi pata', 'phone_habit'],
    ['mood off hai', 'sadness'],
    ['mujhe anxiety हो रही है', 'anxiety'],
    ['I keep procrastinating, I am lazy', 'discipline'],
  ];
  for (const [question, expected] of cases) {
    const plan = planConversationSearch(question);
    assert.ok(plan.concepts.includes(expected), question);
    for (const word of plan.vocabulary) {
      assert.ok(Object.values(profile.concepts).flat().some(t => t.term === word && t.chunks > 0));
    }
  }
  assert.deepEqual(planConversationSearch('prasad').concepts, []);
});
test('specific concern suppresses unrelated broader aliases', () => {
  assert.deepEqual(planConversationSearch('phone addiction').concepts, ['phone_habit']);
  assert.deepEqual(planConversationSearch('porn addiction').concepts, ['lust']);
  const plan = planConversationSearch('breakup with my girlfriend');
  assert.ok(plan.concepts.includes('heartbreak'));
  assert.ok(!plan.concepts.includes('relationships'));
});
test('hi/thanks API path requires neither database nor provider calls', async () => {
  const neon = require('../services/neonRetrievalService');
  const keys = ['GROQ_API_KEY', 'GEMINI_API_KEY', 'OPENAI_API_KEY'];
  const saved = Object.fromEntries(keys.map(k => [k, process.env[k]]));
  keys.forEach(k => delete process.env[k]);
  const previousSearch = neon.searchNeonChunks;
  neon.searchNeonChunks = () => assert.fail('No transcript search for small talk');
  const path = require.resolve('../controllers/askController');
  delete require.cache[path];
  try {
    const ask = require(path);
    for (const question of ['hi', 'thanks', 'aap maharaj ji ho']) {
      let result;
      const res = { json(data) { result = data; }, status(code) { assert.fail(`Unexpected ${code}`); } };
      await ask({ body: { question, language: 'auto', history: [{ role: 'user', content: 'old question' }] } }, res);
      assert.equal(result.retrievalMode, 'conversation');
      assert.deepEqual(result.sources, []);
      assert.deepEqual(result.providers, []);
      assert.equal(result.timing.aiMs, 0);
    }
  } finally {
    neon.searchNeonChunks = previousSearch;
    delete require.cache[path];
    keys.forEach(k => saved[k] === undefined ? delete process.env[k] : process.env[k] = saved[k]);
  }
});
