#!/usr/bin/env python3
"""Negative controls: run the REAL Emulator suite against deliberately WEAKENED temporary copies of the merged rules.
Every weakened copy MUST make at least one test (outside 01-rules-integrity, which would fail on the md5 alone) fail; otherwise the suite
would not notice that weakening and the control FAILS. The weakened files are written to a temp dir, never into the repo, never deployed.
Also runs an UNMODIFIED control copy that must pass completely (proves the harness itself is sound)."""
import os, re, subprocess, sys, tempfile, shutil, xml.etree.ElementTree as ET

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
SRC = os.path.join(ROOT, 'firestore.merged.rules.proposed')
text = open(SRC, encoding='utf8').read()

MUTANTS = [
 ('no-d1-createdAt', "slugs create: createdAt no longer required / not checked against request.time",
  [("        && request.resource.data.keys().hasAll(['uid','createdAt'])\n", ""),
   ("request.resource.data.uid == request.auth.uid\n        && request.resource.data.createdAt == request.time;", "request.resource.data.uid == request.auth.uid;")]),
 ('slug-create-any-uid', "slugs create: uid need not equal the caller",
  [("        && request.resource.data.uid == request.auth.uid\n        && request.resource.data.createdAt == request.time;", "        && request.resource.data.createdAt == request.time;")]),
 ('publicPages-list-open', "publicPages: anyone may LIST", [("allow get: if true;\n      allow list: if false;", "allow get, list: if true;")]),
 ('slug-delete-any-owner', "slugs delete: not restricted to the owner",
  [("allow delete: if signedIn() && resource.data.uid == request.auth.uid\n        && !existsAfter", "allow delete: if signedIn()\n        && !existsAfter")]),
 ('anonymous-claim-allowed', "slugs create: anonymous-provider accounts may claim slugs again", [(" && request.auth.token.firebase.sign_in_provider != 'anonymous'", "")]),
 ('no-orphan-guard', "slugs delete: orphan guard (existsAfter) removed",
  [("\n        && !existsAfter(/databases/$(database)/documents/publicPages/$(slug));", ";")]),
 ('page-write-any-signed-in', "publicPages write: slug ownership check removed",
  [("        && getAfter(/databases/$(database)/documents/slugs/$(slug)).data.uid == request.auth.uid\n", "")]),
 ('link-index-7-unchecked', "publicPages: link at index 7 is not validated", [(" && (d.links.size() <= 7 || linkOk(d.links[7]))", "")]),
 ('page-publishedAt-unchecked', "publicPages: publishedAt not tied to request.time", [("        && d.publishedAt == request.time\n", "")]),
 ('http-links-allowed', "publicPages: http:// links accepted", [("'^https://[^/@?#\\\\s]+", "'^https?://[^/@?#\\\\s]+")]),
 ('users-read-any-signed-in', "users: any signed-in user can read any profile", [("      allow read: if isOwner(userId);\n\n      allow create, update: if isOwner(userId)\n        && validUserProfile();", "      allow read: if signedIn();\n\n      allow create, update: if isOwner(userId)\n        && validUserProfile();")]),
 ('site-write-any-signed-in', "site: any signed-in user can write", [("allow create, update, delete: if isAdmin();", "allow create, update, delete: if signedIn();")]),
 ('default-deny-open', "default deny replaced by allow", [("match /{document=**} {\n      allow read, write: if false;", "match /{document=**} {\n      allow read, write: if true;")]),
]

def run(rules_path, out_xml):
    files = sorted(f for f in os.listdir(os.path.join(ROOT, 'emulator-tests')) if re.match(r'0[2-9].*\.test\.mjs$', f))
    cmd = ['./emulator-tests/node_modules/.bin/firebase', 'emulators:exec', '--only', 'firestore', '--project', 'demo-tachinick', '--config', 'firebase.emulator.json',
           'node --test --test-concurrency=1 --test-reporter=junit --test-reporter-destination=%s ' % out_xml + ' '.join('emulator-tests/' + f for f in files)]
    env = dict(os.environ, RULES_FILE=rules_path, GCLOUD_PROJECT='demo-tachinick')
    p = subprocess.run(cmd, cwd=ROOT, env=env, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
    total = failed = 0; names = []
    if os.path.exists(out_xml):
        for tc in ET.parse(out_xml).getroot().iter('testcase'):
            total += 1
            if tc.find('failure') is not None or tc.find('error') is not None:
                failed += 1; names.append(tc.get('name'))
    return total, failed, names, p.returncode

tmp = tempfile.mkdtemp(prefix='neg-controls-')
rows, ok_all = [], True
# control: unmodified copy
ctl = os.path.join(tmp, 'control.rules'); open(ctl, 'w', encoding='utf8').write(text)
t, f, n, rc = run(ctl, os.path.join(tmp, 'control.xml'))
good = t > 0 and f == 0 and rc == 0
ok_all &= good
rows.append(('CONTROL (unmodified copy)', 'must PASS', t, f, 'OK - suite passes on identical rules' if good else 'HARNESS PROBLEM: ' + '; '.join(n[:3])))
for name, desc, edits in MUTANTS:
    m = text
    for a, b in edits:
        if m.count(a) != 1:
            print('MUTATION TARGET NOT FOUND EXACTLY ONCE:', name, repr(a[:60]), m.count(a)); sys.exit(2)
        m = m.replace(a, b)
    if m == text: print('no change for', name); sys.exit(2)
    path = os.path.join(tmp, name + '.rules'); open(path, 'w', encoding='utf8').write(m)
    t, f, n, rc = run(path, os.path.join(tmp, name + '.xml'))
    caught = t > 0 and f > 0
    ok_all &= caught
    rows.append((name + ' - ' + desc, 'must FAIL', t, f, ('CAUGHT by: ' + '; '.join(x[:70] for x in n[:2])) if caught else '!!! NOT CAUGHT - the suite does not detect this weakening'))
shutil.rmtree(tmp, ignore_errors=True)

lines = ['# Negative controls (REAL Emulator, deliberately weakened TEMPORARY rule copies; nothing deployed)', '',
         '| Variant | Expectation | Tests run | Failed | Result |', '|---|---|---|---|---|']
lines += ['| %s | %s | %d | %d | %s |' % r for r in rows]
lines += ['', 'Overall: **%s**' % ('PASS - every weakening was detected, the control passed' if ok_all else 'FAIL')]
out = '\n'.join(lines)
print(out)
os.makedirs(os.path.join(ROOT, 'test-results'), exist_ok=True)
open(os.path.join(ROOT, 'test-results', 'negative-controls.md'), 'w', encoding='utf8').write(out + '\n')
if os.environ.get('GITHUB_STEP_SUMMARY'): open(os.environ['GITHUB_STEP_SUMMARY'], 'a', encoding='utf8').write(out + '\n')
sys.exit(0 if ok_all else 1)
