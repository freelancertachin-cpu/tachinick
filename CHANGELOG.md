# Changelog

## Phase 3 final audit
### Fixed
- Proposed Firestore rules now validate every public link (`{t,u}` only; title 1-40; url <= 2048, https only, host with a dot, no credentials/whitespace; each of the 12 possible list indices checked), require all page fields, bind `publishedAt` to `request.time`, and restrict `avatar` to empty or a png/jpeg/webp data URL. Still NOT deployed / NOT emulator-tested.
- Test helper in `cloud.test.js` sent raw operations without a user id, so every "user B is denied" check had really run as anonymous. It now sends the page user's uid, has a positive control, and was mutation-checked (weakened rules make the suite fail).
- Legacy Public Page editor showed a Bengali label inside the English UI (the translation entry was broken by a `|` in its key).
- Layout test pointed at a wrong route id (`handles` instead of `social`); fixed and guarded.
- Stale count in `docs/test-results-phase3/phase3-run.txt` (layout 77) corrected to the real 81.
- Slug claim can no longer be deleted while its public page exists (existsAfter in the proposed rules), preventing orphaned, undeletable public pages.
### Added tests
- Failed Unpublish/Delete honesty, malformed-link rejection (14 cases), rules-lint link/avatar/publishedAt checks, Public Page label language check.
### Totals: 1,054 passed (609 + 409 browser, 14 static, 22 backend), 0 failed. See `PHASE3-FINAL-RELEASE-NOTES.md`.

## Phase 3 — Identity and Sharing
### Added
- Username & Handle Idea Finder (`#social`, Demo provider, ideas only; never claims availability).
- Digital Visiting Card (`#visitcard`): editor, live preview, templates, PNG/JPG/PDF/vCard/QR, optional account save.
- Link in Bio Builder (`#linkinbio`) and public viewer (`#u/<slug>`); owner-only Firestore model in `firestore.rules.proposed` (NOT deployed, NOT emulator-tested).
- Tests (final): handles 75, visitcard 77, linkinbio 89, cloud (simulated Firebase) 87, phase3-layout 81, rules-lint 14 (static).
### Fixed during Phase 3 testing
- Async downloads could be blocked; long text overflowed cards; Bengali filenames became "download"; stale validation messages; file input overflowed at 320px.
### Phase 2 regression suite: 106 checks (was 103; +3 for the new routes). Phase 2 suites otherwise unchanged and re-run: all pass.
### Honest limits
- Firebase rules undeployed/unverified on a real Firebase; simulated harness only; no real login tested. See `docs/phase3/PHASE3.md`.

## Phase 2 final audit (this release)
### Fixed
- Background Remover: the "Before" pane no longer shows a transparency checkerboard behind the (opaque) original image; only the "After" pane does, so users are not misled about what is transparent.
- Hashtag Suggestions: the "not trending / not live data" notice used the light-yellow style in dark theme; it now has a dark-theme variant (contrast still checked by the test, >= 4.5:1).
### Test improvements
- `regression.test.js`: the assertion "every ready tool has a route that renders" was `ok(..., true)` (always passes). It now opens every Ready route and fails if the page text is blank.
- `qr.test.js`: the camera "Starting camera" assertion was `ok(..., true)`. It now checks that the status area contains text after pressing Start.
- All suites re-run from the extracted ZIP: 606 browser checks + 22 backend = 628 total, 0 failures.
### Documentation
- Added `docs/FEATURE_MATRIX.md`, `docs/FINAL_AUDIT_REPORT.md`, this changelog; updated `IMPLEMENTATION_NOTES.md`. Test output moved to `docs/test-results-final/`. The pre-audit Phase 2 HTML is kept as `docs/backup/index.phase2-prefinal.html`.

## Phase 2 (complete)
- New tools: Smart Text Toolkit, Image Compressor, Image Format Converter, Social Size Guide, QR Studio (existing QR upgraded in place).
- Demo-mode UIs: AI Translator, AI Writing Assistant, Hashtag Suggestions, Background Remover (local logic, labelled DEMO).
- API architecture: `TN_API` (demo/api/auto), `public/feature-config.js`, Firebase Functions skeleton `functions/` (Gemini + bg-removal adapters, validation, rate limit, CORS allow-list), `docs/api/`.
- Bug fixes during Phase 2: QR Wi-Fi escaping, camera start hang, translator rule fixes, hashtag chip contrast.

## Phase 1
- Central registry `TN_TOOLS`/`TN_CATS`, category pages, global search (see `docs/IMPLEMENTATION_NOTES.md`).

## Phase 0
- Baseline audit; QR `draw()` null guard.

## Correction note (Phase 2 audit documents)
The first final-audit documents stated 506 browser tests and 528 total. That was an addition error. Correct figures: browser 606 (55+46+56+78+54+48+63+80+23+103), backend 22, grand total 628, 0 failed. Individual suite results were not changed.
