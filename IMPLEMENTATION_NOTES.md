> Release update: Translator, Writer, Hashtags and Background Remover are live-only. Every Demo Mode described below is historical and has been removed from the app.
> Design restoration: the original homepage design from commit 45213bd (animated hero, marquee, banner slider, scroll reveal) is back. It was removed in 2ce32d5. Live-only API behaviour is unchanged. `tests/e2e/home-design.test.js` guards it.

# TachiNick expansion — implementation notes

## Phase 0 — Baseline audit
- Deployment entry: `firebase.json` -> hosting `public` -> `public/index.html` (project `tachinick-880ab`). The two root `tachinick-pro*.html` files were byte-identical copies; they are kept in sync.
- Architecture: one self-contained SPA file (~470 KB, mostly inline base64 images). Hash router in `render()`; routes: home, tools, studio, fancy, gaming, nick, symbols, clan, ideas, social, check, symlib, bio, biopack, idcard, brand, pubpage, qr, fav, history, developer, projects, connect, mission, help, privacy, terms, login, account.
- i18n: Bengali is the source language in markup; English comes from the `D` dictionary (`bn|en` lines) applied by `tx()` to text nodes when `lang==='en'` (key `tn_l`). New code does NOT use `D`; it renders from registry fields by current language and re-mounts on `setLang`.
- Storage keys: `tn_f` favorites, `tn_h` history, `tn_l` language, `tn_t` theme, `tn_card`, `tn_brand`, `tn_bs`, `tn_p_*`. Unchanged.
- Firebase: single lazy loader `fbLoad/fbInit`, auth + Firestore sync (`tnChanged`). Unchanged; no second Firebase app created.
- AI: no Gemini/network AI call exists in the source. Bio Studio is local rule/template based, so it is labeled Ready (not "AI required").
- CSS tokens: `--bg #F5F7FD`, `--brand #2B4BDB`, `--deep #1A33A8`, light/dark variables. Reused only.
- Tests: the project has no test command; verification was done with Playwright (see below).
- Pre-existing issue found: `draw()` in the QR page threw `Cannot set properties of null` when the QR library callback fired after leaving the QR page. Fixed with a one-line guard.

## Phase 1 — Registry, categories, search (done)
Changed file: `public/index.html` (+ synced root copies). Backup of the untouched file: `docs/backup/index.phase0-original.html`.
- Central registry `TN_TOOLS` / `TN_CATS` (exposed on `window`), 8 categories, 33 entries, each with one primary category, BN+EN title/description, aliases, tags, availability.
- Routes: `#tools` is now "Explore Tools" (search + category tiles); new `#cat-create|text|image|social|brand|utility|workspace|account`. All old routes untouched. `#studio` still works.
- Global search (home + Explore): matches titles, descriptions, aliases, tags, category in Bengali and English; grouped by category; highlight; Enter opens first result, ArrowDown/Up move through results, Escape clears. Local only, nothing sent anywhere.
- Category pages: filter box, ready tools first, "Coming soon" section with non-clickable cards, honest empty states. Status labels: Ready / Coming soon / AI required / Sign in required.
- Home: search, quick actions, compact 6-category tiles added under the hero; existing hero, banners and sections kept.
- `tnRegistryCheck()` (run in the console) returns a list of missing translations/invalid categories; currently `[]`.
- (Phase 1 status; Text Toolkit, Compressor, Converter, Size Guide, Translator, Writing Assistant, Hashtags and Background Remover are now built, see Phase 2.) Not-yet-built tools (Link in Bio, Visiting Card, Checklist, Palette, Font Pairing, PDF, Backup) are listed as "Coming soon" with no link.

### Tests run (Playwright, Chromium, file:// load)
- Registry check: 0 problems. All 19 ready routes open with content. No page errors (3 consecutive runs).
- Search: "qr" finds QR; Bengali "বায়ো" finds Bio tools; nonsense shows category suggestions.
- Language: EN categories/hub show no Bengali text; BN shows Bengali; switching language remounts.
- Widths 320/360/768/1024/1366 on home, Explore, category page: no horizontal overflow. Dark theme checked.
### Limits / unverified
- Favorites/History store plain strings (no tool id), so they have no category label to show; unchanged and compatible.
- Not tested with a real Firebase login (sandbox has no network to Google/CDNs).
- Existing UI strings in the old tools still use the `D` dictionary; the completeness check for those is Phase 7.
- Bengali tile counts use Latin digits.
### Rollback
Copy `docs/backup/index.phase0-original.html` over `public/index.html` (and the root copies).

## Phase 2 — Five tools + API integration architecture (done, with the limits listed below)
Base: the accepted Phase 1 file. Changed: `public/index.html` (+ root copies). New: `public/feature-config.js`, `functions/`, `docs/api/`, `tests/`. Not changed: `firebase.json`, Firebase Auth/Firestore/Favorites/History code (verified identical to Phase 1 by an automated comparison).

### Changelog
- **Smart Text Toolkit** (`#textkit`, Text Tools): live counts (characters, characters without spaces, words, sentences, lines, paragraphs, code points, UTF-16 units, UTF-8 bytes) using grapheme clusters (`Intl.Segmenter`), so Bengali conjuncts and emoji/ZWJ sequences (family emoji, flags) count as one visible character. Case tools, extra-space removal, trim, text cleaner (keeps ZWJ/ZWNJ that Bengali needs), duplicate-line removal, Bengali-aware sort, prefix/suffix, line-break formats, find & replace with live match count, Undo/Reset/Copy/Clear. Up to 2,000,000 characters (fast path above 400,000).
- **Image Compressor** (`#compressor`) and **Image Format Converter** (`#converter`, Image Tools): 100% in the browser (canvas); nothing is uploaded. Input JPG/PNG/WebP/GIF/BMP/AVIF (GIF = first frame only, said in the UI); output JPG/PNG/WebP (AVIF only when the browser can encode it). Quality slider, max-size resize, EXIF orientation respected, EXIF/location metadata not kept, transparency flattened onto a chosen background when exporting to JPG. Limits: 25 MB, 40 MP, 16384 px side. HEIC/TIFF/SVG/PDF are refused with a clear message.
- **Social Media Size Guide & Canvas** (`#sizeguide`, Social Media Tools): 27 formats across Instagram, Facebook, YouTube, TikTok, LinkedIn, X plus a custom size (16–4096 px, up to 16.7 MP). Each opens a canvas at the exact pixel size with safe-area/circle guides, solid/gradient background, text and image layers (no shape tools), and exports PNG/JPG at exactly the stated dimensions (verified by decoding the downloaded file). Size data carries a "last reviewed" date and source; platforms change sizes.
- **Advanced QR Studio** (`#qr`, upgraded in place, no second generator): own ISO 18004 encoder (versions 1–40, Reed–Solomon, mask selection) with types URL, text, phone, email, Wi-Fi (with correct escaping), vCard, social, identity-card link; colours with a contrast warning, quiet zone, error-correction level, optional centre logo (raises EC automatically), PNG and SVG export at chosen sizes; **Scan tab**: from an image file or the live camera (native `BarcodeDetector`, else `jsQR` loaded lazily from cdnjs); scanned content is escaped, `javascript:` links are never offered, Wi-Fi passwords are hidden until revealed.
- **API Integration Architecture**: `TN_API` provider layer (`demoProvider`, `apiProvider`, `public/feature-config.js` with modes `demo|api|auto`), Firebase Functions backend skeleton in `functions/` (Gemini adapter, remove.bg-compatible adapter, validation, per-IP rate limit, no secrets in responses), docs in `docs/api/` (README + one file per feature: provider, endpoint, env vars, request/response schema, errors, rate limiting, integration steps), small `DEMO` label helper that renders nothing in API mode.
- Registry: Text Toolkit, Compressor, Converter, Size Guide now `ready` with BN+EN text, aliases, tags and routes; search and category pages pick them up automatically. QR entry unchanged in category (Image Tools).

### Interpretation of the API instruction — superseded
The first Phase 2 delivery built only the architecture and kept the four AI tools Coming Soon. You asked for those four to be completed with a working Demo Mode before Phase 3; that is done in the follow-up section below.

### Test results (all run on the final build; Playwright/Chromium + node:test)
| Suite | File | Result |
|---|---|---|
| Smart Text Toolkit (Bengali, emoji, ZWJ, counting, every operation, limits, mobile widths) | `tests/e2e/textkit.test.js` | 55 pass / 0 fail |
| Compressor + Converter (output decoded and measured: dimensions, format, size, EXIF, alpha, corrupt/huge/unsupported files, no network) | `tests/e2e/imgtools.test.js` | 46 pass / 0 fail |
| Size Guide (every format's exported PNG/JPG decoded to confirm exact W×H, ratios, custom limits) | `tests/e2e/sizeguide.test.js` | 56 pass / 0 fail |
| QR Studio (every payload type decoded with OpenCV, SVG export decoded, colours, logo, image scan, camera via fake device, denied/no camera, XSS, widths 320–1366, no network) | `tests/e2e/qr.test.js` | 78 pass / 0 fail |
| Provider layer (demo/api/auto, all fallbacks, surfaced errors, DEMO label, no secrets in client) | `tests/e2e/provider.test.js` | 23 pass / 0 fail |
| Regression (registry integrity, ready/soon honesty, every route, old routes, category pages, search BN/EN, Firebase/Favorites/History code identical to Phase 1) | `tests/e2e/regression.test.js` | 90 pass / 0 fail |
| Backend handler (mocked fetch; no key → 503; key never in URL/response; validation; rate limit; upstream error mapping; CORS; secret scan of `public/`) | `functions/test/handler.test.js` | 19 pass / 0 fail |
Run: `TN_HTML=public/index.html NODE_PATH=$(npm root -g) node tests/e2e/<name>.test.js`; backend: `cd functions && npm test`. See `tests/README.md`.

### Known problems / not done / not verified
- **Not tested with a real Firebase login or real Firestore** (sandbox has no access to Google services). Code is unchanged vs Phase 1, and a byte-level comparison of the auth/sync/favorites/history code paths passed.
- **No live Gemini/remove.bg call was made** (no keys). The backend is tested against mocked responses only; the exact Gemini model name must be supplied by you in `GEMINI_MODEL`. A manual smoke test is described in `docs/api/README.md`.
- `functions/` has not been deployed and `firebase.json` has no `/api/**` rewrite yet (snippet in the docs). The in-memory rate limiter is per instance only. No Firebase-token check on the API yet (documented where to add it).
- Camera scanning was tested with Chromium's fake camera and a stand-in detector, not a real phone camera. The jsQR fallback needs internet (cdnjs); the offline failure message is tested, the successful jsQR path was not run in the sandbox.
- Some very large QR payloads at version 21 use the next error-correction level (shown to the user); verified with an independent validator because OpenCV could not decode that single case.
- Images: HEIC/TIFF/SVG/PDF unsupported; animated GIF → first frame; AVIF output depends on browser.
- Screenshots (separate ZIP) were taken in Chromium at 1366 px and 390 px (2×). Real iOS Safari / Android Chrome were not available.
- Phase 3 has **not** been started.

### Rollback
Phase 1 file: `docs/backup/index.phase1.html` (accepted baseline). Phase 0: `docs/backup/index.phase0-original.html`.

## Phase 2 follow-up — Translator, Writing Assistant, Hashtags, Background Remover (Demo Mode, done)
All four are Ready (no "AI required" badge), have routes `#translator`, `#writer`, `#hashtags`, `#bgremove`, BN+EN names/descriptions, global-search entries and category placement (Text Tools, Text Tools, Social Media Tools, Image Tools). Default `public/feature-config.js` mode is `demo` for all four. `TN_API`, `demoProvider`, `apiProvider`, `feature-config.js`, the Functions backend, Gemini adapter, background-removal adapter and API docs are kept; each tool registers its demo logic with `TN_API.register(feature, fn)` and calls `TN_API.run(...)`, so switching to a real backend needs only environment variables + `feature-config.js` (see `docs/api/README.md`). Original Phase 2 file kept at `docs/backup/index.phase2.html`.

### Changelog
- **AI Translator** — Bengali ⇄ English. Local engine (`h_translator_engine.js`): 52 phrases, 199 words, 22 verbs (3 persons + formal "you"), sentence-level phrase lookup, longest-match word lookup, word-order rules (SOV⇄SVO, negation, postpositions⇄prepositions), digit conversion, protected `#tags`/`@mentions`/links/emoji. Language selectors, swap (carries output to input), input/output fields with counter (5000 chars), Copy, Clear, Ctrl+Enter, wrong-script warning, coverage panel listing words left unchanged. UI states the vocabulary is limited and it is not equivalent to a live AI API.
- **AI Writing Assistant** — content type (bio/caption/description/short post), language (bn/en), tone (friendly/professional/casual/inspirational), topic (required), name, extra topics, emoji toggle. Template/rule engine (`j_writer.js`) with 64 deterministic variants per combination so Regenerate always changes the text; bios kept ≤150 graphemes. Editable output with live character/word count, Copy, Regenerate, Clear. Labelled DEMO and "from templates, not AI".
- **Hashtag Suggestions** — topic text, platform (Instagram/Facebook/TikTok/YouTube/X/LinkedIn; changes default count + a "common practice" note only), language (en/bn/both), count. Local keyword extraction (bn+en stop-words, frequency/position scoring, camelCase compounds, `_` for Bengali multi-word) + curated dictionary of 22 topics. Selectable chips, Copy selected, Select all/none, Regenerate (keeps your own keywords, reshuffles dictionary tags). A visible disclaimer says suggestions are **not trending and not live social-media data**; no popularity numbers anywhere. No padding with unrelated tags.
- **Background Remover** — upload (click, keyboard, drag-and-drop), before/after canvases, background colour auto-detected from edges / picked by clicking the image / custom colour, tolerance (redmean distance), edge softness, "only remove background connected to edges" (flood fill) toggle, preview background (transparent/white/black/blue; preview only), transparent PNG export (longest side capped at 4096 px / 12 MP, said in the UI). Runs in the browser; the image is not uploaded in demo mode. States that it is a basic colour-based tool, not AI-quality subject detection. API mode: controls hidden, privacy notice, backend PNG shown/downloaded unchanged; unreachable API → falls back to the local tool.
- **Shared**: `g_ai.js` (DEMO label painted only for demo results, removed in API mode; error mapping; seeded RNG), CSS additions, SEO titles, registry flags (`requiresApi` now false because Demo Mode works).
- **Backend/docs**: writer `generate` mode (+ `type`, `name`, `keywords`, `emoji`), hashtags `platform` and `lang: both`, bgremove accepts demo-only `options`; per-feature docs updated to describe the implemented demo logic. Backend tests 19 → 22.

### Test results (run on the final build, from the project's `public/index.html`)
| Suite | File | Pass / Fail |
|---|---|---|
| Translator | `tests/e2e/translator.test.js` | 54 / 0 |
| Writing Assistant | `tests/e2e/writer.test.js` | 48 / 0 |
| Hashtag Suggestions | `tests/e2e/hashtags.test.js` | 63 / 0 |
| Background Remover | `tests/e2e/bgremove.test.js` | 80 / 0 |
| Provider layer | `tests/e2e/provider.test.js` | 23 / 0 |
| Regression (registry, all routes, categories, search BN/EN, Firebase/Favorites/History code identical to Phase 1) | `tests/e2e/regression.test.js` | 103 / 0 |
| Text Toolkit / Image tools / Size Guide / QR (unchanged tools, re-run) | `textkit`, `imgtools`, `sizeguide`, `qr` | 55 / 46 / 56 / 78, all 0 failed |
| Backend handler (mocked fetch) | `functions/test/handler.test.js` | 22 / 0 |
Every new-tool suite covers: Demo Mode with zero network requests and with the network disabled, Bengali and English interface, real local results, empty/whitespace/invalid/over-limit input, Copy and export (downloaded PNGs are decoded and their pixels checked), loading and error states, mobile 390 px and 320 px (no horizontal overflow, ≥40 px controls), light and dark theme text contrast ≥ 4.5:1, API mode with a routed fake backend (request schema, result used, DEMO label absent), fallback on 503/404/network failure/timeout (DEMO label returns), 429 and 400 surfaced rather than hidden, `auto` mode following `/api/status`, HTML-injection inputs inert, and no page errors. A secret scan of `public/` is part of the backend suite. A deliberate bug (tolerance scale changed) made the Background Remover suite fail, confirming the tests can fail. Screenshots (desktop 1366 px light+dark, mobile 390 px) are in the separate screenshots ZIP.

### Limitations and not tested
- **Translator is not machine translation.** 52 phrases / 199 words / 22 verbs; anything else stays unchanged and is listed. Word-order output is rough for longer sentences, proper nouns are not detected (a name is reported as "left unchanged"), no inflection beyond a few suffixes, only Bengali ⇄ English.
- **Writer output is template-based** and generic; it cannot rewrite or shorten text the user supplies (demo supports only `generate`).
- **Hashtags**: 22 topics only; text about other topics returns only the user's own words and compounds (the page says so). No trend or popularity data by design. Platform notes are general practice, not verified platform rules.
- **Background Remover** works only on fairly uniform backgrounds; shadows, gradients, hair/fur and subject colours equal to the background are not handled. Images above 4096 px or 12 MP are downscaled on export. Flood fill uses memory proportional to image size (tested up to 5000×200 and 400×300; very large photos on low-end phones not tested).
- **No live API was called** (no keys in this environment): the Gemini/remove.bg adapters are tested only against mocked responses. API-mode UI behaviour is tested against a routed fake backend. `functions/` is not deployed, `firebase.json` has no `/api/**` rewrite yet, rate limiting is per instance, no Firebase-token check.
- No real Firebase login/Firestore, no real iOS Safari or Android devices (Chromium emulation only). Translator and writer text quality for Bengali was checked by the test fixtures and by reading samples, not by a native-speaker review: please review the Bengali strings.
- Phase 3 has **not** been started.

## Feature matrix
| Feature | Status |
|---|---|
| Registry, categories, global search, home discovery | Done |
| Smart Text Toolkit, Image Compressor, Converter, Size Guide, Advanced QR | **Done (Phase 2)**, tested, shown as Ready |
| API integration architecture (provider layer, backend skeleton, docs, tests) | **Done (Phase 2)**; no live provider call made yet |
| Username finder, Visiting Card, Link in Bio | Not started (Phase 3; existing Social Handle Ideas/Identity Card/Public Page remain) |
| Hashtag Suggestions | **Done (Phase 2 follow-up)**, Demo Mode, tested |
| Palette, Fonts, Checklist | Not started (Phase 4) |
| AI Translator, AI Writing Assistant | **Done (Phase 2 follow-up)**, Demo Mode (limited, local), API-ready, tested |
| Background Remover | **Done (Phase 2 follow-up)**, colour-based Demo Mode, tested; AI-quality needs a real provider |
| Backup, Recently Used, PDF | Not started (Phase 6) |


## Final audit status (supersedes earlier counts and limits where they differ)
- Independent re-run from the extracted ZIP: 606 browser checks (textkit 55, imgtools 46, sizeguide 56, qr 78, translator 54, writer 48, hashtags 63, bgremove 80, provider 23, regression 103) + 22 backend = 628 passed, 0 failed. Output files: `docs/test-results-final/`.
- Fixes in the audit: Background Remover Before-pane checkerboard; dark-theme hashtag notice; two always-true test assertions replaced. See `CHANGELOG.md`, `docs/FINAL_AUDIT_REPORT.md`, `docs/FEATURE_MATRIX.md`.
- API configuration status: all four features are `mode:'demo'`; Functions NOT deployed; no `/api/**` rewrite in `firebase.json`; no Firebase token verification; rate limit is in-memory per instance; no live API call has been made.
- Environment limits: Chromium only; no real Firebase login; fonts/CDNs not reachable in the sandbox; Bengali not native-reviewed.
- Remaining release checklist: add token verification + shared rate limiter; add rewrite + `functions` block to `firebase.json`; set secrets and deploy (needs owner authorization); live smoke test; real-device and cross-browser test; native Bengali review; confirm Firebase key restrictions.
- Rollback: `docs/backup/index.phase2-prefinal.html` (before the audit fixes), `index.phase1.html`, `index.phase0-original.html`.


---
## Phase 3 (Identity and Sharing)
See `docs/phase3/PHASE3.md` and `PHASE3-FINAL-RELEASE-NOTES.md`. Phase 2 totals (corrected earlier): browser 606, backend 22, total 628.
**Phase 3 final audit — independently rerun in this audit from the final build (outputs in `docs/test-results-phase3/`):**
- Phase 2 browser suites: 609 (textkit 55, imgtools 46, sizeguide 56, qr 78, translator 54, writer 48, hashtags 63, bgremove 80, provider 23, regression 106; regression grew 103→106 for the new routes)
- Phase 3 browser suites: 409 (handles 75, visitcard 77, linkinbio 89, cloud 87 on a SIMULATED Firebase, phase3-layout 81)
- Static rules lint: 14 (not the Emulator)
- Backend: 22
- Total executed: 1,054 passed, 0 failed, 0 skipped.
- Stale-count correction: an earlier run summary listed phase3-layout as 77; the actual output has 81 PASS (77 + 4 route-rendered guards). Earlier figures (385 / 9 / 1,025) were true for the earlier run; this audit added tests (linkinbio +2, cloud +22, rules-lint +5).
- NOT run / unverified: Firebase Emulator, real Firebase (Auth/Firestore), deployed rules, real devices, native Bengali review.
