# Feature integration status

Legend: **Done** = implemented and verified by the stated tests · **Implemented, not verified live** = code + mocked/simulated tests pass, no real provider call yet · **Waiting** = needs owner input.

| Feature | Route | Status | Provider | Endpoint | Files changed | Tests | Remaining blocker |
|---|---|---|---|---|---|---|---|
| AI Translator | `#translator` | Implemented, not verified live | Gemini via Worker | `POST /api/ai/translate` | `worker/src/index.js`, `public/index.html`, `public/feature-config.js` | translator.test 54 pass, provider.test, Worker tests (mock Gemini) | Deploy v1 Worker; one real authenticated request |
| AI Writing Assistant | `#writer` | Implemented, not verified live (all 6 modes + every UI option reach the prompt; client currently only sends `generate`) | Gemini | `POST /api/ai/write` | same | writer.test 48 pass, Worker tests | Deploy Worker; real request. UI offers Generate only today — other modes are Worker-ready but not advertised |
| Hashtag Generator | `#hashtags` | Implemented, not verified live | Gemini | `POST /api/ai/hashtags` | same | hashtags.test 63 pass, Worker tests | Deploy Worker; real request |
| Background Remover | `#bgremove` | Implemented, not verified live; **waiting for `BGREMOVE_API_KEY` + vendor approval** | remove.bg-compatible | `POST /api/image/remove-background` | same | bgremove.test 80 pass, Worker tests (mock provider) | Owner: vendor decision + secret. Local colour removal stays and is labelled |
| Username & Handle Finder | `#social` | Done (LOCAL). Availability check **not available** by design | none | none | none | handles.test 75 | None. No official availability API; optional Gemini mode not built |
| Link in Bio | `#linkinbio` | Done in code; **depends on Phase 3 Rules not yet installed** | Firestore | none | none (Phase 3 merged earlier) | linkinbio.test, Emulator 347 | Owner installs Rules |
| Visiting Card | `#visitcard` | Done (local export/QR; cloud save uses existing Rules) | Firebase | none | none | visitcard.test, sync-record | none |
| Public page / QR | `#u/<slug>` | Done in code; needs Rules | Firestore | none | none | linkinbio.test, Emulator | Owner installs Rules |
| Image Compressor / Converter | `#compressor` `#converter` | Done (LOCAL) | none | none | none | imgtools.test | none |
| QR Studio | `#qr` | Done (LOCAL) | none | none | none | qr.test | none |
| Text Toolkit, Size Guide, Fancy/Symbols, generators, Bio, Brand, Identity card, Pubpage draft, Checker | various | Done (LOCAL) | none | none | none | textkit, sizeguide, regression | none |
| Favorites / History / Account | `#fav` `#history` `#account` | Done (Firebase sync fixed in E-3) | Firebase | none | none | cloud, sync-record, Emulator 06 | none |
| Checklist, Palette, Font Pairing, PDF, Backup | — | NOT_READY (Coming Soon, unchanged) | none needed | none | none | — | Not built; would be LOCAL |

## Cross-cutting
| Item | Status |
|---|---|
| Firebase ID token on every live request | Implemented (client sends it; Worker verifies it with real RS256 checks, tested with generated keys) |
| Deployed Worker | **Old flat-contract version is live; v1 is in the repo, not deployed** |
| Global rate limiting | Binding defined in `wrangler.toml.example`; not yet created on the account. Per-instance fallback is not global |
| Live authenticated smoke tests | **Not performed** (sandbox cannot reach `workers.dev`; no real Firebase user token available). No feature is claimed live |
| No API key in browser source / repo | Checked by provider.test (client HTML + feature-config) and a repo grep before the PR |

Note: when the v1 Worker is deployed and a user is signed in, the three Gemini tools switch from the DEMO label to live automatically (`auto` mode reads `/api/status`); until then, or when signed out, they show the labelled demo.
