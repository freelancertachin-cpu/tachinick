# Four local tools

Routes: `#scamcheck`, `#application`, `#pdf`, `#jobsizer`. Browser-only: no login, API, database or storage.
Code: `<script id="t4js">` and `<style id="t4css">` in `public/index.html`.

Library: pdf-lib 1.17.1 (MIT), same-origin `public/vendor/`, loaded only when a PDF is created.

Tests: `tests/e2e/{scamcheck,application,pdf-tools,jobsizer}.test.js` (helper `t4lib.js`).

## Limitations
- PDF compression is not implemented and is shown as coming soon.
- Scam checker is rule-based; it misses scams outside its rules and can raise false alarms.
- Application templates are generic drafts, not official formats.
- Resizer has no government presets (none verified).
- Image to PDF re-encodes images as JPEG (quality 92%, longest side capped at 3500 px).
- Not tested on a real Android phone, Safari, Firefox or Edge; printing and PDF opening were not checked in a real reader app.
