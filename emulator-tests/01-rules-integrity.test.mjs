// REAL-Emulator suite, part 1: the rules text under test, and that the Emulator accepts (compiles) it.
import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { setup, RULES_TEXT, RULES_PATH, md5, ADMIN_UID } from './lib.mjs';

const EXISTING_MD5 = 'b6014529b22288f9b110c6d8059e5d8e'; // the 167-line ruleset supplied by the project owner
const MERGED_MD5 = '301b33be158780f10cd8a0e8ca7e5d98';   // the approved 228-line merged proposal (incl. D-1)
const START = '    // ================================================================\n    // PHASE 3 ADDITIONS';
const END = '    // ================================\n    // DEFAULT DENY';

describe('rules text under test', () => {
  let ctx;
  before(async () => { ctx = await setup(); console.log(`RULES FILE: ${RULES_PATH}\nRULES md5: ${md5(RULES_TEXT)}, lines: ${RULES_TEXT.split('\n').length - 1}`); });
  after(async () => { await ctx.env.cleanup(); });

  it('the Firestore Emulator accepts (compiles) the complete merged rules', () => { assert.ok(ctx.env, 'initializeTestEnvironment uploads the rules; an invalid ruleset would have thrown'); });
  it('merged rules file is exactly the approved 228-line proposal (md5)', () => { assert.equal(md5(RULES_TEXT), MERGED_MD5); assert.equal(RULES_TEXT.split('\n').length - 1, 228); });
  it('removing the Phase 3 block gives the existing 167-line ruleset byte-for-byte', () => {
    const i = RULES_TEXT.indexOf(START), j = RULES_TEXT.indexOf(END);
    assert.ok(i > 0 && j > i, 'Phase 3 block markers found');
    const rest = RULES_TEXT.slice(0, i) + RULES_TEXT.slice(j);
    assert.equal(rest.split('\n').length - 1, 167);
    assert.equal(md5(rest), EXISTING_MD5);
  });
  it('the admin helper is unchanged (single hard-coded UID, once)', () => { assert.equal(RULES_TEXT.split(ADMIN_UID).length - 1, 1); });
  it('default deny is the last match and still "if false"', () => {
    const k = RULES_TEXT.lastIndexOf('match /{document=**}');
    assert.ok(k > RULES_TEXT.indexOf('match /publicPages/{slug}'));
    assert.match(RULES_TEXT.slice(k), /allow read, write: if false;/);
  });
  it('the only wildcard match is the default deny; no "if true" other than site read and publicPages get', () => {
    assert.equal((RULES_TEXT.match(/\{document=\*\*\}/g) || []).length, 1);
    assert.equal((RULES_TEXT.match(/: if true;/g) || []).length, 2);
  });
});
