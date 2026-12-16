// REAL-Emulator suite, part 4: Phase 3 `publicPages/{slug}` - read, list, write validation, per-link validation, ownership.
import { describe, it, before, after, beforeEach } from 'node:test';
import { setup, seed, D, F, assertSucceeds, assertFails, claim, validPage, without, seedClaim, seedPage, rep, PNG, JPG, WEBP, observe, outcome, readRaw } from './lib.mjs';

let env, db;
before(async () => { ({ env, db } = await setup()); });
after(async () => { await env.cleanup(); });
beforeEach(async () => { await env.clearFirestore(); });
const ok = (p) => assertSucceeds(p), no = (p) => assertFails(p);
const PG = (db_, s = 'my-page') => D(db_, 'publicPages', s);
const S = 'my-page';
const withClaim = async () => seedClaim(env, S, 'alice');
const write = (o, who = 'alice') => F.setDoc(PG(db[who]), validPage(S, o));
const link = (t = 'Site', u = 'https://example.com') => ({ t, u });

describe('reading', () => {
  it('ALLOW: unauthenticated user reads one page by exact slug', async () => { await seedPage(env, S); await ok(F.getDoc(PG(db.anon))); });
  it('ALLOW: signed-in users and admin read one page', async () => { await seedPage(env, S); for (const w of ['alice', 'bob', 'admin']) await ok(F.getDoc(PG(db[w]))); });
  it('ALLOW: reading a page that does not exist returns an empty snapshot (no error)', async () => { for (const w of ['anon', 'alice']) await ok(F.getDoc(PG(db[w], 'no-such-page'))); });
  it('DENY: listing the publicPages collection (everyone)', async () => { await seedPage(env, S); for (const w of ['anon', 'alice', 'bob', 'admin']) await no(F.getDocs(F.collection(db[w], 'publicPages'))); });
  it('DENY: querying publicPages (where / limit) is a list and is denied', async () => {
    await seedPage(env, S);
    await no(F.getDocs(F.query(F.collection(db.anon, 'publicPages'), F.where('slug', '==', S))));
    await no(F.getDocs(F.query(F.collection(db.anon, 'publicPages'), F.limit(1))));
    await no(F.getDocs(F.query(F.collection(db.alice, 'publicPages'), F.where(F.documentId(), '==', S))));
  });
});

describe('who may write', () => {
  it('DENY: create without any slug claim (getAfter on a missing claim)', async () => { await no(write({})); });
  it('ALLOW: owner creates the page when the claim already exists', async () => { await withClaim(); await ok(write({})); });
  it('ALLOW: publish batch - claim and page in one batch (getAfter sees the claim)', async () => {
    const b = F.writeBatch(db.alice); b.set(D(db.alice, 'slugs', S), claim('alice')); b.set(PG(db.alice), validPage(S)); await ok(b.commit());
    if ((await readRaw(env, 'publicPages', S)) === null || (await readRaw(env, 'slugs', S)) === null) throw new Error('batch did not write both documents');
  });
  it('ALLOW: publish batch with the page listed before the claim', async () => { const b = F.writeBatch(db.alice); b.set(PG(db.alice), validPage(S)); b.set(D(db.alice, 'slugs', S), claim('alice')); await ok(b.commit()); });
  it('DENY: publish batch where the claim is for another uid (getAfter uid mismatch)', async () => { const b = F.writeBatch(db.alice); b.set(D(db.alice, 'slugs', S), claim('bob')); b.set(PG(db.alice), validPage(S)); await no(b.commit()); });
  it('DENY + ATOMIC: publish batch with a valid claim and an invalid page writes NOTHING', async () => {
    const b = F.writeBatch(db.alice); b.set(D(db.alice, 'slugs', S), claim('alice')); b.set(PG(db.alice), validPage(S, { theme: 'neon' })); await no(b.commit());
    if ((await readRaw(env, 'slugs', S)) !== null) throw new Error('claim was written although the batch was denied');
  });
  it('DENY + ATOMIC: publish batch with an invalid claim (no createdAt) and a valid page writes NOTHING', async () => {
    const b = F.writeBatch(db.alice); b.set(D(db.alice, 'slugs', S), { uid: 'alice' }); b.set(PG(db.alice), validPage(S)); await no(b.commit());
    if ((await readRaw(env, 'publicPages', S)) !== null) throw new Error('page was written although the batch was denied');
  });
  it('DENY: user writes a page for a slug claimed by another user', async () => { await seedClaim(env, S, 'bob'); await no(write({}, 'alice')); });
  it('DENY: unauthenticated user cannot write, even with a valid page and an existing claim', async () => { await withClaim(); await no(write({}, 'anon')); });
  it('DENY: admin cannot write a page for another user\'s claim (no admin override)', async () => { await withClaim(); await no(write({}, 'admin')); });
  it('ALLOW: admin can publish its own slug like any signed-in user', async () => { await seedClaim(env, S, 'r4ZU5tYyJWSEAkHxNWkgyF6NyLl1'); await ok(write({}, 'admin')); });
  it('DENY: invalid slug id in the path (uppercase) even if a claim was seeded', async () => { await seedClaim(env, 'My-Page', 'alice'); await no(F.setDoc(PG(db.alice, 'My-Page'), validPage('My-Page'))); });
  it('DENY: reserved slug id in the path even if a claim was seeded', async () => { await seedClaim(env, 'admin', 'alice'); await no(F.setDoc(PG(db.alice, 'admin'), validPage('admin'))); });
  it('ALLOW: owner updates (republishes) with a fresh server timestamp', async () => { await withClaim(); await seedPage(env, S); await ok(write({ name: 'Changed' })); });
  it('ALLOW: partial update that also sends publishedAt: serverTimestamp()', async () => { await withClaim(); await seedPage(env, S); await ok(F.updateDoc(PG(db.alice), { name: 'Partial', publishedAt: F.serverTimestamp() })); });
  it('DENY: partial update that leaves the old stored publishedAt (not request.time)', async () => { await withClaim(); await seedPage(env, S); await no(F.updateDoc(PG(db.alice), { name: 'Partial' })); });
  it('DENY: another user overwrites or updates the page', async () => { await withClaim(); await seedPage(env, S); await no(write({ name: 'Evil' }, 'bob')); await no(F.updateDoc(PG(db.bob), { name: 'Evil', publishedAt: F.serverTimestamp() })); });
  it('DENY: owner cannot move the page to a slug they do not own', async () => { await withClaim(); await no(F.setDoc(PG(db.alice, 'other-slug'), validPage('other-slug'))); });
  it('ALLOW: owner deletes the page (claim exists)', async () => { await withClaim(); await seedPage(env, S); await ok(F.deleteDoc(PG(db.alice))); });
  it('ALLOW: owner deleting a page that does not exist is a harmless no-op (claim exists)', async () => { await withClaim(); await ok(F.deleteDoc(PG(db.alice))); });
  it('DENY: another user, admin and unauthenticated cannot delete the page', async () => { await withClaim(); await seedPage(env, S); for (const w of ['bob', 'admin', 'anon']) await no(F.deleteDoc(PG(db[w]))); });
  it('DENY: delete when the claim document is missing (get on a missing claim)', async () => { await seedPage(env, S); await no(F.deleteDoc(PG(db.alice))); });
  it('ALLOW: the page stays unreadable-as-list but readable-by-id after republish', async () => { await withClaim(); await write({}); await ok(F.getDoc(PG(db.anon))); await no(F.getDocs(F.collection(db.anon, 'publicPages'))); });
});

describe('page structure', () => {
  const KEYS = ['v', 'slug', 'name', 'bio', 'avatar', 'theme', 'links', 'publishedAt'];
  beforeEach(async () => { await withClaim(); });
  it('ALLOW: the minimal valid page', async () => { await ok(write({})); });
  for (const k of ['email', 'uid', 'on', 'phone', 'secret']) it(`DENY: extra key "${k}"`, async () => { await no(write({ [k]: 'x' })); });
  for (const k of KEYS) it(`DENY: required key "${k}" missing`, async () => { await no(F.setDoc(PG(db.alice), without(validPage(S), k))); });
  it('DENY: v = 2', async () => { await no(write({ v: 2 })); });
  it('DENY: v as the string "1"', async () => { await no(write({ v: '1' })); });
  it('DENY: slug field different from the document id', async () => { await no(write({ slug: 'other-slug' })); });
  it('ALLOW: name of 1 character', async () => { await ok(write({ name: 'A' })); });
  it('ALLOW: name of 160 characters', async () => { await ok(write({ name: rep('n', 160) })); });
  it('DENY: empty name', async () => { await no(write({ name: '' })); });
  it('DENY: name of 161 characters', async () => { await no(write({ name: rep('n', 161) })); });
  it('DENY: name that is not a string', async () => { await no(write({ name: 7 })); });
  it('ALLOW: empty bio', async () => { await ok(write({ bio: '' })); });
  it('ALLOW: bio of 640 characters', async () => { await ok(write({ bio: rep('b', 640) })); });
  it('DENY: bio of 641 characters', async () => { await no(write({ bio: rep('b', 641) })); });
  it('DENY: bio that is not a string', async () => { await no(write({ bio: null })); });
  for (const th of ['blue', 'light', 'dark', 'soft']) it(`ALLOW: theme "${th}"`, async () => { await ok(write({ theme: th })); });
  for (const th of ['neon', 'Dark', 'BLUE', '', '<b>']) it(`DENY: theme ${JSON.stringify(th)}`, async () => { await no(write({ theme: th })); });
  it('DENY: theme that is not a string', async () => { await no(write({ theme: 1 })); });
  it('DENY: publishedAt as a client Timestamp (Timestamp.now())', async () => { await no(write({ publishedAt: F.Timestamp.now() })); });
  it('DENY: publishedAt as a client Date', async () => { await no(write({ publishedAt: new Date() })); });
  it('DENY: publishedAt as a string', async () => { await no(write({ publishedAt: new Date().toISOString() })); });
  it('DENY: publishedAt as null', async () => { await no(write({ publishedAt: null })); });
  it('DENY: publishedAt as a past Timestamp', async () => { await no(write({ publishedAt: F.Timestamp.fromMillis(1000) })); });
});

describe('avatar', () => {
  beforeEach(async () => { await withClaim(); });
  it('ALLOW: empty avatar', async () => { await ok(write({ avatar: '' })); });
  for (const [n, v] of [['png', PNG], ['jpeg', JPG], ['webp', WEBP]]) it(`ALLOW: valid ${n} data URL`, async () => { await ok(write({ avatar: v })); });
  const bad = [
    ['javascript: URL', 'javascript:alert(1)'], ['text/html data URL', 'data:text/html;base64,PGI+'], ['svg data URL', 'data:image/svg+xml;base64,PHN2Zz4='], ['gif data URL', 'data:image/gif;base64,R0lGODlh'],
    ['http image URL', 'http://example.com/a.png'], ['https image URL', 'https://example.com/a.png'], ['empty payload', 'data:image/png;base64,'], ['whitespace in payload', 'data:image/png;base64,AA AA'],
    ['newline in payload', 'data:image/png;base64,AAAA\nBBBB'], ['not base64 marker', 'data:image/png,AAAA'], ['uppercase scheme', 'DATA:image/png;base64,AAAA'], ['leading space', ' ' + PNG], ['trailing space', PNG + ' '],
  ];
  for (const [why, v] of bad) it(`DENY: avatar (${why})`, async () => { await no(write({ avatar: v })); });
  it('DENY: avatar that is not a string', async () => { await no(write({ avatar: 5 })); await no(write({ avatar: null })); });
  it('DENY: avatar of 60,001 characters', async () => { await no(write({ avatar: 'data:image/png;base64,' + rep('A', 60001 - 'data:image/png;base64,'.length) })); });
  it('ALLOW: a modest avatar of about 20,000 characters', async () => { await ok(write({ avatar: 'data:image/png;base64,' + rep('A', 20000) })); });
  it('RECORD (no assertion): an avatar of exactly 60,000 valid characters', async () => { observe('avatar of exactly 60000 characters (valid format)', await outcome(write({ avatar: 'data:image/png;base64,' + rep('A', 60000 - 'data:image/png;base64,'.length) }))); });
});

describe('links container', () => {
  beforeEach(async () => { await withClaim(); });
  it('ALLOW: empty links list', async () => { await ok(write({ links: [] })); });
  it('ALLOW: one link', async () => { await ok(write({ links: [link()] })); });
  it('ALLOW: 12 valid links (maximum)', async () => { await ok(write({ links: Array.from({ length: 12 }, (_, i) => link('L' + i, 'https://example.com/' + i)) })); });
  it('ALLOW: 12 maximal links (40-character titles, 2048-character URLs) - expression-limit and size check', async () => { await ok(write({ links: Array.from({ length: 12 }, (_, i) => link(rep('t', 40), 'https://example.com/' + rep('x', 2048 - 'https://example.com/'.length))) })); });
  it('DENY: 13 links', async () => { await no(write({ links: Array.from({ length: 13 }, (_, i) => link('L' + i, 'https://example.com/' + i)) })); });
  it('DENY: 13 links where the 13th is the only invalid one and is not checked by index', async () => { const l = Array.from({ length: 12 }, () => link()); l.push({ t: '', u: 'javascript:1' }); await no(write({ links: l })); });
  for (const [why, v] of [['a map', { 0: link() }], ['a string', 'https://example.com'], ['null', null], ['a number', 3], ['a boolean', true]]) it(`DENY: links is ${why}`, async () => { await no(write({ links: v })); });
});

const GOOD = [
  ['plain https', 'https://example.com'], ['two-letter host with dot', 'https://a.b'], ['path', 'https://example.com/path/to/page'], ['query', 'https://example.com/p?q=1&r=2'], ['fragment', 'https://example.com/p#frag'],
  ['query without path', 'https://example.com?x=1'], ['port', 'https://example.com:8080/x'], ['@ inside the path', 'https://host.com/a@b'], ['@ inside the query', 'https://host.com?u=a@b'],
  ['subdomain', 'https://www.sub.example.co.uk/'], ['punycode host (accepted: only syntax is checked)', 'https://xn--e1afmkfd.xn--p1ai/'],
  ['IPv4 literal (accepted: only a dot is required - documented limitation)', 'https://127.0.0.1/'], ['private IPv4 (accepted - documented limitation)', 'https://192.168.0.1/x'],
];
const BAD_LINKS = [
  ['non-map: string', 'https://example.com'], ['non-map: number', 5], ['non-map: null', null], ['non-map: boolean', true],
  ['extra field on', { t: 'S', u: 'https://example.com', on: true }], ['extra field id', { t: 'S', u: 'https://example.com', id: '1' }], ['extra field icon', { t: 'S', u: 'https://example.com', icon: 'x' }],
  ['missing t', { u: 'https://example.com' }], ['missing u', { t: 'S' }], ['empty object', {}],
  ['empty title', { t: '', u: 'https://example.com' }], ['title of 41 characters', { t: rep('t', 41), u: 'https://example.com' }], ['title not a string', { t: 5, u: 'https://example.com' }], ['title null', { t: null, u: 'https://example.com' }],
  ['url not a string', { t: 'S', u: 5 }], ['url null', { t: 'S', u: null }], ['url of 2049 characters', { t: 'S', u: 'https://example.com/' + rep('x', 2049 - 'https://example.com/'.length) }],
  ['http scheme', { t: 'S', u: 'http://example.com' }], ['javascript scheme', { t: 'S', u: 'javascript:alert(1)' }], ['data scheme', { t: 'S', u: 'data:text/html,x' }], ['ftp scheme', { t: 'S', u: 'ftp://example.com' }],
  ['mailto scheme', { t: 'S', u: 'mailto:a@b.c' }], ['tel scheme', { t: 'S', u: 'tel:+8801' }], ['uppercase scheme', { t: 'S', u: 'HTTPS://example.com' }], ['protocol-relative', { t: 'S', u: '//example.com' }], ['no scheme', { t: 'S', u: 'example.com' }],
  ['credentials user:pass@', { t: 'S', u: 'https://u:p@host.com/' }], ['credentials user@', { t: 'S', u: 'https://user@host.com' }],
  ['space inside', { t: 'S', u: 'https://exa mple.com' }], ['space in path', { t: 'S', u: 'https://example.com/a b' }], ['tab inside', { t: 'S', u: 'https://example.com/a\tb' }], ['newline inside', { t: 'S', u: 'https://example.com/a\nb' }], ['trailing newline', { t: 'S', u: 'https://example.com/\n' }], ['leading space', { t: 'S', u: ' https://example.com' }],
  ['host without a dot', { t: 'S', u: 'https://localhost/' }], ['host without a dot, no path', { t: 'S', u: 'https://localhost' }], ['empty host', { t: 'S', u: 'https://' }], ['host ending with a dot', { t: 'S', u: 'https://localhost./' }], ['dot only after the first slash', { t: 'S', u: 'https://localhost/a.b' }],
];
describe('per-link validation at EVERY index 0..11 (one bad link, all other links valid)', () => {
  beforeEach(async () => { await withClaim(); });
  const mk = (i, l) => { const a = Array.from({ length: 12 }, (_, k) => link('L' + k, 'https://example.com/' + k)); a[i] = l; return a; };
  for (let i = 0; i < 12; i++) {
    it(`ALLOW: a valid link at index ${i} of 12`, async () => { await ok(write({ links: mk(i, link('Valid', 'https://example.org/ok')) })); });
    it(`DENY: every bad link variety at index ${i} (${BAD_LINKS.length} varieties)`, async () => {
      const results = [];
      for (const [why, l] of BAD_LINKS) { const r = await F.setDoc(PG(db.alice), validPage(S, { links: mk(i, l) })).then(() => 'ALLOWED', (e) => (/permission|PERMISSION/.test(String(e.code || e.message)) ? 'denied' : 'ERROR ' + (e.code || e.message))); if (r !== 'denied') results.push(`${why} -> ${r}`); }
      if (results.length) throw new Error(`bad links at index ${i} were not denied: ${results.join(' | ')}`);
    });
  }
  it('ALLOW: a one-element list where that element is valid and the others are absent', async () => { await ok(write({ links: [link()] })); });
  for (const [why, u] of GOOD) it(`ALLOW: link URL variety - ${why}`, async () => { await ok(write({ links: [link('Site', u)] })); });
  it('ALLOW: title of exactly 1 and exactly 40 ASCII characters', async () => { await ok(write({ links: [link('x'), link(rep('t', 40))] })); });
  it('RECORD (no assertion): a Bengali title of 40 vs 41 characters (units of size() for non-ASCII text)', async () => {
    observe('Bengali title of 40 characters', await outcome(write({ links: [link(rep('ক', 40))] })));
    observe('Bengali title of 41 characters', await outcome(write({ links: [link(rep('ক', 41))] })));
  });
  it('RECORD (no assertion): a title of 40 emoji (4-byte characters)', async () => { observe('title of 40 emoji', await outcome(write({ links: [link(rep('😀', 40))] }))); });
});
