// Shared helpers for the REAL Firestore Emulator tests (PROPOSAL ONLY - rules are not production-approved).
// These tests talk to the actual Firebase Firestore Emulator through @firebase/rules-unit-testing.
// They are NOT simulations. They refuse to run unless FIRESTORE_EMULATOR_HOST points at localhost and the project id is a demo- project.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing';
import * as F from 'firebase/firestore';

export { assertSucceeds, assertFails, F };
export const PROJECT_ID = 'demo-tachinick';
// Hard-coded admin UID copied from the existing isAdmin() helper (public identifier in the rules text, not a secret).
export const ADMIN_UID = 'r4ZU5tYyJWSEAkHxNWkgyF6NyLl1';
const here = path.dirname(fileURLToPath(import.meta.url));
export const RULES_PATH = process.env.RULES_FILE || path.resolve(here, '..', 'firestore.merged.rules.proposed');
export const RULES_TEXT = fs.readFileSync(RULES_PATH, 'utf8');
export const md5 = (s) => crypto.createHash('md5').update(s).digest('hex');

export async function setup() {
  if (!PROJECT_ID.startsWith('demo-')) throw new Error('refusing to run: project id must start with demo-');
  const hostEnv = process.env.FIRESTORE_EMULATOR_HOST;
  if (!hostEnv) throw new Error('FIRESTORE_EMULATOR_HOST is not set - run through "firebase emulators:exec"; refusing to run against anything else');
  const i = hostEnv.lastIndexOf(':');
  const host = hostEnv.slice(0, i).replace(/^\[|\]$/g, '');
  if (!['127.0.0.1', 'localhost', '::1'].includes(host)) throw new Error('refusing to run: emulator host is not local: ' + host);
  const env = await initializeTestEnvironment({ projectId: PROJECT_ID, firestore: { rules: RULES_TEXT, host, port: Number(hostEnv.slice(i + 1)) } });
  const db = {
    alice: env.authenticatedContext('alice').firestore(),
    bob: env.authenticatedContext('bob').firestore(),
    admin: env.authenticatedContext(ADMIN_UID).firestore(),
    anon: env.unauthenticatedContext().firestore(), // not signed in
    anonProvider: env.authenticatedContext('anon-provider-user', { firebase: { sign_in_provider: 'anonymous' } }).firestore(), // signed in with the anonymous provider
  };
  return { env, db };
}

// Run a callback with security rules disabled (data seeding / verification only).
export const seed = (env, fn) => env.withSecurityRulesDisabled(async (c) => fn(c.firestore()));
export const D = (db, ...p) => F.doc(db, ...p);
// NOTE: withSecurityRulesDisabled() resolves to nothing, so the value must be captured in a closure (fixed after the first CI run, where readRaw wrongly returned undefined).
export const readRaw = async (env, ...p) => {
  let out = 'unset';
  await seed(env, async (db) => { const s = await F.getDoc(F.doc(db, ...p)); out = s.exists() ? s.data() : null; });
  if (out === 'unset') throw new Error('readRaw: callback did not run');
  return out;
};

// ---- document builders ----
export const claim = (uid, o = {}) => ({ uid, createdAt: F.serverTimestamp(), ...o });
export const validPage = (slug, o = {}) => ({ v: 1, slug, name: 'Rahim Khan', bio: 'Hello', avatar: '', theme: 'blue', links: [{ t: 'Site', u: 'https://example.com' }], publishedAt: F.serverTimestamp(), ...o });
export const without = (o, k) => { const c = { ...o }; delete c[k]; return c; };
export const seedClaim = (env, slug, uid) => seed(env, (db) => F.setDoc(F.doc(db, 'slugs', slug), { uid, createdAt: F.Timestamp.now() }));
export const seedPage = (env, slug, o = {}) => seed(env, (db) => F.setDoc(F.doc(db, 'publicPages', slug), validPage(slug, { publishedAt: F.Timestamp.now(), ...o })));
export const rep = (ch, n) => ch.repeat(n);
export const PNG = 'data:image/png;base64,iVBORw0KGgo=';
export const JPG = 'data:image/jpeg;base64,/9j/4AAQSkZJRg==';
export const WEBP = 'data:image/webp;base64,UklGRhoAAABXRUJQ';

// "Observation" tests assert nothing: they record what the Emulator did where the rules text does not settle the behaviour.
export async function outcome(p) {
  try { await p; return 'allowed'; } catch (e) { return /permission|PERMISSION/.test(String(e && (e.code || e.message))) ? 'denied' : 'error:' + String(e && (e.code || e.message)).slice(0, 80); }
}
export function observe(name, value) {
  fs.mkdirSync('test-results', { recursive: true });
  fs.appendFileSync('test-results/observations.jsonl', JSON.stringify({ name, value }) + '\n');
  console.log(`OBSERVATION (no assertion): ${name} => ${value}`);
}
