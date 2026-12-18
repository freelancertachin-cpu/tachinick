# Tests
Requires Node 20+, Playwright (Chromium), Python 3 with Pillow/OpenCV for image/QR decoding checks.
```
TN_HTML=public/index.html NODE_PATH=$(npm root -g) node tests/e2e/textkit.test.js     # also imgtools, sizeguide, qr, provider, regression
cd functions && npm test                                                              # backend (no network, no keys)
python3 tests/make_fixtures.py tests/fixtures                                                        # regenerates tests/fixtures if needed
```
Regression test compares against `docs/backup/index.phase1.html` (path set in `regression.test.js`; adjust if you move it).
Large fixtures (big.png, huge.png) and screenshots are not in this ZIP: run `python3 tests/make_fixtures.py tests/fixtures` before the image tests; screenshots are in the separate screenshots ZIP.

Background-remover fixtures: `python3 tests/make_bg_fixtures.py tests/fixtures`; PNG output inspection helper: `tests/inspect_png.py` (needs Pillow).

Phase 3: `node tests/e2e/{handles,visitcard,linkinbio,cloud,phase3-layout}.test.js` and `node tests/rules-lint.test.js`.
`cloud.test.js` uses a SIMULATED Firebase (`h3.js` + `rules-model.js`), not the Emulator; `rules-lint` is static. Outputs: `docs/test-results-phase3/`.
