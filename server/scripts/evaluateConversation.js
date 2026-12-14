// Explicit --live opt-in: calls configured answer providers and reads Neon.
const fs = require('node:fs');
const path = require('node:path');
require('../db/neonDb');
const ask = require('../controllers/askController');
const { getPool } = require('../db/neonDb');
const cases = [
  { question: 'hi bro', mode: 'conversation' },
  { question: 'thanks', mode: 'conversation' },
  { question: 'tum kaun ho', mode: 'conversation' },
  { question: 'bro dimag band nhi hota yaar, overthinking se thak gaya hu', concept: 'overthinking' },
  { question: 'mera breakup ho gya hai, uski yaad baar baar aati hai', concept: 'heartbreak' },
  { question: 'exam ka stress hai aur padhai pe focus nahi ho raha', concept: 'study' },
  { question: 'reels scroll karta rehta hu, phone nahi chhoot raha', concept: 'phone_habit' },
  { question: 'choti choti baat pe gussa aa jata h', concept: 'anger' },
  { question: 'mujhe anxiety हो रही है', concept: 'anxiety' },
  { question: 'भजन कैसे करें?', concept: 'devotion' },
];
async function main() {
  if (!process.argv.includes('--live')) throw new Error('Use --live to authorize provider requests.');
  const results = [];
  try {
    for (const item of cases) {
      let body, status = 200;
      await ask({ body: { question: item.question, language: 'auto' } }, {
        status(code) { status = code; return this; }, json(value) { body = value; return this; },
      });
      const passed = status === 200 && body.success && (item.mode
        ? body.retrievalMode === item.mode && body.sourceCount === 0
        : body.sourceCount > 0 && body.understanding?.concepts.includes(item.concept));
      const result = { question: item.question, expectedConcept: item.concept, expectedMode: item.mode,
        passed, status, mode: body.retrievalMode, concepts: body.understanding?.concepts,
        sourceCount: body.sourceCount, timing: body.timing,
        sources: body.sources?.map(s => ({ videoId: s.videoId, title: s.title, startTime: s.startTime })),
        error: body.error };
      results.push(result);
      console.log(JSON.stringify({ ...result, sources: undefined, answerPreview: body.answer?.split('<<<more>>>')[0] }));
    }
    const report = { at: new Date().toISOString(), passed: results.filter(r => r.passed).length,
      total: results.length, results };
    fs.writeFileSync(path.resolve(__dirname, '../seed-progress/conversation-evaluation.json'), JSON.stringify(report, null, 2));
    if (report.passed !== report.total) process.exitCode = 1;
  } finally { if (getPool()) await getPool().end(); }
}
if (require.main === module) main().catch(error => { console.error(error.message); process.exitCode = 1; });
