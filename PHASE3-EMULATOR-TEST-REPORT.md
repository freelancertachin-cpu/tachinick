# PHASE3-EMULATOR-TEST-REPORT.md

**These are REAL Firebase Firestore Emulator tests. They are not simulation.** The rules under test are a PROPOSAL and are not deployed and not production-ready.

## Result

| Item | Value |
|---|---|
| Tests executed | **336** |
| Passed | **336** |
| Failed | **0** |
| Skipped / cancelled | 0 / 0 |
| GitHub Actions run | https://github.com/freelancertachin-cpu/tachinick/actions/runs/50260919033 |
| Workflow | Phase 3 Firestore Emulator tests (demo project only) |
| Commit tested | `0d84f309b265043d00846d8ed018d707260e8b72` |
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

## What was tested
- The merged file is the existing 167 rules lines unchanged (byte-equal to the supplied text) plus the 61-line Phase 3 block. This is checked by md5 inside the suite.
- Existing permissions (users, savedItems, history, identityProjects/versions, site) and the default deny are still enforced. The Phase 3 additions do not widen them.
- D-1: a `slugs` create without `createdAt`, with a wrong type, with a client timestamp or with a past/future time is denied. A server timestamp is allowed, including inside a batch together with `publicPages`.
- Slug format and reserved words, ownership, deletion with the `existsAfter` orphan guard, `publicPages` read/list/write, structure, avatar, links container, and per-link validation at every index 0–11.

## Observation records (asserted nothing)
Avatar of exactly 60,000 characters: allowed. Bengali title of 40 characters: allowed; of 41: denied. Title of 40 emoji: denied (the rules count something other than visible characters; this is a behaviour note, not a failure).

## Real bug found in the tests themselves
The first run (run 49733600317, commit `4a94f50`) had 335 tests, 329 passing, 6 failing. The cause was a test helper (`readRaw`) that returned `undefined`. It was not a rules failure. The helper was fixed, a self-check test was added (336 tests) and the run passed. No test was removed or weakened.

## Limitations (honest status)
1. The Emulator is not production. Real Firebase, real sign-in, real devices and the Phase 3 client build against the Emulator were NOT tested.
2. Not verified: that the supplied existing rules equal the rules currently deployed in Firebase.
3. Negative controls (running the suite against deliberately weakened rules to prove that it fails) were NOT performed, so "all green" has not been shown to be non-vacuous that way. The `readRaw` self-check and the md5 integrity tests are the only guards.
4. Pre-existing finding E-3: the existing client's Phase 0–2 sync writes do not match the existing validators. The tests record this as DENY cases. It is unresolved and not caused by Phase 3.
5. The branch does not contain the Phase 3 `public/index.html` build or `tests/e2e/*`; PHASE3.md refers to files that live only in the local project.
6. `emulator-tests/package-lock.json` was committed by the CI bot (`[skip ci]`); the first run used `npm install`.
7. The "RECORD" observations are not assertions.
8. The rules stay labelled PROPOSAL ONLY and must not be deployed without a staging test and owner approval.

## Confirmation
No production deploy, no Rules deployment, no Hosting publish, `firebase.json` and `.firebaserc` unchanged, `main` unchanged at `a73f221`, no Pull Request opened, Phase 4 not started. No secrets are in the repository or the workflow.
