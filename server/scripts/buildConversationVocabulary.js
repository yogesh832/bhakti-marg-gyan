// Reads the complete indexed corpus. Persists word frequencies, never transcripts.
const fs = require('node:fs');
const path = require('node:path');
const intents = require('../config/conversationIntents');
const { getPool } = require('../db/neonDb');
async function main() {
  const pool = getPool();
  const client = await pool.connect();
  try {
    await client.query('SET statement_timeout=120000');
    const counts = (await client.query(`SELECT count(*)::int AS chunks,
      count(DISTINCT c.video_id)::int AS videos FROM transcript_chunks c
      JOIN videos v USING(video_id) WHERE v.status='done'`)).rows[0];
    const result = await client.query(`SELECT word,ndoc,nentry FROM ts_stat(
      $$SELECT to_tsvector('simple', c.text) FROM transcript_chunks c
      JOIN videos v USING(video_id) WHERE v.status='done'$$)
      WHERE word ~ '[ऀ-ॿ]' ORDER BY ndoc DESC, word`);
    const frequencies = new Map(result.rows.map(r => [r.word, { chunks: r.ndoc, occurrences: r.nentry }]));
    const concepts = Object.fromEntries(intents.map(intent => [intent.id,
      intent.terms.map(term => ({ term, ...(frequencies.get(term) || { chunks: 0, occurrences: 0 }) }))]));
    const report = { version: 1, generatedAt: new Date().toISOString(), corpus: counts,
      uniqueHindiTerms: frequencies.size, concepts, frequentTerms: result.rows.slice(0, 600) };
    const destination = path.resolve(__dirname, '../config/transcriptVocabulary.json');
    fs.writeFileSync(destination + '.tmp', JSON.stringify(report, null, 2));
    fs.renameSync(destination + '.tmp', destination);
    console.log(JSON.stringify({ corpus: counts, uniqueHindiTerms: frequencies.size,
      supportedConcepts: Object.values(concepts).filter(terms => terms.some(t => t.chunks > 0)).length,
      missingTerms: Object.values(concepts).flat().filter(t => !t.chunks).map(t => t.term) }));
  } finally { client.release(); await pool.end(); }
}
if (require.main === module) main().catch(error => { console.error(error.message); process.exitCode = 1; });
