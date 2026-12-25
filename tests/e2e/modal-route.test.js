// Regression: a popup opened on one page must not stay over the next page (seen on the live site with the Bio Studio welcome).
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '../../public');
const srv = http.createServer((q, r) => { const f = path.join(root, q.url.split('?')[0] === '/' ? 'index.html' : q.url.split('?')[0]); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : 'text/html; charset=utf-8' }); r.end(fs.readFileSync(f)); });
let failed = 0; const ok = (n, v) => { console.log((v ? 'PASS ' : 'FAIL ') + n); if (!v) failed++; };
(async () => {
  await new Promise((r) => srv.listen(0, r)); const b = await chromium.launch(); const pg = await b.newPage(); const errs = []; pg.on('pageerror', (e) => errs.push(e.message));
  await pg.route(/^https?:\/\/(?!localhost)/, (r) => r.abort());
  await pg.goto(`http://localhost:${srv.address().port}/#bio`); await pg.waitForSelector('.ov', { timeout: 8000 }).catch(() => {});
  ok('Bio Studio welcome popup opens on #bio', !!(await pg.$('.ov')));
  await pg.evaluate(() => { location.hash = 'idcard'; }); await pg.waitForTimeout(500);
  ok('popup is closed after moving to another page', !(await pg.$('.ov')));
  await pg.evaluate(() => { location.hash = 'login'; }); await pg.waitForTimeout(500);
  ok('login logo has a dark backing', await pg.evaluate(() => getComputedStyle(document.querySelector('.tn-account-page-head img')).backgroundColor === 'rgb(43, 75, 219)'));
  ok('no page errors', errs.length === 0);
  await b.close(); srv.close(); console.log(failed ? `\n${failed} FAILED` : '\nALL PASSED'); process.exit(failed ? 1 : 0);
})();
