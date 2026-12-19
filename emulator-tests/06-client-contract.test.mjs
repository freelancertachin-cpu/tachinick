// REAL-Emulator suite, part 6: E-3 regression. The exact Firestore writes that the CURRENT client (public/index.html) makes are RECORDED by
// tests/e2e/sync-record.test.js (real page + simulated Firebase SDK) and REPLAYED here, unchanged, against the real merged rules in the real Emulator.
// The recording path is $CLIENT_WRITES. A missing or empty recording is a FAILURE, never a skip.
import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { setup, D, F, assertSucceeds, assertFails } from './lib.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const FILE = process.env.CLIENT_WRITES || path.resolve(here, '..', 'tests', 'e2e', 'out', 'client-writes.json');
let env, db;
before(async () => { ({ env } = await setup()); db = env.authenticatedContext('u1').firestore(); });
after(async () => { await env.cleanup(); });

const rev = (v) => {
  if (v && typeof v === 'object' && v.__ts) return F.serverTimestamp();
  if (v && typeof v === 'object' && '__date' in v) return new Date(v.__date);
  if (Array.isArray(v)) return v.map(rev);
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, rev(x)]));
  return v;
};
const segs = (p) => p.split('/');
const flat = (rows) => rows.flatMap((r) => (r.ops ? r.ops : [r]));

describe('E-3: the current client\'s real writes are accepted by the existing validators (replayed unchanged)', () => {
  it('a non-empty recording of client writes exists and covers every collection', () => {
    assert.ok(fs.existsSync(FILE), `recording missing: ${FILE}`);
    const ops = flat(JSON.parse(fs.readFileSync(FILE, 'utf8')));
    const n = (re, k) => ops.filter((o) => re.test(o.path) && (!k || o.k === k)).length;
    assert.ok(n(/^users\/[^/]+$/, 'set') >= 1, 'users doc writes');
    assert.ok(n(/\/savedItems\//, 'set') >= 2, 'savedItems writes');
    assert.ok(n(/\/history\//, 'set') >= 3, 'history writes');
    assert.ok(n(/\/(savedItems|history)\//, 'del') >= 1, 'deletes');
    assert.ok(n(/\/identityProjects\/(identity-card|brand-kit)$/, 'set') >= 2, 'identity card + brand kit writes');
  });

  const rows = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : [];
  rows.forEach((r, i) => {
    const label = r.ops ? `${r.k} [${r.ops.map((o) => `${o.k} ${o.path.replace(/\/[^/]+$/, '/*')}`).join(', ')}]` : `${r.k} ${r.path.replace(/(savedItems|history)\/[^/]+$/, '$1/*')}`;
    it(`ALLOW: client write #${i + 1}: ${label}`, async () => {
      if (r.k === 'set') await assertSucceeds(F.setDoc(F.doc(db, ...segs(r.path)), rev(r.data), r.merge ? { merge: true } : {}));
      else if (r.k === 'del') await assertSucceeds(F.deleteDoc(F.doc(db, ...segs(r.path))));
      else if (r.k === 'batch' || r.k === 'tx') {
        const b = F.writeBatch(db);
        for (const o of r.ops) { const ref = F.doc(db, ...segs(o.path)); if (o.k === 'set') b.set(ref, rev(o.data), o.merge ? { merge: true } : {}); else b.delete(ref); }
        await assertSucceeds(b.commit());
      } else assert.fail('unknown recorded op ' + r.k);
    });
  });

  it('DENY (discrimination check): the recorded user-document write plus the legacy keys the old client sent is rejected', async () => {
    const u = flat(rows).find((o) => /^users\/[^/]+$/.test(o.path) && o.k === 'set');
    assert.ok(u, 'no recorded user-document write');
    await assertFails(F.setDoc(F.doc(db, ...segs(u.path)), { ...rev(u.data), provider: 'google.com', schema: 1, lastLoginAt: F.serverTimestamp() }, { merge: true }));
  });
  it('DENY (discrimination check): a recorded history entry with the old shape {text,createdAtMs} is rejected', async () => {
    const h = flat(rows).find((o) => /\/history\/[^/]+$/.test(o.path) && o.k === 'set');
    assert.ok(h, 'no recorded history write');
    await assertFails(F.setDoc(F.doc(db, ...segs(h.path)), { text: 'x', createdAtMs: 1 }));
  });
  it('DENY (discrimination check): historyItems inside the user document is still rejected', async () => {
    await assertFails(F.setDoc(F.doc(db, 'users', 'u1'), { historyItems: ['x'], historyUpdatedAt: F.serverTimestamp() }, { merge: true }));
  });
});
