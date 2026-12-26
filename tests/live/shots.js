// Screenshots of a site (live by default) at phone and desktop widths, light and dark. Visits pages only: no sign-in, no uploads.
const { chromium } = require('playwright'); const fs = require('fs');
const BASE = process.env.SITE || 'https://tachinick-880ab.web.app/', OUT = process.env.OUT || 'shots';
const ROUTES = ['', 'tools', 'fav', 'history', 'translator', 'writer', 'hashtags', 'bgremove', 'bio', 'linkinbio', 'idcard', 'studio', 'login', 'connect', 'privacy', 'cat-image'];
(async () => {
  fs.mkdirSync(OUT, { recursive: true }); const b = await chromium.launch(); const report = [];
  for (const [vn, vp] of [['mobile', { width: 390, height: 844 }], ['desktop', { width: 1366, height: 850 }]]) for (const scheme of ['light', 'dark']) {
    const c = await b.newContext({ viewport: vp, colorScheme: scheme }); const pg = await c.newPage(); let errs = [];
    pg.on('pageerror', (e) => errs.push(e.message));
    await pg.goto(BASE, { waitUntil: 'load' }); await pg.waitForTimeout(2500);
    const links = await pg.$$eval('a[href^="#"]', (a) => [...new Set(a.map((x) => x.getAttribute('href').slice(1)))]);
    for (const r of ROUTES) {
      errs = []; await pg.evaluate(([h, t]) => { document.documentElement.dataset.theme = t; location.hash = h; }, [r, scheme]); await pg.waitForTimeout(1200); await pg.keyboard.press('Escape'); await pg.waitForTimeout(200);
      const i = await pg.evaluate(() => ({ h1: (document.querySelector('h1') || {}).innerText || '', overflowX: document.documentElement.scrollWidth - innerWidth }));
      const n = `${vn}-${scheme}-${r || 'home'}`; await pg.screenshot({ path: `${OUT}/${n}.jpg`, type: 'jpeg', quality: 60 }); report.push({ n, ...i, errs });
    }
    report.push({ n: `${vn}-${scheme}-links`, links }); await c.close();
  }
  fs.writeFileSync(`${OUT}/report.json`, JSON.stringify(report, null, 1)); await b.close();
})();
