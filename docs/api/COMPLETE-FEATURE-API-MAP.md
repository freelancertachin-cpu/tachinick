# TachiNick — complete feature → API map

Source of truth: the code on `main` (`45213bd` + this branch). Registry = `TN_RAW` in `public/index.html` (34 entries, 8 categories) plus the extra routes in `render()`. Statuses describe what has actually been verified; "live" means a successful real request, which has NOT yet been made for any API feature (see FEATURE-INTEGRATION-STATUS.md).

Classification: GEMINI · EXTERNAL_API · FIREBASE · LOCAL · HYBRID (local + optional API/cloud) · NOT_READY.

## Registry tools

| # | UI name | Route | Source function | Class | Implementation today | Tests |
|---|---|---|---|---|---|---|
| 1 | Nickname Generator | `#nick` | `tool('nick')` (`T.nick`) | LOCAL | offline generator | regression |
| 2 | Smart Nickname Ideas | `#ideas` | `tool('ideas')` | LOCAL | offline generator | regression |
| 3 | Social Handle Ideas | `#social` | `handlesPage` / `HD.gen` | LOCAL | local ideas via `TN_API.register('handles')`; **no availability check** (UI says so). Optional Gemini mode: not built (not required, no endpoint) | handles.test |
| 4 | Gaming Names | `#gaming` | `tool('gaming')` | LOCAL | offline decorated names | regression |
| 5 | Clan Names | `#clan` | `tool('clan')` | LOCAL | offline | regression |
| 6 | Bio Studio | `#bio` | `biostudio` | LOCAL | templates on device (not AI) | regression |
| 7 | Bio Pack | `#biopack` | `biopack` | LOCAL | templates on device | regression |
| 8 | Identity Card | `#idcard` | `card` | LOCAL (+ FIREBASE draft sync of `identityProjects`) | canvas PNG | regression, cloud, sync-record |
| 9 | Public Page (Draft) | `#pubpage` | `pubpage` | LOCAL | downloads standalone HTML | regression |
| 10 | Compatibility Checker | `#check` | `compat` | LOCAL | heuristic rules (labelled as such) | regression |
| 11 | Link in Bio Builder | `#linkinbio` | `linkinbioPage` | FIREBASE (+LOCAL draft, QR) | Firestore `slugs` + `publicPages`; needs the Phase 3 Rules | linkinbio.test, Emulator tests 03–05 |
| 12 | Digital Visiting Card | `#visitcard` | `visitcardPage` | LOCAL export/QR + FIREBASE save/load | PNG/JPG/PDF/vCard local; cloud save via `identityProjects` (works under existing Rules) | visitcard.test, sync-record |
| 13 | Fancy Text | `#fancy` | `tool('fancy')` | LOCAL | Unicode styles | regression |
| 14 | Symbol Mixer | `#symbols` | `tool('symbols')` | LOCAL | | regression |
| 15 | Symbol Library | `#symlib` | `sym` | LOCAL | | regression |
| 16 | Smart Text Toolkit | `#textkit` | `textkitPage` | LOCAL | text never leaves the browser | textkit.test |
| 17 | AI Translator | `#translator` | `translatorPage` | HYBRID: GEMINI (live, via Worker) + labelled local demo dictionary | `POST /api/ai/translate`, mode `auto` | translator.test, provider.test, Worker tests |
| 18 | AI Writing Assistant | `#writer` | `writerPage` | HYBRID: GEMINI + labelled demo templates | `POST /api/ai/write` | writer.test, provider.test, Worker tests |
| 19 | QR Studio | `#qr` | `qrstudio` | LOCAL | generate + scan in browser | qr.test |
| 20 | Image Compressor | `#compressor` | `compressorPage` | LOCAL | canvas | imgtools.test |
| 21 | Image Format Converter | `#converter` | `converterPage` | LOCAL | PNG/JPG/WebP in browser | imgtools.test |
| 22 | Background Remover | `#bgremove` | `bgremovePage` | HYBRID: EXTERNAL_API (remove.bg-compatible, via Worker) + local colour-based removal | `POST /api/image/remove-background`; local tool is colour keying, never labelled AI | bgremove.test, provider.test, Worker tests |
| 23 | Social Size Guide | `#sizeguide` | `sizeguidePage` | LOCAL | static data + canvas | sizeguide.test |
| 24 | Hashtag Suggestions | `#hashtags` | `hashtagsPage` | HYBRID: GEMINI + labelled local demo | `POST /api/ai/hashtags`; AI suggestions only, never trend data | hashtags.test, provider.test, Worker tests |
| 25 | Profile Checklist | `#checklist` | — (Coming Soon, no route) | NOT_READY | not implemented; would be LOCAL | — |
| 26 | Brand Kit & Banner | `#brand` | `brand` | LOCAL (+ FIREBASE draft sync) | | regression, sync-record |
| 27 | Color Palette Studio | `#palette` | — (Coming Soon) | NOT_READY | would be LOCAL | — |
| 28 | Font Pairing | `#fonts` | — (Coming Soon) | NOT_READY | would be LOCAL | — |
| 29 | PDF Utilities | `#pdf` | — (Coming Soon) | NOT_READY | would be LOCAL (pdf-lib) | — |
| 30 | Favorites | `#fav` | `render()` inline | HYBRID: LOCAL + FIREBASE (`savedItems`) when signed in | | cloud, sync-record |
| 31 | History | `#history` | `hist` | HYBRID: LOCAL + FIREBASE (`history`) | | cloud, sync-record |
| 32 | Export & Backup | `#backup` | — (Coming Soon) | NOT_READY | would be LOCAL | — |
| 33 | Account & Sync | `#account` / `#login` | `accountRoutePage` | FIREBASE (Auth, Firestore) | Google sign-in, sync | cloud |
| 34 | Privacy Policy | `#privacy` | `pg(PR)` | LOCAL (static) | | regression |

Coming Soon tools are not enabled and their labels were not changed.

## Other routes in `render()`
`#home`, `#tools`, `#cat-<id>` (8 categories), `#studio`, `#developer`, `#projects`, `#connect`, `#help` — static/navigation, LOCAL. `#u/<slug>` — public page viewer (`publicPageView`): FIREBASE, anonymous read of `publicPages/{slug}`; needs the Phase 3 Rules deployed by the owner.

## Specific audits requested
- **Image tools:** only Compressor and Converter exist (both local). No resize/crop tool exists; none was invented.
- **QR:** generation and scanning are local; no API needed or added.
- **"Cloud / file" route:** there is no `#cloud` route. `cloud.test.js` tests Firestore sync. The Firebase Storage SDK is loaded by `fbLoad` but no file-storage feature uses it. No file/cloud storage service was invented.
- **Username availability:** not offered. No official API exists for it; availability stays explicitly unavailable.
- **Hashtags:** AI suggestions only; the Worker response carries `source:"ai-suggestion"` and a note that it is not trend data.

## Summary
GEMINI-backed: Translator, Writer, Hashtags (hybrid with labelled demo). EXTERNAL_API: Background Remover (hybrid with local fallback). FIREBASE: Link in Bio, Public page viewer, Visiting card cloud save, Account, Favorites/History sync, identity/brand draft sync. LOCAL: all other generators and utilities. NOT_READY: Profile Checklist, Color Palette Studio, Font Pairing, PDF Utilities, Export & Backup (none needs an external API).
