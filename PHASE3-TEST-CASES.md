# PHASE3-TEST-CASES.md

**Type: REAL Firestore Emulator tests** (`emulator-tests/*.test.mjs`, run by `firebase emulators:exec` on the demo project `demo-tachinick`). Not simulation. The rules under test are `firestore.merged.rules.proposed`; they are **not deployed** and **not claimed production-ready**.

This list is generated from the spec output of GitHub Actions run 50449383724 (commit `97b0c0e`). Every line is one executed test that passed. ALLOW/DENY states the expected outcome.

Other layers (different from this list): `tests/e2e/*.test.js` browser tests use a SIMULATED Firebase; `tests/rules-model.js` and `tests/rules-lint.test.js` (36 checks) are static/simulated. Neither is counted here.

## 01-rules-integrity — 7 tests

### rules text under test (7)
1. the Firestore Emulator accepts (compiles) the complete merged rules
2. merged rules file is exactly the approved 228-line proposal (md5)
3. removing the Phase 3 block gives the existing 167-line ruleset byte-for-byte
4. test helper self-check: readRaw returns the stored document, and null for a missing one (regression for the first CI run)
5. the admin helper is unchanged (single hard-coded UID, once)
6. default deny is the last match and still "if false"
7. the only wildcard match is the default deny; no "if true" other than site read and publicPages get

## 02-existing-rules (Phase 1/2, default deny, legacy-payload DENY cases) — 90 tests

### users/{userId} (23)
1. ALLOW: owner reads own profile
2. DENY: another user cannot read the profile
3. DENY: unauthenticated cannot read the profile
4. DENY: admin cannot read a user profile (admin is site-only)
5. ALLOW: owner creates own profile with only the allowed keys
6. ALLOW: owner creates an empty profile document
7. ALLOW: owner updates own profile
8. ALLOW: createdAt / updatedAt are not type-checked by the existing rules (any type)
9. DENY: profile with an extra key (role)
10. DENY: another user cannot create or update the profile
11. DENY: unauthenticated cannot write a profile
12. ALLOW: displayName of 80 characters
13. DENY: displayName of 81 characters
14. DENY: displayName that is not a string
15. ALLOW: email of 254 characters
16. DENY: email of 255 characters
17. DENY: email that is not a string
18. ALLOW: photoURL of 2048 characters
19. DENY: photoURL of 2049 characters
20. DENY: merge-set validates the RESULTING document (stored extra key + displayName merge)
21. ALLOW: owner deletes own profile
22. DENY: another user cannot delete the profile
23. DENY: listing the users collection

### users/{userId}/savedItems (22)
1. ALLOW: owner creates {type, value}
2. ALLOW: owner creates {type, value, label, createdAt}
3. ALLOW: createdAt of any type is accepted (not type-checked)
4. ALLOW: owner updates an existing item
5. ALLOW: owner reads one item and lists the own collection
6. ALLOW: owner deletes an item
7. DENY: missing required "value"
8. DENY: missing required "type"
9. DENY: extra key
10. ALLOW: type of 40 characters
11. DENY: type of 41 characters
12. DENY: type that is not a string
13. ALLOW: value of 2000 characters
14. DENY: value of 2001 characters
15. DENY: value that is not a string
16. ALLOW: label of 200 characters
17. DENY: label of 201 characters
18. DENY: label that is not a string
19. DENY: partial update that leaves a disallowed key in the merged result
20. DENY: another user cannot read, list, create, update or delete
21. DENY: unauthenticated cannot read or write
22. DENY: admin has no access to a user's items

### users/{userId}/history (22)
1. ALLOW: owner creates {type, value}
2. ALLOW: owner creates {type, value, label, createdAt}
3. ALLOW: createdAt of any type is accepted (not type-checked)
4. ALLOW: owner updates an existing item
5. ALLOW: owner reads one item and lists the own collection
6. ALLOW: owner deletes an item
7. DENY: missing required "value"
8. DENY: missing required "type"
9. DENY: extra key
10. ALLOW: type of 40 characters
11. DENY: type of 41 characters
12. DENY: type that is not a string
13. ALLOW: value of 2000 characters
14. DENY: value of 2001 characters
15. DENY: value that is not a string
16. ALLOW: label of 200 characters
17. DENY: label of 201 characters
18. DENY: label that is not a string
19. DENY: partial update that leaves a disallowed key in the merged result
20. DENY: another user cannot read, list, create, update or delete
21. DENY: unauthenticated cannot read or write
22. DENY: admin has no access to a user's items

### users/{userId}/identityProjects (+ versions): owner-only, no field validation (7)
1. ALLOW: owner creates, reads, updates and deletes a project of any shape
2. ALLOW: owner can write the two Phase 3 draft documents (visiting-card, link-in-bio)
3. ALLOW: owner creates, reads, updates and deletes a version
4. DENY: another user cannot read, write or delete a project
5. DENY: another user cannot read or write a version
6. DENY: unauthenticated cannot read or write a project or version
7. DENY: admin has no access to a user's projects

### site/{docId}: public read, admin-only write (7)
1. ALLOW: unauthenticated and signed-in users read a site document
2. ALLOW: anyone can list the site collection
3. ALLOW: admin creates, updates and deletes a site document
4. DENY: signed-in non-admin cannot create, update or delete
5. DENY: unauthenticated cannot write
6. DENY: anonymous-provider user is not admin
7. DENY: a document in a sub-collection of site is not covered (default deny), even for admin

### default deny: unmatched paths (4)
1. DENY: arbitrary top-level collection (read and write), for every identity
2. DENY: unknown sub-collection under a user (owner and admin included)
3. DENY: a deeper path below identityProjects/versions
4. DENY: collection-group style paths and the root of other known names

### client contract (pre-existing mismatch E-3): the LEGACY (pre-fix) client payloads vs the EXISTING validators. These stay DENIED; the client was changed to conform (see 06-client-contract) (5)
1. DENY: ensureUserDoc payload {uid,email,displayName,provider,lastLoginAt,schema,createdAt}
2. DENY: history sync payload {historyItems, historyUpdatedAt} merged into the user document
3. DENY: favourites payload {text, createdAtMs, updatedAt}
4. ALLOW: profile-name update {displayName} merged into a clean user document
5. ALLOW: identity card / brand kit / Phase 3 draft payloads (identityProjects is unvalidated)

## 03-phase3-slugs (incl. D-1) — 78 tests

### claim creation (valid) (3)
1. ALLOW: signed-in user claims a valid slug with {uid, createdAt: serverTimestamp()}
2. ALLOW: the stored claim has exactly the keys uid and createdAt, and createdAt is a real timestamp
3. ALLOW (documented limitation): a user signed in with the anonymous provider can claim a slug

### D-1: createdAt is mandatory and must equal request.time (14)
1. DENY: createdAt missing
2. DENY: createdAt as an ISO string
3. DENY: createdAt as a number
4. DENY: createdAt as a boolean
5. DENY: createdAt as null
6. DENY: createdAt as a map
7. DENY: createdAt as a client Timestamp (Timestamp.now())
8. DENY: createdAt as a client Date
9. DENY: createdAt as a back-dated Timestamp (epoch)
10. DENY: createdAt as a future Timestamp
11. ALLOW: createdAt: serverTimestamp()
12. DENY: createdAt present but uid missing
13. DENY: empty claim document
14. DENY: an existing claim cannot be refreshed with a new server timestamp (update is denied)

### uid and document shape (7)
1. DENY: uid of another user
2. DENY: uid that is not a string
3. DENY: uid null
4. DENY: uid replaced by another key
5. DENY: extra field (email)
6. DENY: extra field (page)
7. DENY: unauthenticated user cannot claim

### slug format (each with an otherwise valid claim) (38)
1. ALLOW: valid slug "abc"
2. ALLOW: valid slug "a1b"
3. ALLOW: valid slug "a-b-c"
4. ALLOW: valid slug "rahim-khan"
5. ALLOW: valid slug "123"
6. ALLOW: valid slug "aaaaaaaa...(30 chars)"
7. ALLOW: valid slug "abbbbbbb...(30 chars)"
8. ALLOW: valid slug "tachin-2026"
9. DENY: invalid slug (only 2 characters): "ab"
10. DENY: invalid slug (1 character): "a"
11. DENY: invalid slug (31 characters): "aaaaaaaa...(31 chars)"
12. DENY: invalid slug (64 characters): "aaaaaaaa...(64 chars)"
13. DENY: invalid slug (uppercase): "My-Page"
14. DENY: invalid slug (all uppercase): "ABC"
15. DENY: invalid slug (underscore): "my_page"
16. DENY: invalid slug (dot): "my.page"
17. DENY: invalid slug (space): "my page"
18. DENY: invalid slug (plus): "my+page"
19. DENY: invalid slug (Bengali letters): "রহিম-খান"
20. DENY: invalid slug (accented letter): "café-page"
21. DENY: invalid slug (double hyphen): "a--b"
22. DENY: invalid slug (double hyphen inside): "abc--def"
23. DENY: invalid slug (leading hyphen): "-abc"
24. DENY: invalid slug (trailing hyphen): "abc-"
25. DENY: invalid slug (only hyphens): "---"
26. DENY: reserved slug "admin"
27. DENY: reserved slug "api"
28. DENY: reserved slug "settings"
29. DENY: reserved slug "login"
30. DENY: reserved slug "studio"
31. DENY: reserved slug "u"
32. DENY: reserved slug "help"
33. DENY: reserved slug "about"
34. DENY: reserved slug "privacy"
35. DENY: reserved slug "terms"
36. DENY: reserved slug "developer"
37. DENY: reserved slug "projects"
38. ALLOW: names that merely contain or extend a reserved word are not reserved (e.g. admin1, my-admin, apis)

### ownership: nobody else can claim, change, read or list (6)
1. DENY: another user cannot claim a slug that is already claimed
2. DENY: the owner cannot re-create an existing claim (it would be an update)
3. DENY: any update of a claim (owner, other user, admin)
4. DENY: claim ownership cannot be transferred (uid change)
5. DENY: get of a claim by owner, other user, anonymous and admin
6. DENY: list / query of slugs by everyone

### claim deletion (10)
1. ALLOW: owner deletes a claim that has no public page
2. DENY: owner cannot delete the claim while its public page exists (no orphan page)
3. ALLOW: owner deletes the claim after the public page is gone
4. ALLOW: batch deleting the page and the claim together (existsAfter sees the page gone)
5. ALLOW: batch order does not matter (claim delete listed before the page delete)
6. DENY: batch deleting only the claim while the page stays
7. DENY: another user cannot delete a claim
8. DENY: unauthenticated cannot delete a claim
9. DENY: deleting a claim that does not exist
10. ALLOW: a released slug can be claimed by another user

## 04-phase3-publicpages — 142 tests

### reading (5)
1. ALLOW: unauthenticated user reads one page by exact slug
2. ALLOW: signed-in users and admin read one page
3. ALLOW: reading a page that does not exist returns an empty snapshot (no error)
4. DENY: listing the publicPages collection (everyone)
5. DENY: querying publicPages (where / limit) is a list and is denied

### who may write (23)
1. DENY: create without any slug claim (getAfter on a missing claim)
2. ALLOW: owner creates the page when the claim already exists
3. ALLOW: publish batch - claim and page in one batch (getAfter sees the claim)
4. ALLOW: publish batch with the page listed before the claim
5. DENY: publish batch where the claim is for another uid (getAfter uid mismatch)
6. DENY + ATOMIC: publish batch with a valid claim and an invalid page writes NOTHING
7. DENY + ATOMIC: publish batch with an invalid claim (no createdAt) and a valid page writes NOTHING
8. DENY: user writes a page for a slug claimed by another user
9. DENY: unauthenticated user cannot write, even with a valid page and an existing claim
10. DENY: admin cannot write a page for another user's claim (no admin override)
11. ALLOW: admin can publish its own slug like any signed-in user
12. DENY: invalid slug id in the path (uppercase) even if a claim was seeded
13. DENY: reserved slug id in the path even if a claim was seeded
14. ALLOW: owner updates (republishes) with a fresh server timestamp
15. ALLOW: partial update that also sends publishedAt: serverTimestamp()
16. DENY: partial update that leaves the old stored publishedAt (not request.time)
17. DENY: another user overwrites or updates the page
18. DENY: owner cannot move the page to a slug they do not own
19. ALLOW: owner deletes the page (claim exists)
20. ALLOW: owner deleting a page that does not exist is a harmless no-op (claim exists)
21. DENY: another user, admin and unauthenticated cannot delete the page
22. DENY: delete when the claim document is missing (get on a missing claim)
23. ALLOW: the page stays unreadable-as-list but readable-by-id after republish

### page structure (41)
1. ALLOW: the minimal valid page
2. DENY: extra key "email"
3. DENY: extra key "uid"
4. DENY: extra key "on"
5. DENY: extra key "phone"
6. DENY: extra key "secret"
7. DENY: required key "v" missing
8. DENY: required key "slug" missing
9. DENY: required key "name" missing
10. DENY: required key "bio" missing
11. DENY: required key "avatar" missing
12. DENY: required key "theme" missing
13. DENY: required key "links" missing
14. DENY: required key "publishedAt" missing
15. DENY: v = 2
16. DENY: v as the string "1"
17. DENY: slug field different from the document id
18. ALLOW: name of 1 character
19. ALLOW: name of 160 characters
20. DENY: empty name
21. DENY: name of 161 characters
22. DENY: name that is not a string
23. ALLOW: empty bio
24. ALLOW: bio of 640 characters
25. DENY: bio of 641 characters
26. DENY: bio that is not a string
27. ALLOW: theme "blue"
28. ALLOW: theme "light"
29. ALLOW: theme "dark"
30. ALLOW: theme "soft"
31. DENY: theme "neon"
32. DENY: theme "Dark"
33. DENY: theme "BLUE"
34. DENY: theme ""
35. DENY: theme "<b>"
36. DENY: theme that is not a string
37. DENY: publishedAt as a client Timestamp (Timestamp.now())
38. DENY: publishedAt as a client Date
39. DENY: publishedAt as a string
40. DENY: publishedAt as null
41. DENY: publishedAt as a past Timestamp

### avatar (21)
1. ALLOW: empty avatar
2. ALLOW: valid png data URL
3. ALLOW: valid jpeg data URL
4. ALLOW: valid webp data URL
5. DENY: avatar (javascript: URL)
6. DENY: avatar (text/html data URL)
7. DENY: avatar (svg data URL)
8. DENY: avatar (gif data URL)
9. DENY: avatar (http image URL)
10. DENY: avatar (https image URL)
11. DENY: avatar (empty payload)
12. DENY: avatar (whitespace in payload)
13. DENY: avatar (newline in payload)
14. DENY: avatar (not base64 marker)
15. DENY: avatar (uppercase scheme)
16. DENY: avatar (leading space)
17. DENY: avatar (trailing space)
18. DENY: avatar that is not a string
19. DENY: avatar of 60,001 characters
20. ALLOW: a modest avatar of about 20,000 characters
21. RECORD (no assertion): an avatar of exactly 60,000 valid characters

### links container (11)
1. ALLOW: empty links list
2. ALLOW: one link
3. ALLOW: 12 valid links (maximum)
4. ALLOW: 12 maximal links (40-character titles, 2048-character URLs) - expression-limit and size check
5. DENY: 13 links
6. DENY: 13 links where the 13th is the only invalid one and is not checked by index
7. DENY: links is a map
8. DENY: links is a string
9. DENY: links is null
10. DENY: links is a number
11. DENY: links is a boolean

### per-link validation at EVERY index 0..11 (one bad link, all other links valid) (41)
1. ALLOW: a valid link at index 0 of 12
2. DENY: every bad link variety at index 0 (39 varieties)
3. ALLOW: a valid link at index 1 of 12
4. DENY: every bad link variety at index 1 (39 varieties)
5. ALLOW: a valid link at index 2 of 12
6. DENY: every bad link variety at index 2 (39 varieties)
7. ALLOW: a valid link at index 3 of 12
8. DENY: every bad link variety at index 3 (39 varieties)
9. ALLOW: a valid link at index 4 of 12
10. DENY: every bad link variety at index 4 (39 varieties)
11. ALLOW: a valid link at index 5 of 12
12. DENY: every bad link variety at index 5 (39 varieties)
13. ALLOW: a valid link at index 6 of 12
14. DENY: every bad link variety at index 6 (39 varieties)
15. ALLOW: a valid link at index 7 of 12
16. DENY: every bad link variety at index 7 (39 varieties)
17. ALLOW: a valid link at index 8 of 12
18. DENY: every bad link variety at index 8 (39 varieties)
19. ALLOW: a valid link at index 9 of 12
20. DENY: every bad link variety at index 9 (39 varieties)
21. ALLOW: a valid link at index 10 of 12
22. DENY: every bad link variety at index 10 (39 varieties)
23. ALLOW: a valid link at index 11 of 12
24. DENY: every bad link variety at index 11 (39 varieties)
25. ALLOW: a one-element list where that element is valid and the others are absent
26. ALLOW: link URL variety - plain https
27. ALLOW: link URL variety - two-letter host with dot
28. ALLOW: link URL variety - path
29. ALLOW: link URL variety - query
30. ALLOW: link URL variety - fragment
31. ALLOW: link URL variety - query without path
32. ALLOW: link URL variety - port
33. ALLOW: link URL variety - @ inside the path
34. ALLOW: link URL variety - @ inside the query
35. ALLOW: link URL variety - subdomain
36. ALLOW: link URL variety - punycode host (accepted: only syntax is checked)
37. ALLOW: link URL variety - IPv4 literal (accepted: only a dot is required - documented limitation)
38. ALLOW: link URL variety - private IPv4 (accepted - documented limitation)
39. ALLOW: title of exactly 1 and exactly 40 ASCII characters
40. RECORD (no assertion): a Bengali title of 40 vs 41 characters (units of size() for non-ASCII text)
41. RECORD (no assertion): a title of 40 emoji (4-byte characters)

## 05-phase3-lifecycle-coexistence — 19 tests

### lifecycle as the client performs it (one slug, in order) (6)
1. publish -> republish -> unpublish -> republish -> delete -> slug reusable by another user
2. DENY (known client bug F-12): a second device re-sets the claim it already owns (existing claim => update)
3. ALLOW (rename, F-13): after publishing under a new slug the old page can still be cleaned up by its owner
4. DENY (delete of a never-claimed slug, F-14): batch delete where the claim does not exist
5. ALLOW: one user can hold several slugs (no per-user cap in the rules - documented limitation)
6. ALLOW: publishing then reading as an anonymous visitor returns the stored page without private fields

### getAfter()/existsAfter() batch semantics (6)
1. ALLOW: page create succeeds only because the claim is created in the same batch (getAfter)
2. DENY: the same page write alone (no claim) is rejected
3. DENY: a batch that creates a claim for alice but a page for bob's slug fails as a whole
4. ALLOW: existsAfter - delete claim and page in one batch
5. DENY: existsAfter - delete claim while a batch re-writes the page
6. DENY: a batch that deletes the claim and creates the page afterwards is rejected (page would be orphaned)

### coexistence: Phase 3 additions do not widen or break existing permissions (7)
1. DENY: after Phase 3 writes, another user still cannot read or write the owner's private drafts
2. DENY: a batch mixing an own page publish with a write into another user's private tree fails as a whole
3. DENY: public pages and slugs do not open anything under users/** or site/**
4. DENY: admin has no special rights over slugs or pages (it is only a signed-in user there)
5. ALLOW: admin can still write site documents and cannot read user data after Phase 3 writes
6. DENY: pages and slugs cannot be written as sub-documents or under look-alike paths
7. ALLOW: existing owner-only collections still work for the same user after publishing

## 06-client-contract (the current client's real writes replayed) — 11 tests

### E-3: the current client's real writes are accepted by the existing validators (replayed unchanged) (11)
1. a non-empty recording of client writes exists and covers every collection
2. ALLOW: client write #1: set users/u1
3. ALLOW: client write #2: batch [set users/u1/savedItems/*, set users/u1/savedItems/*]
4. ALLOW: client write #3: batch [set users/u1/history/*, set users/u1/history/*, set users/u1/history/*]
5. ALLOW: client write #4: tx [set users/u1/identityProjects/*]
6. ALLOW: client write #5: tx [set users/u1/identityProjects/*]
7. ALLOW: client write #6: batch [del users/u1/savedItems/*]
8. ALLOW: client write #7: set users/u1
9. DENY (discrimination check): the recorded user-document write plus the legacy keys the old client sent is rejected
10. DENY (discrimination check): a recorded history entry with the old shape {text,createdAtMs} is rejected
11. DENY (discrimination check): historyItems inside the user document is still rejected

**Total: 347**
