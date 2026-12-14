// HTTPS browser -> SWA managed function -> fixed existing backend.
// Preserve the VM's public route/method boundary; this is not an open proxy.
function createProxyHandler({ origin, fetchImpl = fetch, timeoutMs = 40000 } = {}) {
  return async function proxy(request, context) {
    const path = request.params.path || '';
    const readOnly = path === 'healthz' || /^ingest\/videos(?:\/[A-Za-z0-9_-]+)?$/.test(path);
    const write = path === 'ask' || path === 'tts';
    if (!readOnly && !write) return { status: 404, jsonBody: { error: 'API route not found.' } };
    if ((readOnly && !['GET', 'HEAD'].includes(request.method)) || (write && request.method !== 'POST')) {
      return { status: 405, headers: { Allow: readOnly ? 'GET, HEAD' : 'POST' }, jsonBody: { error: 'Method not allowed.' } };
    }
    if (!origin) return { status: 503, jsonBody: { error: 'API backend is not configured.' } };
    const target = new URL(path === 'healthz' ? '/healthz' : `/api/${path}`, origin);
    target.search = new URL(request.url).search;
    let body;
    if (write) {
      const type = request.headers.get('content-type') || '';
      if (!/^application\/json(?:;|$)/i.test(type)) return { status: 415, jsonBody: { error: 'JSON body required.' } };
      body = await request.arrayBuffer();
      if (body.byteLength > 65536) return { status: 413, jsonBody: { error: 'Question is too large.' } };
    }
    try {
      const upstream = await fetchImpl(target, {
        method: request.method,
        headers: write ? { 'Content-Type': 'application/json' } : {},
        body,
        signal: AbortSignal.timeout(timeoutMs),
        redirect: 'manual',
      });
      if (upstream.status >= 300 && upstream.status < 400) {
        const redirectError = new Error('Unexpected backend redirect');
        redirectError.code = 'UPSTREAM_REDIRECT';
        throw redirectError;
      }
      return {
        status: upstream.status,
        headers: {
          'Content-Type': upstream.headers.get('content-type') || 'application/json',
          'Cache-Control': 'no-store',
        },
        body: request.method === 'HEAD' ? undefined : Buffer.from(await upstream.arrayBuffer()),
      };
    } catch (error) {
      const timeout = error.name === 'TimeoutError' || error.name === 'AbortError';
      const code = error.cause?.code || error.code || 'UPSTREAM_UNAVAILABLE';
      context?.error('Backend gateway request failed', { name: error.name, code });
      return { status: timeout ? 504 : 502, jsonBody: {
        success: false,
        error: timeout ? 'The answer took too long. Please retry.' : 'The API backend is temporarily unavailable. Please retry.',
        ...(path === 'healthz' && /^[A-Z0-9_]+$/.test(code) ? { code } : {}),
      } };
    }
  };
}

module.exports = { createProxyHandler };
