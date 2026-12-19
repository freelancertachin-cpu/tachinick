// Builds a plain test summary (stdout + GitHub step summary) from the REAL Firestore Emulator run. Reads only what the run produced.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execSync } from 'node:child_process';

const sh = (c) => { try { return execSync(c, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim(); } catch (e) { return 'unavailable'; } };
const pkgv = (n) => { try { return JSON.parse(fs.readFileSync(path.join('emulator-tests', 'node_modules', n, 'package.json'), 'utf8')).version; } catch { return 'unavailable'; } };
const junit = fs.existsSync('test-results/junit.xml') ? fs.readFileSync('test-results/junit.xml', 'utf8') : '';
const total = (junit.match(/<testcase\b/g) || []).length;
const failed = (junit.match(/<failure\b/g) || []).length + (junit.match(/<error\b/g) || []).length;
const skipped = (junit.match(/<skipped\b/g) || []).length;
const passed = total - failed - skipped;
const files = {};
for (const m of junit.matchAll(/<testcase\b[^>]*\bfile="([^"]+)"/g)) files[path.basename(m[1])] = (files[path.basename(m[1])] || 0) + 1;
const jar = (() => { try { return fs.readdirSync(path.join(os.homedir(), '.cache', 'firebase', 'emulators')).filter((f) => /firestore/.test(f)).join(', ') || 'not found'; } catch { return 'not found'; } })();
let rulesMd5 = 'unavailable', rulesLines = 'unavailable';
try { const t = fs.readFileSync('firestore.merged.rules.proposed'); rulesMd5 = sh('md5sum firestore.merged.rules.proposed').split(' ')[0]; rulesLines = String(t.toString().split('\n').length - 1); } catch {}
const obs = fs.existsSync('test-results/observations.jsonl') ? fs.readFileSync('test-results/observations.jsonl', 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l)) : [];

const out = [
  '# Phase 3 Firestore Emulator test summary',
  '',
  '**Type: REAL Firebase Firestore Emulator tests (not simulation). Rules are a PROPOSAL - uncompiled-in-production, not deployed.**',
  '',
  `| Result | Count |`, `|---|---|`, `| Tests executed | ${total} |`, `| Passed | ${passed} |`, `| Failed | ${failed} |`, `| Skipped | ${skipped} |`,
  '',
  `Overall: **${total > 0 && failed === 0 ? 'PASS' : 'FAIL'}**${total === 0 ? ' (no test results were produced)' : ''}`,
  '',
  '| Item | Value |', '|---|---|',
  `| Rules file tested | firestore.merged.rules.proposed (${rulesLines} lines, md5 ${rulesMd5}) |`,
  `| Emulator project id | demo-tachinick |`,
  `| Firestore Emulator jar | ${jar} |`,
  `| firebase-tools | ${pkgv('firebase-tools')} |`,
  `| @firebase/rules-unit-testing | ${pkgv('@firebase/rules-unit-testing')} |`,
  `| firebase (JS SDK) | ${pkgv('firebase')} |`,
  `| Node.js | ${process.version} |`,
  `| Java | ${sh('java -version 2>&1 | head -1')} |`,
  '',
  'Tests per file: ' + (Object.entries(files).map(([f, n]) => `${f}: ${n}`).join(', ') || 'n/a'),
  '',
  `Observation records (no assertion): ${obs.length}`,
  ...obs.map((o) => `- ${o.name}: ${o.value}`),
];
const text = out.join('\n');
console.log(text);
if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, text + '\n');
fs.mkdirSync('test-results', { recursive: true });
fs.writeFileSync('test-results/summary.md', text + '\n');
process.exit(total > 0 && failed === 0 ? 0 : 1);
