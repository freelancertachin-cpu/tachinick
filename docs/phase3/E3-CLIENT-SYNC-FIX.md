# E-3: client sync vs Firestore Rules — what was wrong, what changed

Rules are unchanged by this fix. The client was changed to conform to the EXISTING validators.

| Area | Before (denied by the rules) | Now (accepted; replayed in the real Emulator) |
|---|---|---|
| `users/{uid}` via `ensureUserDoc` | wrote `uid`, `provider`, `lastLoginAt`, `schema`, possibly `null` email/name | writes only `displayName` (≤80), `email` (≤254, never null), `createdAt`, `updatedAt`. Existing values are not overwritten; nothing is written when nothing changed. A failure of this write no longer blocks syncing. |
| History | `historyItems` array inside `users/{uid}` (key not allowed) | one document per entry in `users/{uid}/history/{id}`: `{type:'history', value, createdAt}` |
| Saved items / favourites | `{text, createdAtMs, ...}` | `users/{uid}/savedItems/{id}`: `{type:'favorite', value, createdAt}` (`createdAt` is a timestamp that keeps list order) |
| Identity projects / versions | already compatible (no field validation) | unchanged |

Backward compatibility: documents already stored in the old shape (`text`, `createdAtMs`) are still READ and shown, never rewritten or deleted by the new code unless the user removes the item. Old `historyItems` data inside a user document (impossible under the existing rules, possible only if different rules were once deployed) is not imported and is not deleted. Local data (localStorage) is unchanged, so no user data is lost.

Tests: `tests/e2e/sync-record.test.js` (real page, SIMULATED SDK) records the writes; `emulator-tests/06-client-contract.test.mjs` replays them against the REAL Emulator.
