// TachiNick API on Node.js (Render Web Service).
// All routes, Firebase ID-token checks, validation, CORS, prompts and provider calls live in ../worker/src/index.js,
// which uses only web-standard APIs. This file only adapts Node's HTTP server to it, so there is one copy of the logic.
import http from 'node:http';
import { pathToFileURL } from 'node:url';
import { handle } from '../worker/src/index.js';
import { fetchPage } from './fetch-page.mjs';

const MAX_IMAGE_BODY = 12_000_000; // bytes; same cap the handler applies to background removal
const MAX_TEXT_BODY = 160_000;     // 40 000 characters of UTF-8 at most
const SECURITY = { 'x-content-type-options': 'nosniff', 'cache-control': 'no-store' };

/* Only these variables reach the handler. The Cloudflare rate-limit binding does not exist here, so the handler's own
   in-memory limiter is used (20 requests / 60 s per user and feature). It is per instance and resets on restart. */
export const readEnv = (src) => ({
  GEMINI_API_KEY: src.GEMINI_API_KEY, GEMINI_MODEL: src.GEMINI_MODEL, FIREBASE_PROJECT_ID: src.FIREBASE_PROJECT_ID,
  CLEARBACKDROP_API_KEY: src.CLEARBACKDROP_API_KEY, ALLOW_MEMORY_RATE_LIMIT: '1', fetchPage,
  ALLOW_GUEST_IMAGE: '1', GUEST_PER_MINUTE: src.GUEST_PER_MINUTE, GUEST_DAILY_PER_IP: src.GUEST_DAILY_PER_IP, GUEST_DAILY_TOTAL: src.GUEST_DAILY_TOTAL
});

/* On Render the request arrives through Cloudflare, which sets CF-Connecting-IP itself and refuses a client that sends it.
   X-Forwarded-For is not used because a client can prepend anything to it. IPv6 users are grouped by their /64 network. */
export function clientIp(req) {
  const ip = String(req.headers['cf-connecting-ip'] || req.socket.remoteAddress || 'unknown').trim();
  if (!ip.includes(':') || ip.includes('.')) return ip;
  const [head, tail] = ip.split('::'), a = head ? head.split(':') : [], b = tail ? tail.split(':') : [];
  const full = tail === undefined ? a : [...a, ...Array(Math.max(0, 8 - a.length - b.length)).fill('0'), ...b];
  return full.slice(0, 4).join(':');
}

const reply = (res, status, body, headers) => {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', ...SECURITY, ...headers });
  res.end(JSON.stringify(body));
};

/* Request body as a web stream that is read only when the handler asks for it (after the sign-in check), with a hard cap. */
function limitedBody(req, cap, state) {
  let it, size = 0;
  return new ReadableStream({
    async pull(c) {
      it ||= req.iterator({ destroyOnReturn: false });
      const { value, done } = await it.next();
      if (done) return c.close();
      size += value.length;
      if (size > cap) { state.tooLarge = true; return c.error(new Error('too_large')); }
      c.enqueue(new Uint8Array(value));
    }
  }, { highWaterMark: 0 });
}

export function createServer(env, fetchFn = fetch) {
  const server = http.createServer(async (req, res) => {
    try {
      const url = new URL('http://internal' + req.url);
      if (url.pathname === '/health' && (req.method === 'GET' || req.method === 'HEAD')) return reply(res, 200, { ok: true });
      const headers = new Headers();
      for (const [k, v] of Object.entries(req.headers)) headers.set(k, Array.isArray(v) ? v.join(', ') : v);
      const state = { tooLarge: false };
      /* one line per API call, so a working or failing provider can be seen in the logs: route, status, time. Never bodies or headers. */
      const started = Date.now();
      const note = (status, rid, extra = '') => { if (url.pathname.startsWith('/api/') && req.method === 'POST') console.log('api', url.pathname.slice(0, 60), status, rid, (Date.now() - started) + 'ms' + extra); };
      const hasBody = req.method !== 'GET' && req.method !== 'HEAD' && req.method !== 'OPTIONS';
      const cap = url.pathname === '/api/image/remove-background' || url.pathname === '/api/ai/translate-image' ? MAX_IMAGE_BODY : MAX_TEXT_BODY;
      const request = new Request(url, { method: req.method, headers, ...(hasBody ? { body: limitedBody(req, cap, state), duplex: 'half' } : {}) });
      const out = await handle(request, { ...env, clientIp: clientIp(req) }, fetchFn);
      const h = Object.fromEntries(out.headers);
      /* streamed translation: forward each piece as it arrives, and stop the provider call if the browser goes away */
      if (out.body && String(h['content-type']).startsWith('text/event-stream')) {
        res.writeHead(out.status, h);
        const reader = out.body.getReader(), stop = () => { reader.cancel().catch(() => {}); };
        res.once('close', stop);
        let last = '', first = 0;
        for (;;) { const { value, done } = await reader.read(); if (done || res.destroyed) break; if (!first) first = Date.now() - started; last = Buffer.from(value).toString(); res.write(value); }
        const code = (last.match(/"error":\{"code":"([a-z_]+)"/) || [])[1];
        note(out.status, h['x-request-id'], ' first=' + first + 'ms' + (last.includes('"done":true') ? ' stream=done' : code ? ' stream=failed code=' + code : ' stream=cancelled'));
        res.off('close', stop);
        return res.end();
      }
      const body = Buffer.from(await out.arrayBuffer());
      /* A body we did not finish reading (rejected early) must not be reused on this connection. */
      if (hasBody && !req.complete) h.connection = 'close';
      if (state.tooLarge) {
        delete h['content-length'];
        res.writeHead(413, h);
        return res.end(JSON.stringify({ ok: false, error: { code: 'too_large', message: 'Request too large.' } }));
      }
      let code = '';
      if (out.status >= 400) { try { code = ' code=' + String(JSON.parse(Buffer.from(body).toString()).error.code).slice(0, 40); } catch {} }
      note(out.status, h['x-request-id'], code);
      res.writeHead(out.status, h);
      res.end(body);
    } catch (e) {
      console.error('request_failed', e && e.name); // never log bodies, headers or keys
      if (!res.headersSent) reply(res, 500, { ok: false, error: { code: 'internal_error', message: 'Unexpected error.' } });
      else res.end();
    }
  });
  server.requestTimeout = 90_000;
  return server;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const env = readEnv(process.env);
  for (const k of ['GEMINI_API_KEY', 'GEMINI_MODEL', 'FIREBASE_PROJECT_ID', 'CLEARBACKDROP_API_KEY']) if (!env[k]) console.warn('missing environment variable:', k);
  const port = Number(process.env.PORT) || 10000;
  const server = createServer(env).listen(port, '0.0.0.0', () => console.log('TachiNick API listening on port', port));
  for (const sig of ['SIGTERM', 'SIGINT']) process.on(sig, () => { server.close(() => process.exit(0)); server.closeIdleConnections(); setTimeout(() => process.exit(0), 25_000).unref(); });
}
