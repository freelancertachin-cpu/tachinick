// Image and website translation routes. Gemini is MOCKED, so this is not proof that the live model works.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { handle, cleanBlocks } from '../../worker/src/index.js';
import { fetchPage, checkUrl, isPublicIp } from '../fetch-page.mjs';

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
async function call(path, input, reply, { auth = true, extra = {} } = {}) {
  const sent = [];
  const mock = async (u, init) => {
    if (String(u).includes('service_accounts')) return new Response(JSON.stringify({ keys: [jwk] }));
    sent.push(JSON.parse(init.body));
    return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: reply }] }, finishReason: 'STOP' }] }));
  };
  const headers = { 'content-type': 'application/json', origin: 'https://tachinick-880ab.web.app' };
  if (auth) headers.authorization = 'Bearer ' + await token();
  const r = await handle(new Request('https://x' + path, { method: 'POST', headers, body: JSON.stringify({ input }) }), { ...env, ...extra }, mock);
  return { status: r.status, j: await r.json(), sent };
}

test('image route: sign-in required, image sent inline, layout cleaned', async () => {
  const p = '/api/ai/translate-image', input = { mime: 'image/png', imageBase64: png, to: 'bn' };
  assert.equal((await call(p, input, '{}', { auth: false })).status, 401);
  const r = await call(p, input, JSON.stringify({ blocks: [{ box_2d: [10, 20, 100, 900], text: 'Hi', translation: 'হাই', color: 'red', align: 'x' }, { box_2d: [5, 5, 5, 5], text: 'a', translation: 'b' }] }));
  assert.equal(r.status, 200);
  assert.deepEqual(r.j.data.blocks, [{ box: [10, 20, 100, 900], text: 'Hi', translation: 'হাই', color: null, align: 'left', bold: false, angle: 0, lines: 1 }]);
  assert.equal(r.sent[0].contents[0].parts[0].inlineData.mimeType, 'image/png');
  assert.equal((await call(p, input, '{"blocks":[]}')).j.data.blocks.length, 0);
  assert.equal((await call(p, input, 'not json')).status, 502);
  assert.equal((await call(p, { ...input, mime: 'image/gif' }, '{}')).status, 415);
  assert.equal((await call(p, { ...input, mime: 'image/jpeg' }, '{}')).status, 415);
  assert.equal((await call(p, { ...input, imageBase64: 'A'.repeat(5600000) }, '{}')).status, 413);
  assert.deepEqual(cleanBlocks(null), []);
});
test('website route: translation keeps count; bad input and missing fetcher refused', async () => {
  const p = '/api/ai/translate-website', input = { segments: ['Home', 'About'], to: 'bn' };
  assert.equal((await call(p, input, '{}', { auth: false })).status, 401);
  assert.deepEqual((await call(p, input, '{"t":["হোম","পরিচিতি"]}')).j.data.translations, ['হোম', 'পরিচিতি']);
  assert.equal((await call(p, input, '{"t":["হোম"]}')).status, 502);
  assert.equal((await call(p, { segments: [], to: 'bn' }, '{}')).status, 400);
  assert.equal((await call(p, { segments: ['x'.repeat(4001)], to: 'bn' }, '{}')).status, 413);
  assert.equal((await call(p, { mode: 'fetch', url: 'https://example.com' }, '{}')).status, 503);
  const f = await call(p, { mode: 'fetch', url: 'https://example.com' }, '{}', { extra: { fetchPage: async (u) => ({ html: '<p>x</p>', url: u }) } });
  assert.equal(f.j.data.html, '<p>x</p>');
});
test('SSRF: private, local and odd addresses are refused', async () => {
  for (const u of ['ftp://example.com', 'file:///etc/passwd', 'http://localhost', 'http://127.0.0.1', 'http://2130706433', 'http://0x7f.1', 'http://10.0.0.5', 'http://192.168.1.1', 'http://169.254.169.254/latest', 'http://[::1]', 'http://[::ffff:127.0.0.1]', 'http://[fd00::1]', 'http://intranet', 'http://a.internal', 'http://user:pw@example.com', 'http://example.com:8080']) assert.throws(() => checkUrl(u), { status: 400 }, u);
  assert.ok(isPublicIp('93.184.216.34') && isPublicIp('2606:4700::1'));
  /* a public-looking name that resolves to a private address is refused at connect time */
  const rebinding = (h, o, cb) => cb(null, [{ address: '127.0.0.1', family: 4 }]);
  const srv = http.createServer((q, s) => s.end('secret'));
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  await assert.rejects(fetchPage('http://rebind.example.com/', { resolve: rebinding }), { status: 400 });
  srv.close();
});
test('custom domain is an allowed origin; look-alikes are not', async () => {
  for (const [o, s] of [['https://tachinick.devs.surf', 204], ['https://evil.devs.surf', 403], ['http://tachinick.devs.surf', 403]]) assert.equal((await handle(new Request('https://x/api/ai/translate', { method: 'OPTIONS', headers: { origin: o } }), env)).status, s, o);
});
