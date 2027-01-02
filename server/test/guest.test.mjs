// Guest image translation over real HTTP. Gemini and Google's key endpoint are MOCKED, so this is not proof of the live provider.
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { createServer, readEnv, clientIp } from '../index.mjs';

const ORIGIN = 'https://tachinick-880ab.web.app';
const png = Buffer.alloc(300); png.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const input = { mime: 'image/png', imageBase64: png.toString('base64'), from: 'auto', to: 'bn' };
let calls = 0;
const mock = async (u) => { if (String(u).includes('service_accounts')) return new Response('{"keys":[]}'); calls++; return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: '{"blocks":[]}' }] }, finishReason: 'STOP' }] })); };
const env = readEnv({ GEMINI_API_KEY: 'k', GEMINI_MODEL: 'm', FIREBASE_PROJECT_ID: 'tachinick-880ab', CLEARBACKDROP_API_KEY: 'k', GUEST_PER_MINUTE: '3', GUEST_DAILY_PER_IP: '4', GUEST_DAILY_TOTAL: '6' });
let server, base;
before(async () => { server = createServer(env, mock); await new Promise((r) => server.listen(0, '127.0.0.1', r)); base = 'http://127.0.0.1:' + server.address().port; });
after(() => { server.closeAllConnections(); server.close(); });
const post = async (ip, path = '/api/ai/translate-image', extra = {}) => {
  const r = await fetch(base + path, { method: 'POST', headers: { 'content-type': 'application/json', origin: ORIGIN, 'cf-connecting-ip': ip, ...extra }, body: JSON.stringify({ input }) });
  return { r, j: await r.json() };
};

test('a guest can translate an image; other AI routes and bad tokens still need sign-in', async () => {
  const ok = await post('192.0.2.1');
  assert.equal(ok.r.status, 200); assert.deepEqual(ok.j.data, { blocks: [] });
  for (const p of ['translate', 'write', 'hashtags', 'application', 'translate-website']) assert.equal((await post('192.0.2.1', '/api/ai/' + p)).r.status, 401, p);
  assert.equal((await post('192.0.2.1', '/api/image/remove-background')).r.status, 401);
  assert.equal((await post('192.0.2.1', undefined, { authorization: 'Bearer a.b.c' })).r.status, 401);
});

test('per-address minute limit, daily limit and the total guest cap; X-Forwarded-For does not help', async () => {
  for (let i = 0; i < 3; i++) assert.equal((await post('192.0.2.2')).r.status, 200);
  const before = calls, fast = await post('192.0.2.2', undefined, { 'x-forwarded-for': '203.0.113.9' });
  assert.equal(fast.r.status, 429); assert.equal(fast.j.error.code, 'rate_limited'); assert.ok(+fast.r.headers.get('retry-after') > 0);
  assert.equal(calls, before, 'a refused request never reaches the provider');
  assert.equal((await post('192.0.2.3')).r.status, 200);
  assert.equal((await post('192.0.2.4')).r.status, 200); // 1 + 3 + 1 + 1 = 6 guests in total today
  const full = await post('192.0.2.5');
  assert.equal(full.r.status, 429); assert.equal(full.j.error.code, 'daily_limit');
});

test('without the server flag (the Cloudflare Worker) guests are still refused', async () => {
  const { handle } = await import('../../worker/src/index.js');
  const r = await handle(new Request('https://x/api/ai/translate-image', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' }),
    { GEMINI_API_KEY: 'k', GEMINI_MODEL: 'm', FIREBASE_PROJECT_ID: 'tachinick-880ab', ALLOW_MEMORY_RATE_LIMIT: '1' }, mock);
  assert.equal(r.status, 401);
});

test('client address', () => {
  const ip = (h, a) => clientIp({ headers: h, socket: { remoteAddress: a } });
  assert.equal(ip({ 'cf-connecting-ip': '192.0.2.7' }, '10.0.0.1'), '192.0.2.7');
  assert.equal(ip({}, '::ffff:127.0.0.1'), '::ffff:127.0.0.1');
  assert.equal(ip({ 'cf-connecting-ip': '2001:db8:1:2:3:4:5:6' }), '2001:db8:1:2');
  assert.equal(ip({ 'cf-connecting-ip': '2001:db8::9' }), '2001:db8:0:0');
});
