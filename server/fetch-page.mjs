// Downloads one public web page for the Website Translator, with SSRF protection:
// http/https on ports 80/443 only, every resolved address must be public (checked at connect time, so DNS
// rebinding cannot slip past), each redirect is re-checked, and time and size are capped. Nothing is executed.
import http from 'node:http';
import https from 'node:https';
import dns from 'node:dns';
import net from 'node:net';
import zlib from 'node:zlib';
import { ApiError } from '../worker/src/index.js';

const MAX_BYTES = 1_500_000, TIMEOUT_MS = 10_000, MAX_REDIRECTS = 3;
const list = (type, ranges) => { const b = new net.BlockList(); for (const [a, n] of ranges) b.addSubnet(a, n, type); return b; };
const bad4 = list('ipv4', [['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16], ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.0.2.0', 24], ['192.88.99.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15], ['198.51.100.0', 24], ['203.0.113.0', 24], ['224.0.0.0', 4], ['240.0.0.0', 4]]);
const global6 = list('ipv6', [['2000::', 3]]), bad6 = list('ipv6', [['2001::', 23], ['2001:db8::', 32], ['2002::', 16]]);
export const isPublicIp = (ip) => {
  const v = net.isIP(ip);
  if (v === 4) return !bad4.check(ip, 'ipv4');
  return v === 6 && global6.check(ip, 'ipv6') && !bad6.check(ip, 'ipv6');
};
const refuse = () => new ApiError(400, 'invalid_input', 'This address is not a public web page and cannot be fetched.');
const failed = () => new ApiError(422, 'blocked', 'The page could not be fetched. Paste its HTML or text instead.');

export function checkUrl(raw) {
  let u; try { u = new URL(raw); } catch { throw new ApiError(400, 'invalid_input', 'Enter a full address starting with http:// or https://'); }
  if ((u.protocol !== 'http:' && u.protocol !== 'https:') || u.username || u.password || u.port) throw refuse();
  const host = u.hostname.replace(/^\[|\]$/g, '').toLowerCase().replace(/\.$/, '');
  if (net.isIP(host)) { if (!isPublicIp(host)) throw refuse(); }
  else if (!host.includes('.') || /(^|\.)(localhost|local|internal|home\.arpa)$/.test(host)) throw refuse();
  return u;
}
const safeLookup = (resolve) => (host, opts, cb) => resolve(host, { all: true }, (err, addrs) => {
  if (err) return cb(err);
  if (!addrs.length || !addrs.every((a) => isPublicIp(a.address))) return cb(Object.assign(new Error('private'), { code: 'EPRIVATE' }));
  return opts.all ? cb(null, addrs) : cb(null, addrs[0].address, addrs[0].family);
});

function get(u, resolve, signal) {
  return new Promise((ok, no) => {
    const req = (u.protocol === 'https:' ? https : http).request(u, { method: 'GET', lookup: safeLookup(resolve), signal, agent: false, headers: { 'user-agent': 'TachiNick-Translator/1.0', accept: 'text/html,text/plain;q=0.8,application/xml;q=0.5', 'accept-encoding': 'identity' } }, ok);
    req.on('error', (e) => no(e.code === 'EPRIVATE' ? refuse() : failed()));
    req.end();
  });
}
export async function fetchPage(raw, { resolve = dns.lookup } = {}) {
  let u = checkUrl(raw);
  const signal = AbortSignal.timeout(TIMEOUT_MS);
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const res = await get(u, resolve, signal);
    if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
      res.destroy();
      u = checkUrl(new URL(res.headers.location, u).href);
      continue;
    }
    const type = String(res.headers['content-type'] || '');
    if (res.statusCode !== 200 || !/^(text\/html|application\/xhtml\+xml|text\/plain|(application|text)\/xml)/i.test(type)) { res.destroy(); throw failed(); }
    const chunks = []; let size = 0;
    try {
      for await (const c of res) { size += c.length; if (size > MAX_BYTES) { res.destroy(); throw new ApiError(413, 'too_large', 'The page is larger than 1.5 MB.'); } chunks.push(c); }
      let body = Buffer.concat(chunks);
      const enc = String(res.headers['content-encoding'] || '').toLowerCase();
      const opt = { maxOutputLength: MAX_BYTES };
      if (enc === 'gzip') body = zlib.gunzipSync(body, opt); else if (enc === 'br') body = zlib.brotliDecompressSync(body, opt); else if (enc && enc !== 'identity') throw failed();
      const cs = (type.match(/charset=["']?([\w-]+)/i) || body.subarray(0, 2048).toString('latin1').match(/<meta[^>]+charset=["']?([\w-]+)/i) || [])[1] || 'utf-8';
      let dec; try { dec = new TextDecoder(cs); } catch { dec = new TextDecoder(); }
      return { html: dec.decode(body), url: u.href };
    } catch (e) { throw e instanceof ApiError ? e : failed(); }
  }
  throw failed();
}
