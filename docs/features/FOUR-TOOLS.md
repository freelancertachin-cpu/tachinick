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

## Follow-up: AI integration and feature audit

**Added**
- Application Maker: free-form AI writing (Bangla or English), "Improve with AI" for template drafts, regenerate, placeholder list, consent step for ID numbers, NID, birth date or passport text. Templates still work signed out. New Worker route `POST /api/ai/application`.
- Text Toolkit: Fix grammar, Paraphrase, Summarize, Shorten, Expand (existing `/api/ai/write` route, 3000 characters, only on click).
- Translator: with "Detect language", Bengali text aimed at Bengali (or English at English) flips to the other language.
- Profile Checklist, Color Palette Studio, Font Pairing, Export & Backup (all run in the browser).
- Fixed: unreadable dark-theme inputs on several pages; an untranslated Bio Studio line.

**Not sent to AI:** counting, case and line tools, find/replace, PDF, image, QR and palette work, which the browser does exactly and for free.

**Deploy note:** the AI application writer needs the Worker to be deployed. Until then it shows "service unavailable" and templates keep working. `tests/live/smoke.sh` expects the new route after that deploy.

**Not verified:** real Gemini output (all AI tests use a mocked backend), real Android/Safari devices, physical printing.
