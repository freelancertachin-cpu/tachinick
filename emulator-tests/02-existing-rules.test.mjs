// REAL-Emulator suite, part 2: EXISTING Phase 1/2 permissions must be preserved by the merged rules.
import { describe, it, before, after, beforeEach } from 'node:test';
import { setup, seed, D, F, assertSucceeds, assertFails, ADMIN_UID, rep, observe, outcome } from './lib.mjs';

let env, db;
before(async () => { ({ env, db } = await setup()); });
after(async () => { await env.cleanup(); });
beforeEach(async () => { await env.clearFirestore(); });
const ok = (p) => assertSucceeds(p), no = (p) => assertFails(p);
const prof = (o = {}) => ({ displayName: 'Alice', email: 'a@example.com', photoURL: 'https://example.com/a.png', createdAt: F.serverTimestamp(), updatedAt: F.serverTimestamp(), ...o });

describe('users/{userId}', () => {
  it('ALLOW: owner reads own profile', async () => { await seed(env, (d) => F.setDoc(D(d, 'users', 'alice'), { displayName: 'A' })); await ok(F.getDoc(D(db.alice, 'users', 'alice'))); });
  it('DENY: another user cannot read the profile', async () => { await seed(env, (d) => F.setDoc(D(d, 'users', 'alice'), { displayName: 'A' })); await no(F.getDoc(D(db.bob, 'users', 'alice'))); });
  it('DENY: unauthenticated cannot read the profile', async () => { await seed(env, (d) => F.setDoc(D(d, 'users', 'alice'), { displayName: 'A' })); await no(F.getDoc(D(db.anon, 'users', 'alice'))); });
  it('DENY: admin cannot read a user profile (admin is site-only)', async () => { await seed(env, (d) => F.setDoc(D(d, 'users', 'alice'), { displayName: 'A' })); await no(F.getDoc(D(db.admin, 'users', 'alice'))); });
  it('ALLOW: owner creates own profile with only the allowed keys', async () => { await ok(F.setDoc(D(db.alice, 'users', 'alice'), prof())); });
  it('ALLOW: owner creates an empty profile document', async () => { await ok(F.setDoc(D(db.alice, 'users', 'alice'), {})); });
  it('ALLOW: owner updates own profile', async () => { await seed(env, (d) => F.setDoc(D(d, 'users', 'alice'), { displayName: 'A' })); await ok(F.updateDoc(D(db.alice, 'users', 'alice'), { displayName: 'New name' })); });
  it('ALLOW: createdAt / updatedAt are not type-checked by the existing rules (any type)', async () => { await ok(F.setDoc(D(db.alice, 'users', 'alice'), { createdAt: 5, updatedAt: 'x' })); });
  it('DENY: profile with an extra key (role)', async () => { await no(F.setDoc(D(db.alice, 'users', 'alice'), prof({ role: 'admin' }))); });
  it('DENY: another user cannot create or update the profile', async () => { await no(F.setDoc(D(db.bob, 'users', 'alice'), prof())); await seed(env, (d) => F.setDoc(D(d, 'users', 'alice'), { displayName: 'A' })); await no(F.updateDoc(D(db.bob, 'users', 'alice'), { displayName: 'Evil' })); });
  it('DENY: unauthenticated cannot write a profile', async () => { await no(F.setDoc(D(db.anon, 'users', 'alice'), prof())); });
  it('ALLOW: displayName of 80 characters', async () => { await ok(F.setDoc(D(db.alice, 'users', 'alice'), { displayName: rep('a', 80) })); });
  it('DENY: displayName of 81 characters', async () => { await no(F.setDoc(D(db.alice, 'users', 'alice'), { displayName: rep('a', 81) })); });
  it('DENY: displayName that is not a string', async () => { await no(F.setDoc(D(db.alice, 'users', 'alice'), { displayName: 123 })); });
  it('ALLOW: email of 254 characters', async () => { await ok(F.setDoc(D(db.alice, 'users', 'alice'), { email: rep('e', 254) })); });
  it('DENY: email of 255 characters', async () => { await no(F.setDoc(D(db.alice, 'users', 'alice'), { email: rep('e', 255) })); });
  it('DENY: email that is not a string', async () => { await no(F.setDoc(D(db.alice, 'users', 'alice'), { email: true })); });
  it('ALLOW: photoURL of 2048 characters', async () => { await ok(F.setDoc(D(db.alice, 'users', 'alice'), { photoURL: rep('p', 2048) })); });
  it('DENY: photoURL of 2049 characters', async () => { await no(F.setDoc(D(db.alice, 'users', 'alice'), { photoURL: rep('p', 2049) })); });
  it('DENY: merge-set validates the RESULTING document (stored extra key + displayName merge)', async () => {
    await seed(env, (d) => F.setDoc(D(d, 'users', 'alice'), { displayName: 'A', provider: 'password' }));
    await no(F.setDoc(D(db.alice, 'users', 'alice'), { displayName: 'N' }, { merge: true }));
  });
  it('ALLOW: owner deletes own profile', async () => { await seed(env, (d) => F.setDoc(D(d, 'users', 'alice'), {})); await ok(F.deleteDoc(D(db.alice, 'users', 'alice'))); });
  it('DENY: another user cannot delete the profile', async () => { await seed(env, (d) => F.setDoc(D(d, 'users', 'alice'), {})); await no(F.deleteDoc(D(db.bob, 'users', 'alice'))); });
  it('DENY: listing the users collection', async () => { await seed(env, (d) => F.setDoc(D(d, 'users', 'alice'), {})); await no(F.getDocs(F.collection(db.alice, 'users'))); });
});

for (const col of ['savedItems', 'history']) {
  describe(`users/{userId}/${col}`, () => {
    const R = (db_, id = 'i1') => D(db_, 'users', 'alice', col, id);
    const base = (o = {}) => ({ type: 'handle', value: 'rahim', ...o });
    it('ALLOW: owner creates {type, value}', async () => { await ok(F.setDoc(R(db.alice), base())); });
    it('ALLOW: owner creates {type, value, label, createdAt}', async () => { await ok(F.setDoc(R(db.alice), base({ label: 'L', createdAt: F.serverTimestamp() }))); });
    it('ALLOW: createdAt of any type is accepted (not type-checked)', async () => { await ok(F.setDoc(R(db.alice), base({ createdAt: 12345 }))); });
    it('ALLOW: owner updates an existing item', async () => { await seed(env, (d) => F.setDoc(R(d), base())); await ok(F.setDoc(R(db.alice), base({ value: 'changed' }))); });
    it('ALLOW: owner reads one item and lists the own collection', async () => { await seed(env, (d) => F.setDoc(R(d), base())); await ok(F.getDoc(R(db.alice))); await ok(F.getDocs(F.collection(db.alice, 'users', 'alice', col))); });
    it('ALLOW: owner deletes an item', async () => { await seed(env, (d) => F.setDoc(R(d), base())); await ok(F.deleteDoc(R(db.alice))); });
    it('DENY: missing required "value"', async () => { await no(F.setDoc(R(db.alice), { type: 'handle' })); });
    it('DENY: missing required "type"', async () => { await no(F.setDoc(R(db.alice), { value: 'x' })); });
    it('DENY: extra key', async () => { await no(F.setDoc(R(db.alice), base({ extra: 1 }))); });
    it('ALLOW: type of 40 characters', async () => { await ok(F.setDoc(R(db.alice), base({ type: rep('t', 40) }))); });
    it('DENY: type of 41 characters', async () => { await no(F.setDoc(R(db.alice), base({ type: rep('t', 41) }))); });
    it('DENY: type that is not a string', async () => { await no(F.setDoc(R(db.alice), base({ type: 1 }))); });
    it('ALLOW: value of 2000 characters', async () => { await ok(F.setDoc(R(db.alice), base({ value: rep('v', 2000) }))); });
    it('DENY: value of 2001 characters', async () => { await no(F.setDoc(R(db.alice), base({ value: rep('v', 2001) }))); });
    it('DENY: value that is not a string', async () => { await no(F.setDoc(R(db.alice), base({ value: { a: 1 } }))); });
    it('ALLOW: label of 200 characters', async () => { await ok(F.setDoc(R(db.alice), base({ label: rep('l', 200) }))); });
    it('DENY: label of 201 characters', async () => { await no(F.setDoc(R(db.alice), base({ label: rep('l', 201) }))); });
    it('DENY: label that is not a string', async () => { await no(F.setDoc(R(db.alice), base({ label: 5 }))); });
    it('DENY: partial update that leaves a disallowed key in the merged result', async () => { await seed(env, (d) => F.setDoc(R(d), base())); await no(F.updateDoc(R(db.alice), { extra: 1 })); });
    it('DENY: another user cannot read, list, create, update or delete', async () => {
      await seed(env, (d) => F.setDoc(R(d), base()));
      await no(F.getDoc(R(db.bob))); await no(F.getDocs(F.collection(db.bob, 'users', 'alice', col)));
      await no(F.setDoc(R(db.bob, 'i2'), base())); await no(F.setDoc(R(db.bob), base({ value: 'x' }))); await no(F.deleteDoc(R(db.bob)));
    });
    it('DENY: unauthenticated cannot read or write', async () => { await seed(env, (d) => F.setDoc(R(d), base())); await no(F.getDoc(R(db.anon))); await no(F.setDoc(R(db.anon, 'i2'), base())); await no(F.deleteDoc(R(db.anon))); });
    it('DENY: admin has no access to a user\'s items', async () => { await seed(env, (d) => F.setDoc(R(d), base())); await no(F.getDoc(R(db.admin))); await no(F.setDoc(R(db.admin, 'i2'), base())); });
  });
}

describe('users/{userId}/identityProjects (+ versions): owner-only, no field validation', () => {
  const P = (db_, id = 'visiting-card') => D(db_, 'users', 'alice', 'identityProjects', id);
  const V = (db_, id = 'v1') => D(db_, 'users', 'alice', 'identityProjects', 'visiting-card', 'versions', id);
  it('ALLOW: owner creates, reads, updates and deletes a project of any shape', async () => {
    await ok(F.setDoc(P(db.alice), { anything: [1, { deep: true }], n: 5, s: 'x' })); await ok(F.getDoc(P(db.alice)));
    await ok(F.updateDoc(P(db.alice), { more: 'y' })); await ok(F.getDocs(F.collection(db.alice, 'users', 'alice', 'identityProjects'))); await ok(F.deleteDoc(P(db.alice)));
  });
  it('ALLOW: owner can write the two Phase 3 draft documents (visiting-card, link-in-bio)', async () => { await ok(F.setDoc(P(db.alice, 'visiting-card'), { v: 1, email: 'a@b.c' })); await ok(F.setDoc(P(db.alice, 'link-in-bio'), { v: 1, links: [{ t: 'x', u: 'https://a.b', on: false }] })); });
  it('ALLOW: owner creates, reads, updates and deletes a version', async () => { await ok(F.setDoc(V(db.alice), { a: 1 })); await ok(F.getDoc(V(db.alice))); await ok(F.updateDoc(V(db.alice), { a: 2 })); await ok(F.deleteDoc(V(db.alice))); });
  it('DENY: another user cannot read, write or delete a project', async () => { await seed(env, (d) => F.setDoc(P(d), { a: 1 })); await no(F.getDoc(P(db.bob))); await no(F.setDoc(P(db.bob), { a: 2 })); await no(F.updateDoc(P(db.bob), { a: 2 })); await no(F.deleteDoc(P(db.bob))); await no(F.setDoc(P(db.bob, 'link-in-bio'), { a: 1 })); });
  it('DENY: another user cannot read or write a version', async () => { await seed(env, (d) => F.setDoc(V(d), { a: 1 })); await no(F.getDoc(V(db.bob))); await no(F.setDoc(V(db.bob, 'v2'), { a: 1 })); });
  it('DENY: unauthenticated cannot read or write a project or version', async () => { await seed(env, (d) => F.setDoc(P(d), { a: 1 })); await no(F.getDoc(P(db.anon))); await no(F.setDoc(P(db.anon, 'x'), { a: 1 })); await no(F.getDoc(V(db.anon))); });
  it('DENY: admin has no access to a user\'s projects', async () => { await seed(env, (d) => F.setDoc(P(d), { a: 1 })); await no(F.getDoc(P(db.admin))); await no(F.setDoc(P(db.admin, 'x'), { a: 1 })); });
});

describe('site/{docId}: public read, admin-only write', () => {
  const S = (db_, id = 'settings') => D(db_, 'site', id);
  it('ALLOW: unauthenticated and signed-in users read a site document', async () => { await seed(env, (d) => F.setDoc(S(d), { t: 1 })); await ok(F.getDoc(S(db.anon))); await ok(F.getDoc(S(db.alice))); });
  it('ALLOW: anyone can list the site collection', async () => { await seed(env, (d) => F.setDoc(S(d), { t: 1 })); await ok(F.getDocs(F.collection(db.anon, 'site'))); });
  it('ALLOW: admin creates, updates and deletes a site document', async () => { await ok(F.setDoc(S(db.admin), { t: 1 })); await ok(F.updateDoc(S(db.admin), { t: 2 })); await ok(F.deleteDoc(S(db.admin))); });
  it('DENY: signed-in non-admin cannot create, update or delete', async () => { await no(F.setDoc(S(db.alice), { t: 1 })); await seed(env, (d) => F.setDoc(S(d), { t: 1 })); await no(F.updateDoc(S(db.alice), { t: 2 })); await no(F.deleteDoc(S(db.alice))); });
  it('DENY: unauthenticated cannot write', async () => { await no(F.setDoc(S(db.anon), { t: 1 })); });
  it('DENY: anonymous-provider user is not admin', async () => { await no(F.setDoc(S(db.anonProvider), { t: 1 })); });
  it('DENY: a document in a sub-collection of site is not covered (default deny), even for admin', async () => {
    await seed(env, (d) => F.setDoc(D(d, 'site', 'a', 'sub', 'b'), { t: 1 }));
    await no(F.getDoc(D(db.anon, 'site', 'a', 'sub', 'b'))); await no(F.setDoc(D(db.admin, 'site', 'a', 'sub', 'b'), { t: 2 }));
  });
});

describe('default deny: unmatched paths', () => {
  it('DENY: arbitrary top-level collection (read and write), for every identity', async () => {
    await seed(env, (d) => F.setDoc(D(d, 'foo', 'bar'), { x: 1 }));
    for (const who of ['anon', 'alice', 'bob', 'admin']) { await no(F.getDoc(D(db[who], 'foo', 'bar'))); await no(F.setDoc(D(db[who], 'foo', 'new'), { x: 1 })); }
  });
  it('DENY: unknown sub-collection under a user (owner and admin included)', async () => {
    await seed(env, (d) => F.setDoc(D(d, 'users', 'alice', 'unknown', 'x'), { x: 1 }));
    await no(F.getDoc(D(db.alice, 'users', 'alice', 'unknown', 'x'))); await no(F.setDoc(D(db.alice, 'users', 'alice', 'unknown', 'y'), { x: 1 })); await no(F.getDoc(D(db.admin, 'users', 'alice', 'unknown', 'x')));
  });
  it('DENY: a deeper path below identityProjects/versions', async () => { await no(F.setDoc(D(db.alice, 'users', 'alice', 'identityProjects', 'p', 'versions', 'v', 'deep', 'd'), { x: 1 })); });
  it('DENY: collection-group style paths and the root of other known names', async () => {
    for (const col of ['Users', 'sites', 'publicpages', 'slug', 'admin', 'config']) { await no(F.getDoc(D(db.alice, col, 'x'))); await no(F.setDoc(D(db.admin, col, 'x'), { x: 1 })); }
  });
});

describe('client contract (pre-existing mismatch E-3): the LEGACY (pre-fix) client payloads vs the EXISTING validators. These stay DENIED; the client was changed to conform (see 06-client-contract)', () => {
  it('DENY: ensureUserDoc payload {uid,email,displayName,provider,lastLoginAt,schema,createdAt}', async () => {
    await no(F.setDoc(D(db.alice, 'users', 'alice'), { uid: 'alice', email: 'a@b.c', displayName: 'A', provider: 'password', lastLoginAt: F.serverTimestamp(), schema: 1, createdAt: F.serverTimestamp() }, { merge: true }));
  });
  it('DENY: history sync payload {historyItems, historyUpdatedAt} merged into the user document', async () => { await no(F.setDoc(D(db.alice, 'users', 'alice'), { historyItems: [], historyUpdatedAt: 1 }, { merge: true })); });
  it('DENY: favourites payload {text, createdAtMs, updatedAt}', async () => { await no(F.setDoc(D(db.alice, 'users', 'alice', 'savedItems', 'f1'), { text: 'x', createdAtMs: 1, updatedAt: 1 })); });
  it('ALLOW: profile-name update {displayName} merged into a clean user document', async () => { await ok(F.setDoc(D(db.alice, 'users', 'alice'), { displayName: 'Name' }, { merge: true })); });
  it('ALLOW: identity card / brand kit / Phase 3 draft payloads (identityProjects is unvalidated)', async () => { await ok(F.setDoc(D(db.alice, 'users', 'alice', 'identityProjects', 'brand-kit'), { any: 'shape', updatedAt: Date.now() })); });
});
