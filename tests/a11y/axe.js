// axe-core (WCAG 2.0/2.1/2.2 A and AA) over every route, mobile + desktop, light + dark, Bengali + English.
// Needs `playwright` and `axe-core`. Third-party requests are blocked, so signed-in states are not covered.
const { chromium } = require('playwright'), path = require('path');
const URL_ = 'file://' + path.resolve(__dirname, '../../public/index.html');
const AXE = require.resolve('axe-core/axe.min.js');
const ROUTES = ['', 'tools', 'cat-create', 'cat-text', 'cat-image', 'cat-social', 'cat-brand', 'cat-utility', 'cat-workspace', 'cat-account', 'fancy', 'gaming', 'nick', 'symbols', 'bio', 'social', 'bgremove', 'translator', 'writer', 'hashtags', 'login', 'developer', 'projects', 'mission', 'contact', 'help', 'privacy', 'terms', 'studio', 'idcard', 'linkinbio', 'visitcard', 'brandkit', 'qr', 'textkit', 'compressor', 'converter', 'sizeguide', 'fav', 'history', 'connect', 'scamcheck', 'application', 'pdf', 'jobsizer', 'checklist', 'palette', 'fonts', 'backup'];
(async () => {
  const b = await chromium.launch(), found = new Map(); let pages = 0;
  for (const lang of ['bn', 'en']) for (const theme of ['light', 'dark']) for (const width of [360, 1280]) {
    const pg = await b.newPage({ viewport: { width, height: 900 }, reducedMotion: 'reduce' });
    await pg.route(/^https?:/, (r) => r.abort());
    await pg.addInitScript((l) => localStorage.setItem('tn_l', l), lang);
    await pg.goto(URL_); await pg.waitForTimeout(500);
    for (const route of ROUTES) {
      await pg.evaluate(([r, t]) => { document.documentElement.setAttribute('data-theme', t); location.hash = r; }, [route, theme]);
      await pg.waitForTimeout(250); pages++;
      await pg.addScriptTag({ path: AXE });
      const res = await pg.evaluate(() => axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'] } }));
      for (const v of res.violations) for (const n of v.nodes) {
        const key = v.id + ' | ' + n.target.join(' ');
        if (!found.has(key)) found.set(key, `${v.impact} | ${key} | ${lang}/${theme}/${width}/#${route} | ${(n.any[0] || n.all[0] || n.none[0] || {}).message || v.help}`);
      }
    }
    await pg.close();
  }
  await b.close();
  console.log([...found.values()].sort().join('\n'));
  console.log(`AXE: ${pages} page states checked, ${found.size} distinct findings`);
  process.exit(found.size ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
