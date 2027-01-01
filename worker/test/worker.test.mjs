// Worker tests. The token check is REAL cryptography (RS256 keys generated here); Gemini / ClearBackdrop / the Google JWK endpoint are MOCKED
// (no network). These are therefore NOT live-API tests; see docs/api/FEATURE-INTEGRATION-STATUS.md for the live-test status.
import test from 'node:test';
import assert from 'node:assert/strict';
import { handle, verifyFirebaseToken, cleanHashtags, buildWrite, buildTranslate, buildHashtags, _resetJwkCache } from '../src/index.js';

const PID = 'tachinick-880ab', ORIGIN = 'https://tachinick-880ab.web.app';
const b64u = (b) => Buffer.from(b).toString('base64url');
const kp = await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
const other = await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
const jwk = { ...(await crypto.subtle.exportKey('jwk', kp.publicKey)), kid: 'k1', alg: 'RS256', use: 'sig' };
const now = () => Math.floor(Date.now() / 1000);
async function token(over = {}, key = kp.privateKey, hdr = {}) {
  const h = { alg: 'RS256', kid: 'k1', typ: 'JWT', ...hdr }, c = { aud: PID, iss: 'https://securetoken.google.com/' + PID, sub: 'user-1', iat: now() - 10, exp: now() + 3000, auth_time: now() - 20, ...over };
  const s = b64u(JSON.stringify(h)) + '.' + b64u(JSON.stringify(c));
  return s + '.' + b64u(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(s)));
}
const png = (() => { const b = new Uint8Array(300); b.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]); return b; })();
const jpg = (() => { const b = new Uint8Array(300); b.set([0xff, 0xd8, 0xff, 0xe0]); return b; })();
const webp = (() => { const b = new Uint8Array(300); b.set([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]); return b; })();
const B64 = (b) => Buffer.from(b).toString('base64');

let upstream, calls;
const fetchMock = async (url, init) => {
  const u = String(url); calls.push({ u, init });
  if (u.includes('googleapis.com/service_accounts')) return new Response(JSON.stringify({ keys: [jwk] }), { status: 200, headers: { 'cache-control': 'public, max-age=3600' } });
  return upstream(u, init);
};
const gem = (text, extra) => async () => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text }] }, finishReason: 'STOP' }], ...(extra || {}) }), { status: 200 });
const ENV = { GEMINI_API_KEY: 'test-key-not-real', GEMINI_MODEL: 'test-model', FIREBASE_PROJECT_ID: PID, RATE_LIMITER: { limit: async () => ({ success: true }) } };
const BGENV = { ...ENV, CLEARBACKDROP_API_KEY: 'bg-test-key-not-real' };
async function call(path, { method = 'POST', body, tok, env = ENV, ct = 'application/json', origin = ORIGIN, headers = {}, raw } = {}) {
  const h = { ...headers }; if (origin) h.origin = origin; if (ct) h['content-type'] = ct; if (tok !== null) h.authorization = 'Bearer ' + (tok || await token());
  const r = await handle(new Request('https://api.test' + path, { method, headers: h, body: method === 'GET' ? undefined : raw !== undefined ? raw : JSON.stringify(body) }), env, fetchMock);
  let j = null; try { j = await r.json(); } catch {}
  return { r, j };
}
const reset = () => { calls = []; upstream = gem('ok'); _resetJwkCache(); };
const v1 = (feature, input) => ({ feature, input });

test('status: boolean flags only, no secret values, features map', async () => {
  reset();
  const { r, j } = await call('/api/status', { method: 'GET', tok: null, env: BGENV });
  assert.equal(r.status, 200); assert.deepEqual(j.features, { translator: true, writer: true, hashtags: true, application: true, imagetext: true, website: true, bgremove: true });
  const s = JSON.stringify(j); assert.ok(!s.includes('test-key-not-real') && !s.includes('bg-test-key-not-real'));
});
test('status: bgremove false without CLEARBACKDROP_API_KEY; all false without Gemini config', async () => {
  reset();
  assert.equal((await call('/api/status', { method: 'GET', tok: null })).j.features.bgremove, false);
  assert.deepEqual((await call('/api/status', { method: 'GET', tok: null, env: {} })).j.features, { translator: false, writer: false, hashtags: false, application: false, imagetext: false, website: false, bgremove: false });
});
test('CORS: allowed origin echoed; other origin rejected; preflight', async () => {
  reset();
  assert.equal((await call('/api/status', { method: 'GET', tok: null })).r.headers.get('access-control-allow-origin'), ORIGIN);
  assert.equal((await call('/api/status', { method: 'GET', tok: null, origin: 'https://evil.example' })).r.status, 403);
  assert.equal((await call('/api/ai/translate', { method: 'OPTIONS', tok: null, origin: 'https://evil.example' })).r.status, 403);
  const p = await call('/api/ai/translate', { method: 'OPTIONS', tok: null, origin: 'https://tachinick-880ab.firebaseapp.com' });
  assert.equal(p.r.status, 204); assert.equal(p.r.headers.get('access-control-allow-origin'), 'https://tachinick-880ab.firebaseapp.com');
});
test('unauthenticated request rejected (401) and Gemini never called', async () => {
  reset();
  const a = await call('/api/ai/translate', { tok: null, body: v1('translator', { text: 'hi', from: 'en', to: 'bn' }) });
  assert.equal(a.r.status, 401); assert.equal(a.j.error.code, 'unauthorized'); assert.ok(!calls.some((c) => c.u.includes('generativelanguage')));
});
test('invalid tokens rejected: garbage, wrong signature, wrong aud, wrong iss, expired, future iat, alg none/HS256, unknown kid, empty sub', async () => {
  reset();
  const bad = [
    'garbage', 'a.b.c',
    await token({}, other.privateKey), await token({ aud: 'other-project' }), await token({ iss: 'https://securetoken.google.com/other' }),
    await token({ exp: now() - 5 }), await token({ iat: now() + 3600 }), await token({ sub: '' }), await token({ auth_time: now() + 3600 }),
    await token({}, kp.privateKey, { alg: 'HS256' }), await token({}, kp.privateKey, { alg: 'none' }), await token({}, kp.privateKey, { kid: 'unknown' })
  ];
  for (const t of bad) { const x = await call('/api/ai/translate', { tok: t, body: v1('translator', { text: 'hi', from: 'en', to: 'bn' }) }); assert.equal(x.r.status, 401, t.slice(0, 30)); }
  assert.ok(!calls.some((c) => c.u.includes('generativelanguage')));
});
test('valid token accepted by verifyFirebaseToken (real RS256 verification) and returns uid', async () => {
  reset(); assert.deepEqual(await verifyFirebaseToken(await token(), PID, fetchMock), { uid: 'user-1' });
  assert.equal(await verifyFirebaseToken(await token(), '', fetchMock), null);
});
test('translator v1: valid token -> {ok,data:{text},provider}; Gemini gets key header (not URL) and the data is fenced', async () => {
  reset(); upstream = gem('ওহে বিশ্ব');
  const { r, j } = await call('/api/ai/translate', { body: v1('translator', { text: 'Hello world', from: 'en', to: 'bn' }) });
  assert.equal(r.status, 200); assert.equal(j.ok, true); assert.equal(j.data.text, 'ওহে বিশ্ব'); assert.equal(j.provider, 'gemini'); assert.ok(j.requestId);
  const g = calls.find((c) => c.u.includes('generativelanguage')); assert.ok(!g.u.includes('test-key-not-real')); assert.equal(g.init.headers['x-goog-api-key'], 'test-key-not-real');
  const sent = JSON.parse(g.init.body); assert.match(sent.contents[0].parts[0].text, /Bengali/); assert.match(sent.contents[0].parts[0].text, /<data>\nHello world\n<\/data>/); assert.ok(sent.systemInstruction);
});
test('translator preserves direction bn->en', async () => {
  reset(); upstream = gem('Hello'); await call('/api/ai/translate', { body: v1('translator', { text: 'হ্যালো', from: 'bn', to: 'en' }) });
  const t = JSON.parse(calls.find((c) => c.u.includes('generativelanguage')).init.body).contents[0].parts[0].text; assert.match(t, /from Bengali \(Bangla\) into English/);
});
test('writer: every UI option reaches the prompt (mode, type, tone, lang, name, keywords, emoji off, variant)', async () => {
  reset(); upstream = gem('text');
  await call('/api/ai/write', { body: v1('writer', { text: 'my topic', mode: 'caption', type: 'bio', tone: 'bold', lang: 'bn', name: 'Rafi', keywords: 'travel, photo', emoji: false, variant: 3 }) });
  const t = JSON.parse(calls.find((c) => c.u.includes('generativelanguage')).init.body).contents[0].parts[0].text;
  for (const re of [/social media caption/, /Tone: bold/, /Bengali/, /Name\/brand: Rafi/, /travel, photo/, /Do not use emoji/, /variation #3/, /my topic/]) assert.match(t, re);
});
test('writer: all six modes supported; unknown mode rejected 400', async () => {
  for (const mode of ['generate', 'rewrite', 'shorten', 'expand', 'grammar', 'caption']) { reset(); upstream = gem('x'); assert.equal((await call('/api/ai/write', { body: v1('writer', { text: 'abc', mode }) })).r.status, 200, mode); }
  reset(); assert.equal((await call('/api/ai/write', { body: v1('writer', { text: 'abc', mode: 'hack' }) })).r.status, 400);
});
test('hashtags: de-duplicated, # stripped, formatted, Bengali kept, count respected, never claims trend data', async () => {
  reset(); upstream = gem(JSON.stringify({ hashtags: ['#Travel', 'travel', 'ভ্রমণ', 'best trip!', '123', 'a_b', '', 5, 'Photo', 'Nature', 'x'] }));
  const { r, j } = await call('/api/ai/hashtags', { body: v1('hashtags', { text: 'trip to hills', count: 5, lang: 'bn', platform: 'instagram' }) });
  assert.equal(r.status, 200); assert.deepEqual(j.data.hashtags, ['Travel', 'ভ্রমণ', 'besttrip', 'a_b', 'Photo']); assert.match(j.data.note, /Not live trend/); assert.equal(j.data.source, 'ai-suggestion');
  assert.deepEqual(cleanHashtags(['A', 'a', '#A'], 10), ['A']);
});
test('hashtags: malformed model JSON is recovered or rejected as bad_upstream', async () => {
  reset(); upstream = gem('Here: {"hashtags":["one","two"]} thanks'); assert.deepEqual((await call('/api/ai/hashtags', { body: v1('hashtags', { text: 'abc' }) })).j.data.hashtags, ['one', 'two']);
  reset(); upstream = gem('not json at all'); const x = await call('/api/ai/hashtags', { body: v1('hashtags', { text: 'abc' }) }); assert.equal(x.r.status, 502); assert.equal(x.j.error.code, 'bad_upstream');
  reset(); upstream = gem('{"hashtags":[1,2,{}]}'); assert.equal((await call('/api/ai/hashtags', { body: v1('hashtags', { text: 'abc' }) })).r.status, 502);
});
test('invalid requests rejected: bad JSON, non-object, missing text, wrong content type, feature mismatch', async () => {
  reset();
  assert.equal((await call('/api/ai/translate', { raw: '{bad' })).j.error.code, 'invalid_json');
  assert.equal((await call('/api/ai/translate', { raw: '[1]' })).r.status, 400);
  assert.equal((await call('/api/ai/translate', { body: v1('translator', { text: '   ', to: 'en' }) })).r.status, 400);
  assert.equal((await call('/api/ai/translate', { body: v1('translator', { text: 'x', to: 'en' }), ct: 'text/plain' })).r.status, 415);
  assert.equal((await call('/api/ai/translate', { body: v1('writer', { text: 'x', to: 'en' }) })).r.status, 400);
  assert.equal((await call('/api/nope', { body: {} })).r.status, 404);
  assert.equal((await call('/api/ai/translate', { method: 'GET', tok: null })).r.status, 405);
});
test('oversized request rejected 413 (content-length and actual body)', async () => {
  reset();
  assert.equal((await call('/api/ai/translate', { headers: { 'content-length': '999999' }, body: v1('translator', { text: 'x', to: 'en' }) })).r.status, 413);
  assert.equal((await call('/api/ai/translate', { raw: JSON.stringify(v1('translator', { text: 'x'.repeat(50000), to: 'en' })) })).r.status, 413);
});
test('input text is truncated to the documented limit (translator 5000)', async () => {
  reset(); upstream = gem('ok'); await call('/api/ai/translate', { body: v1('translator', { text: 'a'.repeat(9000), to: 'en' }) });
  const t = JSON.parse(calls.find((c) => c.u.includes('generativelanguage')).init.body).contents[0].parts[0].text; assert.ok(t.includes('a'.repeat(5000)) && !t.includes('a'.repeat(5001)));
});
test('missing secrets handled safely: 503 not_configured, nothing leaked, no upstream call', async () => {
  reset();
  const x = await call('/api/ai/translate', { env: { FIREBASE_PROJECT_ID: PID, GEMINI_MODEL: 'm', RATE_LIMITER: ENV.RATE_LIMITER }, body: v1('translator', { text: 'x', to: 'en' }) });
  assert.equal(x.r.status, 503); assert.equal(x.j.error.code, 'not_configured'); assert.equal(calls.length, 0);
  const y = await call('/api/image/remove-background', { body: v1('bgremove', { imageBase64: B64(png), mime: 'image/png' }) }); assert.equal(y.r.status, 503); assert.equal(y.j.error.code, 'not_configured');
});
test('Gemini rate limit (429) -> 429 rate_limited + Retry-After', async () => {
  reset(); upstream = async () => new Response('{}', { status: 429, headers: { 'retry-after': '12' } });
  const x = await call('/api/ai/write', { body: v1('writer', { text: 'abc' }) }); assert.equal(x.r.status, 429); assert.equal(x.j.error.code, 'rate_limited'); assert.equal(x.r.headers.get('retry-after'), '12');
});
test('provider timeout -> 504; upstream 500 -> 502; upstream auth failure -> 503 without leaking details', async () => {
  reset(); upstream = async () => { throw new DOMException('timeout', 'TimeoutError'); };
  assert.equal((await call('/api/ai/write', { body: v1('writer', { text: 'abc' }) })).r.status, 504);
  upstream = async () => new Response('secret upstream text', { status: 500 }); const a = await call('/api/ai/write', { body: v1('writer', { text: 'abc' }) });
  assert.equal(a.r.status, 502); assert.ok(!JSON.stringify(a.j).includes('secret upstream'));
  upstream = async () => new Response('{}', { status: 403 }); assert.equal((await call('/api/ai/write', { body: v1('writer', { text: 'abc' }) })).r.status, 503);
});
test('malformed / empty / blocked upstream responses handled', async () => {
  reset(); upstream = async () => new Response('<html>', { status: 200 }); assert.equal((await call('/api/ai/write', { body: v1('writer', { text: 'abc' }) })).r.status, 502);
  upstream = async () => new Response(JSON.stringify({ candidates: [] }), { status: 200 }); assert.equal((await call('/api/ai/write', { body: v1('writer', { text: 'abc' }) })).r.status, 502);
  upstream = async () => new Response(JSON.stringify({ promptFeedback: { blockReason: 'SAFETY' } }), { status: 200 }); assert.equal((await call('/api/ai/write', { body: v1('writer', { text: 'abc' }) })).r.status, 422);
  upstream = async () => new Response(JSON.stringify({ candidates: [{ finishReason: 'SAFETY' }] }), { status: 200 }); assert.equal((await call('/api/ai/write', { body: v1('writer', { text: 'abc' }) })).r.status, 422);
});
test('legacy flat contract still works ({text,language,tone} -> {ok,text,model})', async () => {
  reset(); upstream = gem('legacy out');
  const x = await call('/api/ai/write', { body: { text: 'topic', language: 'English', tone: 'calm' } }); assert.equal(x.r.status, 200); assert.equal(x.j.text, 'legacy out'); assert.equal(x.j.model, 'test-model');
  const h = await call('/api/ai/hashtags', { body: { text: 'topic', count: 5 } }); assert.equal(h.r.status, 502); /* plain text is not the JSON hashtag format */
});
test('per-user rate limiter (binding) is honoured and keyed by uid+feature', async () => {
  reset(); const keys = []; const env = { ...ENV, RATE_LIMITER: { limit: async ({ key }) => { keys.push(key); return { success: keys.length < 2 }; } } };
  upstream = gem('ok'); assert.equal((await call('/api/ai/write', { env, body: v1('writer', { text: 'abc' }) })).r.status, 200);
  const x = await call('/api/ai/write', { env, body: v1('writer', { text: 'abc' }) }); assert.equal(x.r.status, 429); assert.deepEqual(keys, ['user-1:writer', 'user-1:writer']);
  assert.equal((await call('/api/ai/write', { env, tok: await token({ sub: 'user-2' }), body: v1('writer', { text: 'abc' }) })).r.status, 429 /* mock counts globally */);
});
test('background removal: PNG/JPEG/WebP accepted, returns transparent-PNG contract, key only in header', async () => {
  for (const [b, m] of [[png, 'image/png'], [jpg, 'image/jpeg'], [webp, 'image/webp']]) {
    reset(); upstream = async (u, init) => { assert.equal(u, 'https://clearbackdrop.com/api/v1/remove-background'); assert.equal(init.headers['X-API-Key'], 'bg-test-key-not-real'); assert.ok(init.body.get('image')); assert.equal(init.body.get('image_file'), null); assert.ok(!u.includes('bg-test-key')); assert.ok(init.body instanceof FormData); return new Response(png, { status: 200, headers: { 'content-type': 'image/png' } }); };
    const x = await call('/api/image/remove-background', { env: BGENV, body: v1('bgremove', { imageBase64: B64(b), mime: m }) });
    assert.equal(x.r.status, 200, m); assert.equal(x.j.data.mime, 'image/png'); assert.equal(Buffer.from(x.j.data.imageBase64, 'base64')[1], 0x50); assert.equal(x.j.provider, 'clearbackdrop');
  }
});
test('background removal rejects: unsupported type, content/type mismatch, bad base64, oversize, missing data, auth', async () => {
  reset();
  const go = (input, tok) => call('/api/image/remove-background', { env: BGENV, tok, body: v1('bgremove', input) });
  assert.equal((await go({ imageBase64: B64(png), mime: 'image/gif' })).r.status, 415);
  assert.equal((await go({ imageBase64: B64(png), mime: 'image/jpeg' })).r.status, 415);
  assert.equal((await go({ imageBase64: 'not base64!!', mime: 'image/png' })).r.status, 400);
  assert.equal((await go({ mime: 'image/png' })).r.status, 400);
  const big = Buffer.alloc(8000001); big.set(png); assert.equal((await go({ imageBase64: big.toString('base64'), mime: 'image/png' })).r.status, 413);
  assert.equal((await go({ imageBase64: B64(png), mime: 'image/png' }, null)).r.status, 401);
  assert.equal(calls.filter((c) => !c.u.includes('service_accounts')).length, 0);
});
test('background removal upstream failures: 401/403 -> 503, 429 -> 429, 413/415/422 passed through, 400 -> 502, 500 -> 502, timeout -> 504, invalid image back -> 502', async () => {
  const run = async (up) => { reset(); upstream = up; return (await call('/api/image/remove-background', { env: BGENV, body: v1('bgremove', { imageBase64: B64(png), mime: 'image/png' }) })).r.status; };
  assert.equal(await run(async () => new Response('{}', { status: 401 })), 503); assert.equal(await run(async () => new Response('{}', { status: 403 })), 503);
  assert.equal(await run(async () => new Response('{}', { status: 429 })), 429); assert.equal(await run(async () => new Response('{}', { status: 400 })), 502);
  for (const c of [413, 415, 422]) assert.equal(await run(async () => new Response('{}', { status: c })), c);
  assert.equal(await run(async () => new Response('{}', { status: 500 })), 502); assert.equal(await run(async () => { throw new DOMException('t', 'TimeoutError'); }), 504);
  assert.equal(await run(async () => new Response('<html>', { status: 200, headers: { 'content-type': 'image/png' } })), 502);
  assert.equal(await run(async () => new Response(png, { status: 200, headers: { 'content-type': 'text/html' } })), 502);
});
test('responses never contain stack traces or secrets, even on unexpected errors', async () => {
  reset(); upstream = async () => { throw new Error('boom with test-key-not-real inside'); };
  const x = await call('/api/ai/write', { body: v1('writer', { text: 'abc' }) }); const s = JSON.stringify(x.j); assert.ok(!s.includes('test-key') && !s.includes('boom') && !s.includes('at '));
});

test('rate limiter: missing or failing binding fails closed (503), no provider call, status reports it', async () => {
  const noRl = { GEMINI_API_KEY: ENV.GEMINI_API_KEY, GEMINI_MODEL: 'm', FIREBASE_PROJECT_ID: PID, CLEARBACKDROP_API_KEY: 'x' };
  const broken = { ...noRl, RATE_LIMITER: { limit: async () => { throw new Error('nope'); } } };
  for (const env of [noRl, broken]) {
    reset();
    const x = await call('/api/ai/write', { env, body: v1('writer', { text: 'abc' }) });
    assert.equal(x.r.status, 503); assert.equal(calls.filter((c) => !c.u.includes('service_accounts')).length, 0);
  }
  const st = await call('/api/status', { method: 'GET', tok: null, env: noRl });
  assert.equal(st.j.rateLimiting, 'unavailable'); assert.deepEqual(st.j.features, { translator: false, writer: false, hashtags: false, application: false, imagetext: false, website: false, bgremove: false });
});
test('rate limiter: 429 carries Retry-After 60, keys are separate per user and per feature, limited call never reaches a provider', async () => {
  const n = new Map();
  const env = { ...BGENV, RATE_LIMITER: { limit: async ({ key }) => { n.set(key, (n.get(key) || 0) + 1); return { success: n.get(key) <= 20 }; } } };
  reset();
  const w = (o) => call('/api/ai/write', { env, body: v1('writer', { text: 'abc' }), ...o });
  for (let i = 0; i < 20; i++) assert.equal((await w()).r.status, 200);
  const before = calls.filter((c) => c.u.includes('generativelanguage')).length;
  const x = await w(); assert.equal(x.r.status, 429); assert.equal(x.r.headers.get('retry-after'), '60');
  assert.equal(calls.filter((c) => c.u.includes('generativelanguage')).length, before);
  assert.equal((await w({ tok: await token({ sub: 'user-2' }) })).r.status, 200);
  assert.equal((await call('/api/ai/translate', { env, body: v1('translator', { text: 'x', to: 'en' }) })).r.status, 200);
});
test('provider quota: Retry-After is taken from X-RateLimit-Reset when Retry-After is absent', async () => {
  reset(); upstream = async () => new Response('{}', { status: 429, headers: { 'x-ratelimit-reset': '900' } });
  const x = await call('/api/image/remove-background', { env: BGENV, body: v1('bgremove', { imageBase64: B64(png), mime: 'image/png' }) });
  assert.equal(x.r.status, 429); assert.equal(x.r.headers.get('retry-after'), '900');
});
test('every writer mode builds a distinct prompt; truncated Gemini output is an error, not a partial answer', async () => {
  const seen = new Set();
  for (const mode of ['generate', 'rewrite', 'shorten', 'expand', 'grammar', 'caption']) {
    reset(); const x = await call('/api/ai/write', { body: v1('writer', { text: 'abc', mode }) }); assert.equal(x.r.status, 200, mode);
    seen.add(JSON.parse(calls.find((c) => c.u.includes('generativelanguage')).init.body).contents[0].parts[0].text.split('.')[0]);
  }
  assert.equal(seen.size, 6);
  reset(); upstream = async () => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: 'half' }] }, finishReason: 'MAX_TOKENS' }] }), { status: 200 });
  assert.equal((await call('/api/ai/write', { body: v1('writer', { text: 'abc' }) })).r.status, 502);
});

test('writer prompts: new types, summarize, Banglish and same-as-input language', () => {
  assert.match(buildWrite({ text: 'x', type: 'product' }).user, /product description/);
  assert.match(buildWrite({ text: 'x', type: 'facebook', lang: 'banglish' }).user, /Facebook post[\s\S]*Banglish/);
  const s = buildWrite({ text: 'x', mode: 'summarize', lang: 'auto', tone: 'casual' }).user;
  assert.match(s, /Summarize[\s\S]*same language and script/);
  assert.doesNotMatch(s, /Tone:/);
  assert.match(buildWrite({ text: 'x', type: 'constructor' }).user, /short profile bio/);
});
test('translator and hashtag prompts: auto-detect, other languages, mixed tags', () => {
  const t = buildTranslate({ text: 'x', from: 'auto', to: 'ar' }).user;
  assert.match(t, /detect the source language/);
  assert.match(t, /into Arabic/);
  assert.match(t, /URLs/);
  assert.match(buildHashtags({ text: 'x', lang: 'both', platform: 'tiktok' }).user, /tiktok[\s\S]*mix of roughly half/);
});

test('application: signed-in only, facts stay data, placeholder rule in prompt, size limits', async () => {
  reset(); upstream = gem('বরাবর\nব্যবস্থাপক');
  const body = v1('application', { text: '৩ দিনের ছুটি চাই', reference: 'draft', lang: 'bn', date: '29/12/2026' });
  assert.equal((await call('/api/ai/application', { body, tok: null })).r.status, 401);
  const { r, j } = await call('/api/ai/application', { body });
  assert.equal(r.status, 200); assert.match(j.data.text, /বরাবর/);
  const prompt = JSON.parse(calls.at(-1).init.body).contents[0].parts[0].text;
  assert.match(prompt, /Never invent/); assert.match(prompt, /square brackets/); assert.match(prompt, /<data>\n৩ দিনের ছুটি চাই\n--- reference draft ---\ndraft\n<\/data>/);
  assert.equal((await call('/api/ai/application', { body: v1('application', { text: '  ' }) })).r.status, 400);
});

test('a passing provider 503 is retried once and then answered; a daily quota is named as such', async () => {
  reset(); let n = 0;
  upstream = async () => (++n === 1 ? new Response('{}', { status: 503 }) : new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: 'ok' }] }, finishReason: 'STOP' }] }), { status: 200 }));
  const a = await call('/api/ai/write', { body: v1('writer', { text: 'abc' }) }); assert.equal(a.r.status, 200); assert.equal(n, 2);
  reset(); n = 0; upstream = async () => { n++; return new Response('{}', { status: 500 }); };
  assert.equal((await call('/api/ai/write', { body: v1('writer', { text: 'abc' }) })).r.status, 502); assert.equal(n, 2);
  reset(); n = 0; upstream = async () => { n++; return new Response('{"error":{"details":[{"violations":[{"quotaId":"GenerateRequestsPerDayPerProjectPerModel"}]}]}}', { status: 429 }); };
  const q = await call('/api/ai/write', { body: v1('writer', { text: 'abc' }) }); assert.equal(q.j.error.code, 'quota_exceeded'); assert.equal(n, 1);
});
