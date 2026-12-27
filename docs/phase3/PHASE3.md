# Phase 3 — Identity and Sharing

Scope: Username & Handle Idea Finder, Digital Visiting Card, Link in Bio Builder, Public Page / QR sharing. Phases 4–7 were NOT started.

## Status at a glance (read this first)
- The complete merged rules (`firestore.merged.rules.proposed`, 228 lines) are **PROPOSAL ONLY — NOT DEPLOYED — NOT PRODUCTION-READY**. They have now been compiled and exercised by the real Firestore Emulator (see below).
- **Real Firestore Emulator tests have been run** on the merged rules: 347 executed, 347 passed, 0 failed (GitHub Actions run 50449383724, commit `97b0c0e`), plus 12/12 negative controls caught and 16/16 browser E2E files passing (the E2E files use a SIMULATED Firebase). Details: `PHASE3-EMULATOR-TEST-REPORT.md`; case list: `PHASE3-TEST-CASES.md`. These are Emulator results only. They do not replace a staging test.
- Post-release tightening: slug claims are now denied to anonymous-provider accounts (the app never signs anyone in anonymously). Still PROPOSAL ONLY, not deployed; Emulator results for this revision are in the CI run of the post-release branch.
- `firestore.rules.proposed` (Phase 3 block alone, 61 lines) is still only the standalone fragment; the file that was Emulator-tested is the merged one.
- **Real Firebase has NOT been tested** (no real sign-in, no real Firestore reads/writes, no real device).
- The repository/project ZIP does **not** contain the existing Firestore Rules.
- A **text-level** compatibility review was subsequently performed against the Firestore Rules text supplied by the project owner (read and compared as text only; not compiled, not run in the Emulator).
- Whether the supplied rules exactly match the rules **currently deployed** in Firebase has **not been independently verified**. Until it is, every statement about existing permissions is conditional on the supplied text being the deployed ruleset.
- Firestore ORs overlapping `allow` statements, so a broader existing rule would override the restrictions described below. In the **supplied** rules the only wildcard is the default-deny `match /{document=**}` with `allow read, write: if false`, which grants nothing, and no existing `match` overlaps `slugs` or `publicPages` (text-level finding). If the deployed rules differ from the supplied text, this must be re-checked.
- The Rules are not described as production-tested or production-ready anywhere in this project.

## What works where
| Feature | Demo / local (no sign-in) | Firebase-backed (unverified) |
|---|---|---|
| Username & Handle Idea Finder (`#social`) | Full: keyword/name, niche, style, platform formats, separator, count, regenerate, copy one/all, favorites, clear, bn/en. Provider layer `TN_API` "handles" in Demo mode. Ideas only — availability is **never** checked or claimed. | none |
| Digital Visiting Card (`#visitcard`) | Full: editor + live preview, edit/preview tabs, templates, fonts, show/hide fields, validation, PNG/JPG/PDF/vCard/QR, device draft, import from existing Identity card | Optional save/load at `users/{uid}/identityProjects/visiting-card` (existing path style; the supplied rules make `users/{userId}/identityProjects/{projectId}` owner-only with no field validation — a text-level reading, not verified against the deployed rules or in the Emulator) |
| Link in Bio Builder (`#linkinbio`) | Full editor, reorder, enable/disable, https-only validation, 4 themes, mobile/desktop preview, photo resize, device draft, QR + URL (labelled "will not work yet" until published) | Publish / unpublish / delete / check status; private draft sync |
| Public page (`#u/<slug>`) | n/a | Anonymous read of `publicPages/<slug>`; every field is re-sanitised in the client |

Status is never faked: the builder shows "Draft — not published" until a publish write **and** a read-back of the public document both succeed.

## Data model (proposed, UNDEPLOYED)
- `slugs/{slug}` — `{uid, createdAt}`. Ownership claim for a slug.
- `publicPages/{slug}` — the public document, readable by exact slug.
- Private drafts — `users/{uid}/identityProjects/{visiting-card|link-in-bio}` (disabled links and email stay here, never in the public document).
- Public URL is the hash form `<page>#u/<slug>`; no Hosting rewrite was added (`firebase.json` is unchanged).
- Unpublish deletes the public page and keeps the slug reserved; Delete removes the public page and the slug claim.

## What `firestore.rules.proposed` actually does (as written in the file)
Only the behaviour present in the file is listed. None of it has been run against the Emulator or real Firebase.

### `slugs/{slug}`
- `get` and `list`: denied for everyone (`allow get, list: if false`), so claims and owner ids cannot be read or enumerated.
- `create`: signed in; `slugOk(slug)`; the document has **exactly** the keys `uid` and `createdAt` (`hasOnly` and `hasAll`); `uid == request.auth.uid`; and `createdAt == request.time` (a server timestamp — a missing `createdAt`, a non-timestamp value or a client-supplied time is rejected). Decision D-1: the intended claim is `{uid, createdAt}` and the client always writes `createdAt: serverTimestamp()`. Whether `request.time` equals a server timestamp inside a batch is **unverified** until the Emulator runs (the same assumption already exists for `publishedAt`).
- `update`: denied.
- `delete`: signed in, `resource.data.uid == request.auth.uid`, **and** `!existsAfter(publicPages/{slug})` — a claim cannot be deleted while its public page still exists after the write. Deleting the page and the claim in one batch passes; deleting only the claim while the page exists is refused. This prevents an orphaned public page that nobody could delete.
- `slugOk`: matches `^[a-z0-9][a-z0-9-]{1,28}[a-z0-9]$` (3–30 chars, lower-case letters, digits and hyphens, not starting or ending with a hyphen), contains no `--`, and is not one of the reserved names `admin, api, settings, login, studio, u, help, about, privacy, terms, developer, projects`.

### `publicPages/{slug}`
- `get`: allowed for anyone, signed in or not (intentional: a visitor can read one page if they know the exact slug). `list`: denied.
- `create`/`update`: signed in; `slugOk(slug)`; `getAfter(slugs/{slug}).data.uid == request.auth.uid` (the writer owns the claim, including a claim created in the same batch); and `validPage` passes.
- `delete`: signed in and `get(slugs/{slug}).data.uid == request.auth.uid`. If the claim document is missing, the delete is refused.

### `validPage` (public document validation)
- Keys: only `v, slug, name, bio, avatar, theme, links, publishedAt` are allowed (`hasOnly`), and all eight are required (`hasAll`). Any other field, such as an email or uid, is rejected.
- `v == 1`; `slug` equals the document id.
- `name`: string, 1–160 characters. `bio`: string, 0–640 characters. (The client limits are tighter: name 40, bio 160.)
- `avatar`: string of at most 60,000 characters that is either empty or matches `^data:image/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$`. The image content itself is not decoded or inspected.
- `theme`: one of `blue, light, dark, soft`.
- `publishedAt == request.time` (the client writes a server timestamp, so the field cannot carry an arbitrary value).
- `links`: must be a list with **at most 12 entries**.

### Per-link validation (`linkOk`) — the earlier statement "rules cannot validate each link" was wrong and is withdrawn
Firestore Rules have no loops, so the file checks each of the 12 possible indexes explicitly: `(d.links.size() <= i || linkOk(d.links[i]))` for `i = 0 … 11`. A 13th entry is rejected by the size check. Every link must satisfy `linkOk`:
- It is a map with **exactly the allowed fields `t` and `u`** (`hasOnly(['t','u'])`); extra fields such as `on` are rejected. A string, `null` or any non-map element is rejected.
- `t` (title): a string of **1–40 characters**.
- `u` (URL): a string of **at most 2048 characters** that matches `^https://[^/@?#\s]+[.][^/@?#\s]+([/?#][^\s]*)?$`. Consequently: the protocol must be `https://` (`http:`, `javascript:`, `data:`, `ftp:` and similar are rejected); the host must contain a dot (`https://localhost/` is rejected); there is no `user:password@` credential in the host part; and whitespace is not allowed anywhere in the URL.

### What the rules do NOT guarantee
- The URL check is a syntactic filter. It does not check where a link goes, look-alike or malicious domains, or a destination's reputation.
- Lengths are counted in characters as Firestore counts them, not as user-visible graphemes.
- The `avatar` is checked by prefix, character set and size only; it is not decoded or verified as a real image.
- There is no per-user limit on how many slugs one account may claim (slug squatting is possible) and no rate limiting in the rules.
- Slug ownership is first-come. `createdAt` on the claim is required and must equal `request.time` (D-1); this is unverified until the Emulator runs.
- The owner-only rule for drafts is not part of this file; the comment at the bottom of the file (`match /users/{uid}/{document=**} …`) is only an illustration. In the **supplied** existing rules the drafts are covered by `users/{userId}/identityProjects/{projectId}` (owner-only, no field validation); whether that matches the deployed rules is unverified.

### Client-side sanitisation (defence in depth, not a replacement)
The client re-sanitises everything it reads from the database before rendering (escapes text, keeps only valid `https` links without credentials, caps lengths, ignores unknown fields, drops a bad avatar, falls back to the default theme). This protects rendering from bad data. It is **not** a substitute for server-side validation and does not enforce who may write.

## Test coverage and what it does and does not prove
- `tests/e2e/cloud.test.js` (87 checks) runs the real page against an in-memory **simulated** Firebase (`tests/e2e/h3.js`) that enforces a hand-written JavaScript model of the rules (`tests/rules-model.js`). It shows that the client behaves correctly **if** the real rules match that model. It does not prove the real rules.
- `tests/rules-lint.test.js` is a **static text comparison** of `firestore.rules.proposed` with the model, plus direct checks of the model's own `slugs` create logic (D-1: missing, wrongly typed, client-supplied and server `createdAt`). It does not execute the rules and is not the Emulator; the model checks show only that the hand-written model matches the intended rule, not how Firebase behaves.
- **Real Emulator suite (new):** `emulator-tests/*.test.mjs` (347 tests) runs the merged rules in the actual Firestore Emulator (demo project `demo-tachinick`) through `@firebase/rules-unit-testing`, in the workflow `.github/workflows/phase3-firestore-emulator-tests.yml`. It covers the existing Phase 1/2 permissions, default deny, Phase 3 positive/negative cases and D-1 (`createdAt == request.time`, including inside batches). The simulated model/lint above and this real suite are different layers: only this one executes the rules.
- Not performed: deployment, real Firebase sign-in, real Firestore reads/writes against a real project, testing on real devices, and any check that the supplied rules equal the deployed rules.

## Blockers / honest status
1. Rules are proposed only; publishing will fail safely until rules are merged and deployed (the builder shows a "rules did not allow" message and nothing becomes public).
2. An Emulator run now exists for the rules (347/347). No real-Firebase run exists for any Phase 3 cloud behaviour (publish, unpublish, delete, status check, account save/load, public viewer), and the Phase 3 client build was not run against the Emulator.
3. The existing rules were not in the repository. A text-level review against the rules text supplied by the project owner found no wildcard grant and no overlap with `slugs`/`publicPages`, but (a) it is not verified that the supplied text equals the deployed rules, and (b) the same review found that the existing client's Phase 0–2 cloud-sync writes (user document fields, favourites) do not match the supplied `users`/`savedItems` validators. That mismatch is independent of Phase 3, is unverified in the Emulator, and was not changed.
4. Bengali text is not native-reviewed.
5. Before enabling publishing: confirm the supplied rules equal the deployed rules (the text was supplied and reviewed, but not verified against the deployment) → merge the two `match` blocks into the existing rules (do not replace the existing rules file) → (Emulator tests for owner / other user / anonymous / malformed links / orphan delete exist and pass (347/347)) → deploy to a staging project → test with two real accounts and real phones.

## Rollback
Phase 2 checkpoint: `docs/backup/index.phase2-final.html` (and the Phase 2 ZIPs). Restore by copying it over `public/index.html` (and `tachinick-pro*.html`). Phase 3 only adds new Firestore documents (`slugs/*`, `publicPages/*` and the two draft keys); deleting them removes all Phase 3 cloud data.
