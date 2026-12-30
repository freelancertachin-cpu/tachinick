// The Node server over real HTTP. Token checks are REAL RS256 with keys generated here; Google's key endpoint,
// Gemini and ClearBackdrop are MOCKED (no network), so this is not proof that the live providers work.
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer, readEnv } from '../index.mjs';

const PID = 'tachinick-880ab', ORIGIN = 'https://tachinick-880ab.web.app';
const b64u = (b) => Buffer.from(b).toString('base64url');
const kp = await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
const jwk = { ...(await crypto.subtle.exportKey('jwk', kp.publicKey)), kid: 'k1' };
async function token(sub = 'u1') {
  const n = Math.floor(Date.now() / 1000);
  const s = b64u(JSON.stringify({ alg: 'RS256', kid: 'k1' })) + '.' + b64u(JSON.stringify({ aud: PID, iss: 'https://securetoken.google.com/' + PID, sub, iat: n - 5, exp: n + 600 }));
  return s + '.' + b64u(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', kp.privateKey, new TextEncoder().encode(s)));
}
const png = Buffer.alloc(300); png.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const seen = [];
const mock = async (u, init) => {
  u = String(u);
  if (u.includes('service_accounts')) return new Response(JSON.stringify({ keys: [jwk] }));
  seen.push({ u, init });
  if (u.includes('clearbackdrop')) return new Response(png, { headers: { 'content-type': 'image/png' } });
  const json = String(init.body).includes('responseMimeType');
  return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: json ? '{"hashtags":["tea","চা"]}' : 'RESULT' }] }, finishReason: 'STOP' }] }));
};
const env = readEnv({ GEMINI_API_KEY: 'test-gemini-key', GEMINI_MODEL: 'test-model', FIREBASE_PROJECT_ID: PID, CLEARBACKDROP_API_KEY: 'test-bg-key', UNRELATED: 'x' });
let server, base;
before(async () => { server = createServer(env, mock); await new Promise((r) => server.listen(0, '127.0.0.1', r)); base = 'http://127.0.0.1:' + server.address().port; });
after(() => { server.closeAllConnections(); server.close(); });
const post = async (path, input, { tok, origin = ORIGIN, raw } = {}) => {
  const headers = { 'content-type': 'application/json', origin };
  if (tok !== null) headers.authorization = 'Bearer ' + (tok || await token());
  const r = await fetch(base + path, { method: 'POST', headers, body: raw ?? JSON.stringify({ input }) });
  const text = await r.text();
  return { r, text, j: JSON.parse(text) };
};

test('health and status; no secret values anywhere', async () => {
  assert.deepEqual(await (await fetch(base + '/health')).json(), { ok: true });
  const s = await (await fetch(base + '/api/status', { headers: { origin: ORIGIN } })).text(), j = JSON.parse(s);
  assert.deepEqual(j.features, { translator: true, writer: true, hashtags: true, application: true, imagetext: true, website: true, bgremove: true });
  assert.equal(j.rateLimiting, 'instance-only');
  assert.doesNotMatch(s, /test-gemini-key|test-bg-key/);
});
test('every existing route answers in the same v1 shape', async () => {
  for (const [path, input] of [['translate', { text: 'আমি', to: 'en' }], ['write', { text: 'tea', mode: 'generate' }], ['application', { text: 'ছুটি চাই' }], ['hashtags', { text: 'tea hashtags' }]]) {
    const { r, j, text } = await post('/api/ai/' + path, input);
    assert.equal(r.status, 200, path + ' ' + text);
    assert.equal(j.ok, true); assert.equal(j.provider, 'gemini'); assert.ok(j.requestId);
    assert.equal(r.headers.get('access-control-allow-origin'), ORIGIN);
    assert.ok(path === 'hashtags' ? j.data.hashtags.includes('চা') : j.data.text === 'RESULT');
    assert.doesNotMatch(text, /test-gemini-key/);
  }
  const g = seen.at(-1);
  assert.equal(g.init.headers['x-goog-api-key'], 'test-gemini-key');
  const { j, r } = await post('/api/image/remove-background', { mime: 'image/png', imageBase64: png.toString('base64') });
  assert.equal(r.status, 200); assert.equal(j.provider, 'clearbackdrop'); assert.equal(j.data.imageBase64, png.toString('base64'));
});
test('authentication and CORS are unchanged', async () => {
  const n = seen.length;
  assert.equal((await post('/api/ai/write', { text: 'x' }, { tok: null })).r.status, 401);
  assert.equal((await post('/api/ai/write', { text: 'x' }, { tok: 'a.b.c' })).r.status, 401);
  assert.equal((await post('/api/ai/write', { text: 'x' }, { origin: 'https://evil.example' })).r.status, 403);
  const p = await fetch(base + '/api/ai/write', { method: 'OPTIONS', headers: { origin: ORIGIN } });
  assert.equal(p.status, 204); assert.equal(p.headers.get('access-control-allow-headers'), 'Content-Type, Authorization');
  assert.equal((await fetch(base + '/api/ai/write')).status, 405);
  assert.equal((await fetch(base + '/nope')).status, 404);
  assert.equal(seen.length, n, 'no provider call for rejected requests');
});
test('body limits: oversized text and images are refused, also when sent in chunks', async () => {
  assert.equal((await post('/api/ai/write', null, { raw: 'x'.repeat(200_000) })).r.status, 413);
  const chunked = new ReadableStream({ start(c) { for (let i = 0; i < 40; i++) c.enqueue(new Uint8Array(10_000).fill(97)); c.close(); } });
  const r = await fetch(base + '/api/ai/write', { method: 'POST', duplex: 'half', headers: { 'content-type': 'application/json', origin: ORIGIN, authorization: 'Bearer ' + await token() }, body: chunked });
  assert.equal(r.status, 413);
  assert.equal((await post('/api/image/remove-background', null, { raw: 'x'.repeat(12_100_000) })).r.status, 413);
});
test('a large allowed image (7.9 MB) goes through', async () => {
  const big = Buffer.alloc(7_900_000); big.set(png.subarray(0, 8));
  const { r } = await post('/api/image/remove-background', { mime: 'image/png', imageBase64: big.toString('base64') }, { tok: await token('big') });
  assert.equal(r.status, 200);
});
test('rate limit is per user and per feature', async () => {
  const a = await token('limit-a'), b = await token('limit-b');
  for (let i = 0; i < 20; i++) assert.equal((await post('/api/ai/write', { text: 'x' }, { tok: a })).r.status, 200);
  const over = await post('/api/ai/write', { text: 'x' }, { tok: a });
  assert.equal(over.r.status, 429); assert.equal(over.r.headers.get('retry-after'), '60');
  assert.equal((await post('/api/ai/write', { text: 'x' }, { tok: b })).r.status, 200);
  assert.equal((await post('/api/ai/translate', { text: 'x', to: 'bn' }, { tok: a })).r.status, 200);
});
test('npm start listens on $PORT, serves /health and stops on SIGTERM', async () => {
  const port = 20000 + Math.floor(Math.random() * 20000);
  const child = spawn(process.execPath, [new URL('../index.mjs', import.meta.url).pathname], { env: { PORT: String(port) } });
  await new Promise((res, rej) => { child.stdout.on('data', res); child.on('exit', rej); });
  assert.equal((await fetch(`http://127.0.0.1:${port}/health`)).status, 200);
  const s = await (await fetch(`http://127.0.0.1:${port}/api/status`)).json();
  assert.equal(s.features.translator, false, 'without variables the feature is reported as not configured');
  const code = await new Promise((r) => { child.removeAllListeners('exit'); child.on('exit', r); child.kill('SIGTERM'); });
  assert.equal(code, 0);
});
