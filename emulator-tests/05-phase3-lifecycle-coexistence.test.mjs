// REAL-Emulator suite, part 5: Phase 3 lifecycle (publish / republish / unpublish / delete), batch semantics of getAfter()/existsAfter(),
// and coexistence: Phase 3 additions must not widen or break existing permissions.
import { describe, it, before, after, beforeEach } from 'node:test';
import { setup, seed, D, F, assertSucceeds, assertFails, claim, validPage, seedClaim, seedPage, readRaw, ADMIN_UID } from './lib.mjs';

let env, db;
before(async () => { ({ env, db } = await setup()); });
after(async () => { await env.cleanup(); });
beforeEach(async () => { await env.clearFirestore(); });
const ok = (p) => assertSucceeds(p), no = (p) => assertFails(p);
const SL = (db_, s) => D(db_, 'slugs', s), PG = (db_, s) => D(db_, 'publicPages', s);
const publish = (who, uid, s, o = {}) => { const b = F.writeBatch(db[who]); b.set(SL(db[who], s), claim(uid)); b.set(PG(db[who], s), validPage(s, o)); return b.commit(); };

describe('lifecycle as the client performs it (one slug, in order)', () => {
  it('publish -> republish -> unpublish -> republish -> delete -> slug reusable by another user', async () => {
    await ok(publish('alice', 'alice', 'rahim-khan'));                                                          // publish: claim + page in one batch
    await ok(F.setDoc(PG(db.alice, 'rahim-khan'), validPage('rahim-khan', { name: 'Changed' })));               // republish (same device: page only)
    await ok(F.deleteDoc(PG(db.alice, 'rahim-khan')));                                                           // unpublish: page deleted, claim kept
    if ((await readRaw(env, 'slugs', 'rahim-khan')) === null) throw new Error('claim should still exist after unpublish');
    await no(publish('bob', 'bob', 'rahim-khan'));                                                               // the unpublished slug stays reserved
    await ok(F.setDoc(PG(db.alice, 'rahim-khan'), validPage('rahim-khan')));                                     // republish after unpublish
    const b = F.writeBatch(db.alice); b.delete(PG(db.alice, 'rahim-khan')); b.delete(SL(db.alice, 'rahim-khan')); await ok(b.commit()); // delete: page + claim
    await ok(publish('bob', 'bob', 'rahim-khan', { name: 'Bob' }));                                              // slug is free for bob
    await no(F.setDoc(PG(db.alice, 'rahim-khan'), validPage('rahim-khan', { name: 'Hijack' })));                 // alice no longer owns it
  });
  it('DENY (known client bug F-12): a second device re-sets the claim it already owns (existing claim => update)', async () => {
    await ok(publish('alice', 'alice', 'rahim-khan')); const b = F.writeBatch(db.alice); b.set(SL(db.alice, 'rahim-khan'), claim('alice')); b.set(PG(db.alice, 'rahim-khan'), validPage('rahim-khan')); await no(b.commit());
  });
  it('ALLOW (rename, F-13): after publishing under a new slug the old page can still be cleaned up by its owner', async () => {
    await ok(publish('alice', 'alice', 'old-name')); await ok(publish('alice', 'alice', 'new-name'));
    await ok(F.deleteDoc(PG(db.alice, 'old-name')));
  });
  it('DENY (delete of a never-claimed slug, F-14): batch delete where the claim does not exist', async () => {
    const b = F.writeBatch(db.alice); b.delete(PG(db.alice, 'never-claimed')); b.delete(SL(db.alice, 'never-claimed')); await no(b.commit());
  });
  it('ALLOW: one user can hold several slugs (no per-user cap in the rules - documented limitation)', async () => { for (const s of ['page-one', 'page-two', 'page-three', 'page-four']) await ok(publish('alice', 'alice', s)); });
  it('ALLOW: publishing then reading as an anonymous visitor returns the stored page without private fields', async () => {
    await ok(publish('alice', 'alice', 'rahim-khan')); const snap = await F.getDoc(PG(db.anon, 'rahim-khan')); const d = snap.data();
    if (!d || d.uid || d.email || Object.keys(d).sort().join() !== 'avatar,bio,links,name,publishedAt,slug,theme,v') throw new Error('unexpected public document ' + JSON.stringify(d));
  });
});

describe('getAfter()/existsAfter() batch semantics', () => {
  it('ALLOW: page create succeeds only because the claim is created in the same batch (getAfter)', async () => { await ok(publish('alice', 'alice', 'my-page')); });
  it('DENY: the same page write alone (no claim) is rejected', async () => { await no(F.setDoc(PG(db.alice, 'my-page'), validPage('my-page'))); });
  it('DENY: a batch that creates a claim for alice but a page for bob\'s slug fails as a whole', async () => {
    await seedClaim(env, 'bobs-page', 'bob'); const b = F.writeBatch(db.alice); b.set(SL(db.alice, 'alice-page'), claim('alice')); b.set(PG(db.alice, 'bobs-page'), validPage('bobs-page')); await no(b.commit());
    if ((await readRaw(env, 'slugs', 'alice-page')) !== null) throw new Error('first operation leaked although the batch was denied');
  });
  it('ALLOW: existsAfter - delete claim and page in one batch', async () => {
    await seedClaim(env, 'my-page', 'alice'); await seedPage(env, 'my-page'); const b = F.writeBatch(db.alice); b.delete(SL(db.alice, 'my-page')); b.delete(PG(db.alice, 'my-page')); await ok(b.commit());
  });
  it('DENY: existsAfter - delete claim while a batch re-writes the page', async () => {
    await seedClaim(env, 'my-page', 'alice'); await seedPage(env, 'my-page'); const b = F.writeBatch(db.alice); b.delete(SL(db.alice, 'my-page')); b.set(PG(db.alice, 'my-page'), validPage('my-page')); await no(b.commit());
  });
  it('DENY: a batch that deletes the claim and creates the page afterwards is rejected (page would be orphaned)', async () => {
    await seedClaim(env, 'my-page', 'alice'); const b = F.writeBatch(db.alice); b.delete(SL(db.alice, 'my-page')); b.set(PG(db.alice, 'my-page'), validPage('my-page')); await no(b.commit());
  });
});

describe('coexistence: Phase 3 additions do not widen or break existing permissions', () => {
  it('DENY: after Phase 3 writes, another user still cannot read or write the owner\'s private drafts', async () => {
    await ok(publish('alice', 'alice', 'my-page')); await ok(F.setDoc(D(db.alice, 'users', 'alice', 'identityProjects', 'link-in-bio'), { links: [{ t: 'x', u: 'https://a.b', on: false }], email: 'a@b.c' }));
    await no(F.getDoc(D(db.bob, 'users', 'alice', 'identityProjects', 'link-in-bio'))); await no(F.setDoc(D(db.bob, 'users', 'alice', 'identityProjects', 'link-in-bio'), { x: 1 })); await no(F.getDoc(D(db.anon, 'users', 'alice', 'identityProjects', 'link-in-bio')));
  });
  it('DENY: a batch mixing an own page publish with a write into another user\'s private tree fails as a whole', async () => {
    const b = F.writeBatch(db.alice); b.set(SL(db.alice, 'my-page'), claim('alice')); b.set(PG(db.alice, 'my-page'), validPage('my-page')); b.set(D(db.alice, 'users', 'bob', 'identityProjects', 'x'), { a: 1 }); await no(b.commit());
    if ((await readRaw(env, 'slugs', 'my-page')) !== null) throw new Error('earlier operations leaked');
  });
  it('DENY: public pages and slugs do not open anything under users/** or site/**', async () => {
    await ok(publish('alice', 'alice', 'my-page')); await no(F.getDoc(D(db.bob, 'users', 'alice'))); await no(F.setDoc(D(db.alice, 'site', 'settings'), { t: 1 }));
  });
  it('DENY: admin has no special rights over slugs or pages (it is only a signed-in user there)', async () => {
    await ok(publish('alice', 'alice', 'my-page'));
    await no(F.getDoc(SL(db.admin, 'my-page'))); await no(F.deleteDoc(SL(db.admin, 'my-page'))); await no(F.deleteDoc(PG(db.admin, 'my-page'))); await no(F.setDoc(PG(db.admin, 'my-page'), validPage('my-page', { name: 'Admin edit' }))); await no(F.updateDoc(SL(db.admin, 'my-page'), { uid: ADMIN_UID }));
    await ok(F.getDoc(PG(db.admin, 'my-page')));
  });
  it('ALLOW: admin can still write site documents and cannot read user data after Phase 3 writes', async () => {
    await ok(F.setDoc(D(db.admin, 'site', 'nav'), { t: 1 })); await ok(F.getDoc(D(db.anon, 'site', 'nav')));
    await seed(env, (d) => F.setDoc(D(d, 'users', 'alice'), { displayName: 'A' })); await no(F.getDoc(D(db.admin, 'users', 'alice')));
  });
  it('DENY: pages and slugs cannot be written as sub-documents or under look-alike paths', async () => {
    await no(F.setDoc(D(db.alice, 'publicPages', 'my-page', 'sub', 'x'), { a: 1 })); await no(F.setDoc(D(db.alice, 'slugs', 'my-page', 'sub', 'x'), { a: 1 })); await no(F.setDoc(D(db.alice, 'publicPage', 'my-page'), validPage('my-page'))); await no(F.setDoc(D(db.alice, 'Slugs', 'my-page'), claim('alice')));
  });
  it('ALLOW: existing owner-only collections still work for the same user after publishing', async () => {
    await ok(publish('alice', 'alice', 'my-page')); await ok(F.setDoc(D(db.alice, 'users', 'alice'), { displayName: 'A' })); await ok(F.setDoc(D(db.alice, 'users', 'alice', 'savedItems', 'i1'), { type: 't', value: 'v' })); await ok(F.setDoc(D(db.alice, 'users', 'alice', 'history', 'h1'), { type: 't', value: 'v' }));
  });
});
