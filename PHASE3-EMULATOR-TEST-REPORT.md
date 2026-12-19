# PHASE3-EMULATOR-TEST-REPORT.md

**These are REAL Firebase Firestore Emulator tests. They are not simulation.** The rules under test are a PROPOSAL and are not deployed and not production-ready.

## Result

| Item | Value |
|---|---|
| Tests executed | **347** |
| Passed | **347** |
| Failed | **0** |
| Skipped / cancelled | 0 / 0 |
| GitHub Actions run | https://github.com/freelancertachin-cpu/tachinick/actions/runs/50449383724 |
| Workflow | Phase 3 tests (browser E2E + REAL Firestore Emulator + negative controls; demo project only) |
| Commit tested | `97b0c0e9a72fcd4e3b422699a17bb98fe952b286` |
| Rules file tested | `firestore.merged.rules.proposed` (228 lines, md5 `301b33be158780f10cd8a0e8ca7e5d98`) |
| Firestore Emulator | `cloud-firestore-emulator-v1.19.8.jar` |
| Firebase Tools | 14.27.0 |
| `@firebase/rules-unit-testing` / `firebase` JS SDK | 4.0.1 / 11.10.0 (pinned in `emulator-tests/package-lock.json`) |
| Node.js | v22.24.0 |
| Java | OpenJDK 21.0.13.1 (Temurin 21) |
| Project id | `demo-tachinick` (the production project is never used) |

Per file (see `PHASE3-TEST-CASES.md` for every case):

| File | Tests |
|---|---|
| 01-rules-integrity | 7 |
| 02-existing-rules (Phase 1/2 + default deny + E-3 contract) | 90 |
| 03-phase3-slugs (incl. D-1) | 78 |
| 04-phase3-publicpages | 142 |
| 05-phase3-lifecycle-coexistence | 19 |
| 06-client-contract (E-3: the current client's recorded writes replayed) | 11 |

## What was tested
- The merged file is the existing 167 rules lines unchanged (byte-equal to the supplied text) plus the 61-line Phase 3 block. This is checked by md5 inside the suite.
- Existing permissions (users, savedItems, history, identityProjects/versions, site) and the default deny are still enforced. The Phase 3 additions do not widen them.
- D-1: a `slugs` create without `createdAt`, with a wrong type, with a client timestamp or with a past/future time is denied. A server timestamp is allowed, including inside a batch together with `publicPages`.
- Slug format and reserved words, ownership, deletion with the `existsAfter` orphan guard, `publicPages` read/list/write, structure, avatar, links container, and per-link validation at every index 0–11.

## Observation records (asserted nothing; values from the earlier run 50260919033)
Avatar of exactly 60,000 characters: allowed. Bengali title of 40 characters: allowed; of 41: denied. Title of 40 emoji: denied (the rules count something other than visible characters; this is a behaviour note, not a failure).

## Earlier history
The very first Emulator run (run 49733600317, commit `4a94f50`) had 335 tests with 6 failing. The cause was a test helper (`readRaw`), not a rules failure. It was fixed, a self-check test was added, and no test was removed or weakened. The suite later reached 336/336 (run 50260919033), and 347/347 after the E-3 contract tests were added (11 tests).

## E-3 client sync problem (resolved in the client; rules unchanged)
The pre-fix client sent payloads that the existing validators reject: `ensureUserDoc` wrote `uid`, `provider`, `lastLoginAt`, `schema` and possibly null values; history was stored as `historyItems` in the user document; favourites used `{text, createdAtMs}`. All of these are denied by the existing rules (the legacy payloads are kept as DENY tests in 02). The client now writes only `displayName/email/photoURL/createdAt/updatedAt` on the user document, `{type,value,createdAt}` for `savedItems/*` and `history/*`, and still READS the legacy shape. Test 06 records the real writes of the current page (simulated SDK, real page code) and replays them unchanged against the real Emulator: all accepted. Three discrimination tests show that legacy-style variants are still denied.

## Negative controls (real Emulator, temporary weakened rule copies, never stored in the repo)
An unmodified control copy passes (340/340 of files 02–06). Each of 12 weakened copies made the suite FAIL, i.e. the tests detect: removal of D-1 `createdAt` checks (11 failures), slug uid check (3), public listing opened (3), slug delete owner check (2), orphan guard (2), page ownership check (9), link validation at index 7 (1), `publishedAt == request.time` (6), http links (12), users read by any signed-in user (5), site writes by any signed-in user (3), default deny opened (214).

## Limitations (honest status)
1. The Emulator is not production. Real Firebase, real sign-in, real devices and the Phase 3 client build against the Emulator were NOT tested.
2. Not verified: that the supplied existing rules equal the rules currently deployed in Firebase.
3. Negative controls cover 12 weakenings; they are not exhaustive (for example only link index 7 and not every other index was weakened).
4. Pre-existing finding E-3: the existing client's Phase 0–2 sync writes do not match the existing validators. The tests record this as DENY cases. It is unresolved and not caused by Phase 3.
5. The browser/E2E tests use a SIMULATED Firebase SDK. The page was never run against the Emulator or real Firebase end to end; test 06 replays the recorded writes instead.
6. The lockfile `emulator-tests/package-lock.json` was committed by the CI bot earlier; CI now uses `npm ci`.
7. The "RECORD" observations are not assertions.
8. The rules stay labelled PROPOSAL ONLY and must not be deployed without a staging test and owner approval.

## Confirmation
No Rules deployment. (Hosting publication of the website is covered in the final release report.)   `firebase.json` and `.firebaserc` unchanged, `main` unchanged at `a73f221`, no Pull Request opened, Phase 4 not started. No secrets are in the repository or the workflow.
