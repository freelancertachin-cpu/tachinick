# Firestore Emulator tests (REAL Emulator - not simulations)

These tests run against the actual **Firebase Firestore Emulator** (`firebase-tools` + `@firebase/rules-unit-testing` + the Firebase JS SDK) with the project id **`demo-tachinick`**.
They load the complete merged rules proposal `../firestore.merged.rules.proposed` (existing 167-line ruleset unchanged + the Phase 3 block incl. decision D-1).

Status: the rules are a **PROPOSAL**. Nothing here deploys anything. The tests refuse to run unless `FIRESTORE_EMULATOR_HOST` is local and the project id starts with `demo-`.

Run locally (needs Node 22 and Java 21): `cd emulator-tests && npm ci && npm test`.
Automated: `.github/workflows/phase3-firestore-emulator-tests.yml` (push to `phase3/firestore-emulator-tests`, or manual).

`tests/rules-model.js` and `tests/rules-lint.test.js` (elsewhere in the project) are a hand-written simulation and a static text check - they are **not** Emulator tests.

Files: `01-rules-integrity` (rules text + Emulator accepts it), `02-existing-rules` (Phase 1/2 permissions), `03-phase3-slugs`, `04-phase3-publicpages`, `05-phase3-lifecycle-coexistence`. "RECORD (no assertion)" tests only log what the Emulator did where the rules text does not settle the behaviour.
