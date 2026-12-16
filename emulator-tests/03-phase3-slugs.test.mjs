// REAL-Emulator suite, part 3: Phase 3 `slugs/{slug}` ownership claims, including approved decision D-1
// (createdAt is mandatory and must equal request.time, i.e. be a server timestamp).
import { describe, it, before, after, beforeEach } from 'node:test';
import { setup, seed, D, F, assertSucceeds, assertFails, claim, seedClaim, seedPage, rep, readRaw } from './lib.mjs';

let env, db;
before(async () => { ({ env, db } = await setup()); });
after(async () => { await env.cleanup(); });
beforeEach(async () => { await env.clearFirestore(); });
const ok = (p) => assertSucceeds(p), no = (p) => assertFails(p);
const SL = (db_, s = 'my-page') => D(db_, 'slugs', s);
const short = (s) => (s.length > 14 ? s.slice(0, 8) + '...(' + s.length + ' chars)' : s);

describe('claim creation (valid)', () => {
  it('ALLOW: signed-in user claims a valid slug with {uid, createdAt: serverTimestamp()}', async () => { await ok(F.setDoc(SL(db.alice), claim('alice'))); });
  it('ALLOW: the stored claim has exactly the keys uid and createdAt, and createdAt is a real timestamp', async () => {
    await ok(F.setDoc(SL(db.alice), claim('alice')));
    const d = await readRaw(env, 'slugs', 'my-page');
    if (Object.keys(d).sort().join() !== 'createdAt,uid' || typeof d.createdAt.toMillis !== 'function') throw new Error('unexpected stored claim ' + JSON.stringify(d));
  });
  it('ALLOW (documented limitation): a user signed in with the anonymous provider can claim a slug', async () => { await ok(F.setDoc(SL(db.anonProvider), claim('anon-provider-user'))); });
});

describe('D-1: createdAt is mandatory and must equal request.time', () => {
  it('DENY: createdAt missing', async () => { await no(F.setDoc(SL(db.alice), { uid: 'alice' })); });
  it('DENY: createdAt as an ISO string', async () => { await no(F.setDoc(SL(db.alice), claim('alice', { createdAt: new Date().toISOString() }))); });
  it('DENY: createdAt as a number', async () => { await no(F.setDoc(SL(db.alice), claim('alice', { createdAt: Date.now() }))); });
  it('DENY: createdAt as a boolean', async () => { await no(F.setDoc(SL(db.alice), claim('alice', { createdAt: true }))); });
  it('DENY: createdAt as null', async () => { await no(F.setDoc(SL(db.alice), claim('alice', { createdAt: null }))); });
  it('DENY: createdAt as a map', async () => { await no(F.setDoc(SL(db.alice), claim('alice', { createdAt: { seconds: 1, nanoseconds: 0 } }))); });
  it('DENY: createdAt as a client Timestamp (Timestamp.now())', async () => { await no(F.setDoc(SL(db.alice), claim('alice', { createdAt: F.Timestamp.now() }))); });
  it('DENY: createdAt as a client Date', async () => { await no(F.setDoc(SL(db.alice), claim('alice', { createdAt: new Date() }))); });
  it('DENY: createdAt as a back-dated Timestamp (epoch)', async () => { await no(F.setDoc(SL(db.alice), claim('alice', { createdAt: F.Timestamp.fromMillis(0) }))); });
  it('DENY: createdAt as a future Timestamp', async () => { await no(F.setDoc(SL(db.alice), claim('alice', { createdAt: F.Timestamp.fromMillis(Date.now() + 86400000) }))); });
  it('ALLOW: createdAt: serverTimestamp()', async () => { await ok(F.setDoc(SL(db.alice), claim('alice'))); });
  it('DENY: createdAt present but uid missing', async () => { await no(F.setDoc(SL(db.alice), { createdAt: F.serverTimestamp() })); });
  it('DENY: empty claim document', async () => { await no(F.setDoc(SL(db.alice), {})); });
  it('DENY: an existing claim cannot be refreshed with a new server timestamp (update is denied)', async () => { await seedClaim(env, 'my-page', 'alice'); await no(F.updateDoc(SL(db.alice), { createdAt: F.serverTimestamp() })); });
});

describe('uid and document shape', () => {
  it('DENY: uid of another user', async () => { await no(F.setDoc(SL(db.alice), claim('bob'))); });
  it('DENY: uid that is not a string', async () => { await no(F.setDoc(SL(db.alice), claim(123))); });
  it('DENY: uid null', async () => { await no(F.setDoc(SL(db.alice), claim(null))); });
  it('DENY: uid replaced by another key', async () => { await no(F.setDoc(SL(db.alice), { createdAt: F.serverTimestamp(), owner: 'alice' })); });
  it('DENY: extra field (email)', async () => { await no(F.setDoc(SL(db.alice), claim('alice', { email: 'a@b.c' }))); });
  it('DENY: extra field (page)', async () => { await no(F.setDoc(SL(db.alice), claim('alice', { page: {} }))); });
  it('DENY: unauthenticated user cannot claim', async () => { await no(F.setDoc(SL(db.anon), claim('alice'))); await no(F.setDoc(SL(db.anon), claim(null))); });
});

describe('slug format (each with an otherwise valid claim)', () => {
  const good = ['abc', 'a1b', 'a-b-c', 'rahim-khan', '123', rep('a', 30), 'a' + rep('b', 28) + '1', 'tachin-2026'];
  for (const s of good) it(`ALLOW: valid slug "${short(s)}"`, async () => { await ok(F.setDoc(SL(db.alice, s), claim('alice'))); });
  const bad = [
    ['ab', 'only 2 characters'], ['a', '1 character'], [rep('a', 31), '31 characters'], [rep('a', 64), '64 characters'],
    ['My-Page', 'uppercase'], ['ABC', 'all uppercase'], ['my_page', 'underscore'], ['my.page', 'dot'], ['my page', 'space'], ['my+page', 'plus'],
    ['রহিম-খান', 'Bengali letters'], ['café-page', 'accented letter'],
    ['a--b', 'double hyphen'], ['abc--def', 'double hyphen inside'], ['-abc', 'leading hyphen'], ['abc-', 'trailing hyphen'], ['---', 'only hyphens'],
  ];
  for (const [s, why] of bad) it(`DENY: invalid slug (${why}): "${short(s)}"`, async () => { await no(F.setDoc(SL(db.alice, s), claim('alice'))); });
  const reserved = ['admin', 'api', 'settings', 'login', 'studio', 'u', 'help', 'about', 'privacy', 'terms', 'developer', 'projects'];
  for (const s of reserved) it(`DENY: reserved slug "${s}"`, async () => { await no(F.setDoc(SL(db.alice, s), claim('alice'))); });
  it('ALLOW: names that merely contain or extend a reserved word are not reserved (e.g. admin1, my-admin, apis)', async () => { for (const s of ['admin1', 'my-admin', 'apis', 'helpdesk']) await ok(F.setDoc(SL(db.alice, s), claim('alice'))); });
});

describe('ownership: nobody else can claim, change, read or list', () => {
  it('DENY: another user cannot claim a slug that is already claimed', async () => { await seedClaim(env, 'my-page', 'alice'); await no(F.setDoc(SL(db.bob), claim('bob'))); });
  it('DENY: the owner cannot re-create an existing claim (it would be an update)', async () => { await seedClaim(env, 'my-page', 'alice'); await no(F.setDoc(SL(db.alice), claim('alice'))); });
  it('DENY: any update of a claim (owner, other user, admin)', async () => {
    await seedClaim(env, 'my-page', 'alice');
    await no(F.updateDoc(SL(db.alice), { uid: 'alice' })); await no(F.updateDoc(SL(db.bob), { uid: 'bob' })); await no(F.updateDoc(SL(db.admin), { uid: 'admin' }));
    await no(F.setDoc(SL(db.bob), claim('bob'), { merge: true }));
  });
  it('DENY: claim ownership cannot be transferred (uid change)', async () => { await seedClaim(env, 'my-page', 'alice'); await no(F.updateDoc(SL(db.alice), { uid: 'bob' })); });
  it('DENY: get of a claim by owner, other user, anonymous and admin', async () => { await seedClaim(env, 'my-page', 'alice'); for (const w of ['alice', 'bob', 'anon', 'admin']) await no(F.getDoc(SL(db[w]))); });
  it('DENY: list / query of slugs by everyone', async () => {
    await seedClaim(env, 'my-page', 'alice');
    for (const w of ['alice', 'bob', 'anon', 'admin']) { await no(F.getDocs(F.collection(db[w], 'slugs'))); await no(F.getDocs(F.query(F.collection(db[w], 'slugs'), F.where('uid', '==', 'alice')))); }
  });
});

describe('claim deletion', () => {
  it('ALLOW: owner deletes a claim that has no public page', async () => { await seedClaim(env, 'my-page', 'alice'); await ok(F.deleteDoc(SL(db.alice))); });
  it('DENY: owner cannot delete the claim while its public page exists (no orphan page)', async () => { await seedClaim(env, 'my-page', 'alice'); await seedPage(env, 'my-page'); await no(F.deleteDoc(SL(db.alice))); });
  it('ALLOW: owner deletes the claim after the public page is gone', async () => {
    await seedClaim(env, 'my-page', 'alice'); await seedPage(env, 'my-page');
    await ok(F.deleteDoc(D(db.alice, 'publicPages', 'my-page'))); await ok(F.deleteDoc(SL(db.alice)));
  });
  it('ALLOW: batch deleting the page and the claim together (existsAfter sees the page gone)', async () => {
    await seedClaim(env, 'my-page', 'alice'); await seedPage(env, 'my-page');
    const b = F.writeBatch(db.alice); b.delete(D(db.alice, 'publicPages', 'my-page')); b.delete(SL(db.alice)); await ok(b.commit());
    if ((await readRaw(env, 'slugs', 'my-page')) !== null || (await readRaw(env, 'publicPages', 'my-page')) !== null) throw new Error('documents still exist after batch delete');
  });
  it('ALLOW: batch order does not matter (claim delete listed before the page delete)', async () => {
    await seedClaim(env, 'my-page', 'alice'); await seedPage(env, 'my-page');
    const b = F.writeBatch(db.alice); b.delete(SL(db.alice)); b.delete(D(db.alice, 'publicPages', 'my-page')); await ok(b.commit());
  });
  it('DENY: batch deleting only the claim while the page stays', async () => {
    await seedClaim(env, 'my-page', 'alice'); await seedPage(env, 'my-page');
    const b = F.writeBatch(db.alice); b.delete(SL(db.alice)); await no(b.commit());
    if ((await readRaw(env, 'slugs', 'my-page')) === null) throw new Error('claim was deleted although the batch was denied');
  });
  it('DENY: another user cannot delete a claim', async () => { await seedClaim(env, 'my-page', 'alice'); await no(F.deleteDoc(SL(db.bob))); await no(F.deleteDoc(SL(db.admin))); });
  it('DENY: unauthenticated cannot delete a claim', async () => { await seedClaim(env, 'my-page', 'alice'); await no(F.deleteDoc(SL(db.anon))); });
  it('DENY: deleting a claim that does not exist', async () => { await no(F.deleteDoc(SL(db.alice))); });
  it('ALLOW: a released slug can be claimed by another user', async () => { await seedClaim(env, 'my-page', 'alice'); await ok(F.deleteDoc(SL(db.alice))); await ok(F.setDoc(SL(db.bob), claim('bob'))); });
});
