// Streaming translation, against a MOCKED Gemini endpoint. It is not proof that the live model streams.
import test from 'node:test';
import assert from 'node:assert/strict';
import { handle } from '../../worker/src/index.js';
import { createServer } from '../index.mjs';

const PID = 'tachinick-880ab';
const b64u = (b) => Buffer.from(b).toString('base64url');
const kp = await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
const jwk = { ...(await crypto.subtle.exportKey('jwk', kp.publicKey)), kid: 'k1' };
let n = 0;
async function token() {
  const t = Math.floor(Date.now() / 1000);
  const s = b64u(JSON.stringify({ alg: 'RS256', kid: 'k1' })) + '.' + b64u(JSON.stringify({ aud: PID, iss: 'https://securetoken.google.com/' + PID, sub: 'tr' + ++n, iat: t - 5, exp: t + 600 }));
  return s + '.' + b64u(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', kp.privateKey, new TextEncoder().encode(s)));
}
const env = { GEMINI_API_KEY: 'k', GEMINI_MODEL: 'm', FIREBASE_PROJECT_ID: PID, ALLOW_MEMORY_RATE_LIMIT: '1' };
const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0, 0, 0, 0, 0]).toString('base64');
const enc = new TextEncoder(), ORIGIN = 'https://tachinick-880ab.web.app';
const ev = (text, finishReason) => 'data: ' + JSON.stringify({ candidates: [{ content: { parts: [{ text }] }, ...(finishReason ? { finishReason } : {}) }] }) + '\r\n\r\n';
/* split the provider bytes at awkward places, including inside a Bengali character */
const chunked = (s) => { const b = enc.encode(s); return new ReadableStream({ start(c) { for (let i = 0; i < b.length; i += 7) c.enqueue(b.slice(i, i + 7)); c.close(); } }); };
const mockOf = (answer, urls) => async (u, init) => {
  if (String(u).includes('service_accounts')) return new Response(JSON.stringify({ keys: [jwk] }));
  urls.push(String(u));
  return answer(init);
};
const request = async (accept, auth = true) => new Request('https://x/api/ai/translate', { method: 'POST', headers: { 'content-type': 'application/json', origin: ORIGIN, accept, ...(auth ? { authorization: 'Bearer ' + await token() } : {}) }, body: JSON.stringify({ input: { text: 'আমি', from: 'bn', to: 'en' } }) });
const events = (s) => s.split('\n\n').filter(Boolean).map((l) => JSON.parse(l.slice(5)));
const SSE = 'text/event-stream, application/json';

test('stream: pieces arrive as events and finish with the whole text', async () => {
  const urls = [];
  const r = await handle(await request(SSE), env, mockOf(() => new Response(chunked(ev('আমি ') + ev('যাব', 'STOP'))), urls));
  assert.equal(r.status, 200);
  assert.match(r.headers.get('content-type'), /^text\/event-stream/);
  assert.equal(r.headers.get('access-control-allow-origin'), ORIGIN);
  assert.match(urls[0], /:streamGenerateContent\?alt=sse$/);
  assert.deepEqual(events(await r.text()), [{ delta: 'আমি ' }, { delta: 'যাব' }, { done: true, text: 'আমি যাব' }]);
});

test('stream: sign-in still required, provider errors stay JSON, a cut-off answer is an error event', async () => {
  const no = await handle(await request(SSE, false), env, mockOf(() => { throw new Error('provider must not be called'); }, []));
  assert.equal(no.status, 401);
  const limited = await handle(await request(SSE), env, mockOf(() => new Response('{}', { status: 429 }), []));
  assert.equal(limited.status, 429);
  assert.match(limited.headers.get('content-type'), /json/);
  const cut = await handle(await request(SSE), env, mockOf(() => new Response(chunked(ev('half'))), []));
  assert.equal(events(await cut.text()).at(-1).error.code, 'bad_upstream');
});

test('stream: without the Accept header the reply is the same JSON as before', async () => {
  const urls = [];
  const r = await handle(await request('application/json'), env, mockOf(() => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: 'I' }] }, finishReason: 'STOP' }] })), urls));
  assert.equal((await r.json()).data.text, 'I');
  assert.match(urls[0], /:generateContent$/);
});

test('node server forwards each piece before the provider has finished', async () => {
  let release;
  const gate = new Promise((ok) => { release = ok; });
  const body = new ReadableStream({ async start(c) { c.enqueue(enc.encode(ev('one '))); await gate; c.enqueue(enc.encode(ev('two', 'STOP'))); c.close(); } });
  const server = createServer(env, mockOf(() => new Response(body), []));
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  try {
    const q = await request(SSE);
    const r = await fetch('http://127.0.0.1:' + server.address().port + '/api/ai/translate', { method: 'POST', headers: q.headers, body: await q.text() });
    const reader = r.body.getReader(), dec = new TextDecoder();
    const first = dec.decode((await reader.read()).value);
    assert.deepEqual(events(first), [{ delta: 'one ' }]);
    release();
    let rest = '';
    for (;;) { const { value, done } = await reader.read(); if (done) break; rest += dec.decode(value); }
    assert.equal(events(rest).at(-1).text, 'one two');
  } finally { server.closeAllConnections(); server.close(); }
});

test('errors carry a request id and say when the key or the model is the problem', async () => {
  const bad = async (status, body) => handle(await request('application/json'), env, mockOf(() => new Response(JSON.stringify(body), { status }), []));
  const key = await bad(400, { error: { status: 'INVALID_ARGUMENT', details: [{ reason: 'API_KEY_INVALID' }] } });
  const j = await key.json();
  assert.equal(j.error.code, 'provider_auth');
  assert.equal(key.headers.get('x-request-id'), j.requestId);
  assert.match(key.headers.get('access-control-expose-headers'), /X-Request-Id/);
  assert.equal((await (await bad(404, { error: { status: 'NOT_FOUND' } })).json()).error.code, 'provider_model');
});
