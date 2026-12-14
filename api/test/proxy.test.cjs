const test = require('node:test');
const assert = require('node:assert/strict');
const { createProxyHandler } = require('../src/proxy.cjs');
function request(path, method = 'GET', body = '{}', type = 'application/json') {
  return { params: { path }, method, url: `https://ui.example/api/${path}?limit=5`,
    headers: new Headers({ 'content-type': type }),
    arrayBuffer: async () => new TextEncoder().encode(body).buffer };
}
test('same-origin health check reaches the existing backend healthz', async () => {
  const handler = createProxyHandler({ origin: 'http://4.186.168.62', fetchImpl: async (url, options) => {
    assert.equal(url.origin, 'http://4.186.168.62');
    assert.equal(url.pathname, '/healthz');
    assert.equal(options.method, 'GET');
    return new Response('{"ok":true}', { headers: { 'content-type': 'application/json' } });
  } });
  const response = await handler(request('healthz'));
  assert.equal(response.status, 200);
  assert.deepEqual(JSON.parse(response.body), { ok: true });
});
test('chat forwards JSON and preserves source citations and upstream status', async () => {
  const data = { answer: 'Answer [Source 1]', sources: [{ videoId: 'v1' }] };
  const handler = createProxyHandler({ origin: 'http://4.186.168.62', fetchImpl: async (url, options) => {
    assert.equal(url.pathname, '/api/ask');
    assert.deepEqual(JSON.parse(Buffer.from(options.body)), { question: 'भजन कैसे करें' });
    assert.equal(options.redirect, 'manual');
    return new Response(JSON.stringify(data), { headers: { 'content-type': 'application/json' } });
  } });
  assert.deepEqual(JSON.parse((await handler(request('ask', 'POST', '{"question":"भजन कैसे करें"}'))).body), data);
});
test('read-only video routes keep query parameters and reject mutations', async () => {
  const handler = createProxyHandler({ origin: 'http://4.186.168.62', fetchImpl: async url => {
    assert.equal(url.pathname, '/api/ingest/videos');
    assert.equal(url.search, '?limit=5');
    return new Response('{}', { status: 200 });
  } });
  assert.equal((await handler(request('ingest/videos'))).status, 200);
  assert.equal((await handler(request('ingest/videos/a_b-1', 'POST'))).status, 405);
});
test('unknown/admin/traversal/absolute paths never reach backend', async () => {
  const handler = createProxyHandler({ origin: 'http://4.186.168.62', fetchImpl: () => assert.fail('unexpected backend request') });
  for (const path of ['ingest/process', 'seed', '../ask', 'https://example.com', 'ingest/videos/../../ask']) {
    assert.equal((await handler(request(path, 'POST'))).status, 404);
  }
  assert.equal((await handler(request('ask'))).status, 405);
});
test('backend errors stay errors; cookies and backend headers are not forwarded', async () => {
  const handler = createProxyHandler({ origin: 'http://4.186.168.62', fetchImpl: async () =>
    new Response('{"error":"Search unavailable"}', { status: 503,
      headers: { 'content-type': 'application/json', 'set-cookie': 'private=value' } }) });
  const response = await handler(request('ask', 'POST'));
  assert.equal(response.status, 503);
  assert.equal(response.headers['set-cookie'], undefined);
  assert.equal(response.headers['Cache-Control'], 'no-store');
});
test('TTS binary output is preserved', async () => {
  const handler = createProxyHandler({ origin: 'http://4.186.168.62', fetchImpl: async () =>
    new Response(new Uint8Array([0, 255, 64]), { headers: { 'content-type': 'audio/mpeg' } }) });
  const response = await handler(request('tts', 'POST'));
  assert.equal(response.headers['Content-Type'], 'audio/mpeg');
  assert.deepEqual([...response.body], [0, 255, 64]);
});
test('misconfiguration, transport failure and timeout return honest errors', async () => {
  assert.equal((await createProxyHandler()(request('healthz'))).status, 503);
  for (const [name, status] of [['TypeError', 502], ['TimeoutError', 504]]) {
    const handler = createProxyHandler({ origin: 'http://4.186.168.62', fetchImpl: async () => {
      const error = new Error('private upstream detail'); error.name = name; throw error;
    } });
    const response = await handler(request('ask', 'POST'));
    assert.equal(response.status, status);
    assert.ok(!response.jsonBody.error.includes('private'));
  }
});
test('non-JSON and oversized request bodies are rejected', async () => {
  const handler = createProxyHandler({ origin: 'http://4.186.168.62', fetchImpl: () => assert.fail('unexpected backend request') });
  assert.equal((await handler(request('ask', 'POST', '{}', 'text/plain'))).status, 415);
  assert.equal((await handler(request('ask', 'POST', 'x'.repeat(65537)))).status, 413);
});
