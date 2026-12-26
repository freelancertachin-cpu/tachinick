// Owner-supplied category artwork: fixed mapping, loads everywhere, no overflow, both themes and languages.
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '../../public');
const TYPES = { '.js': 'text/javascript', '.webp': 'image/webp', '.html': 'text/html; charset=utf-8' };
const srv = http.createServer((q, r) => { let u = q.url.split('?')[0]; if (u === '/') u = '/index.html'; const f = path.join(root, u); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f)); });
const MAP = { create: 'create-identity', text: 'text-tools', image: 'image-tools', social: 'social-media', brand: 'brand-design', utility: 'everyday-utilities', workspace: 'my-workspace', account: 'account-privacy' };
const SHOTS = process.env.SHOTS; let pass = 0, fail = 0; const ok = (n, v) => { if (v) pass++; else { fail++; console.log('FAIL ' + n); } };
(async () => {
  await new Promise((r) => srv.listen(0, r)); const base = `http://localhost:${srv.address().port}/`; const b = await chromium.launch();
  for (const [vn, vp] of [['mobile', { width: 360, height: 780 }], ['tablet', { width: 768, height: 1000 }], ['desktop', { width: 1366, height: 850 }]]) for (const theme of ['light', 'dark']) for (const lg of ['bn', 'en']) {
    const c = await b.newContext({ viewport: vp }); const pg = await c.newPage(); const errs = [], miss = [];
    pg.on('pageerror', (e) => errs.push(e.message)); pg.on('response', (r) => { if (r.url().startsWith(base) && r.status() >= 400) miss.push(r.url()); });
    await pg.route(/^https?:\/\/(?!localhost)/, (r) => r.abort());
    await pg.goto(base); await pg.evaluate(([t, l]) => { document.documentElement.dataset.theme = t; setLang(l); }, [theme, lg]);
    const tag = `${vn}-${theme}-${lg}`;
    for (const route of ['home', 'tools', 'studio', ...Object.keys(MAP).map((k) => 'cat-' + k)]) {
      await pg.evaluate((h) => { location.hash = h; }, route); await pg.waitForTimeout(250);
      await pg.evaluate(async () => { for (const i of document.querySelectorAll('#app img, main img, footer img, .tca img, .tki img')) { i.loading = 'eager'; if (!i.complete) await new Promise((r) => { i.onload = i.onerror = r; }); } });
      const info = await pg.evaluate(() => ({
        cards: [...document.querySelectorAll('.tkt-c')].map((a) => { const i = a.querySelector('img'); return [a.dataset.cat, i && i.getAttribute('src'), i && i.naturalWidth, a.querySelector('.tkb b').textContent.trim(), a.querySelector('.tca').offsetWidth / a.clientWidth]; }),
        head: (() => { const i = document.querySelector('.tch img'); return i && [i.getAttribute('src'), i.naturalWidth]; })(),
        broken: [...document.images].filter((i) => i.getAttribute('src') && i.complete && !i.naturalWidth).length,
        footer: !!(document.querySelector('footer img') || {}).naturalWidth, over: document.documentElement.scrollWidth - innerWidth
      }));
      const want = route === 'home' ? 6 : route === 'tools' ? 8 : 0;
      ok(`${tag} ${route} card count`, info.cards.length === want);
      for (const [id, src, w, name, fill] of info.cards) ok(`${tag} ${route} ${id} art`, fill > 0.98 && src === `assets/categories/${MAP[id]}.webp` && w === 800 && !!name);
      if (route.startsWith('cat-')) ok(`${tag} ${route} header art`, info.head && info.head[0] === `assets/categories/${MAP[route.slice(4)]}.webp` && info.head[1] === 800);
      ok(`${tag} ${route} no broken image`, info.broken === 0); ok(`${tag} ${route} footer logo`, info.footer); ok(`${tag} ${route} no overflow`, info.over <= 0);
      if (SHOTS && ['home', 'tools', 'cat-create', 'cat-text', 'studio', 'cat-social'].includes(route)) { await pg.evaluate(() => document.querySelectorAll('.rv').forEach((e) => e.classList.add('in', 'on', 'v'))); await pg.screenshot({ path: `${SHOTS}/${tag}-${route}.png`, fullPage: true }); }
    }
    ok(tag + ' no page errors', errs.length === 0); ok(tag + ' no missing files', miss.length === 0); await c.close();
  }
  await b.close(); srv.close(); console.log(`${pass} checks passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
