#!/usr/bin/env bash
# Unauthenticated, non-destructive probe of the deployed Firestore rules.
# Only GETs, and DELETEs of documents that do not exist (a no-op even if wrongly allowed).
KEY=$(grep -oE 'apiKey"?: *["'\'']AIza[0-9A-Za-z_-]+' public/index.html | head -1 | grep -oE 'AIza[0-9A-Za-z_-]+')
B="https://firestore.googleapis.com/v1/projects/tachinick-880ab/databases/(default)/documents"
P=zz-probe-does-not-exist
pass=0; fail=0
t(){ # name method path expected-regex
  code=$(curl -s -o /dev/null -w '%{http_code}' -X "$2" "$B/$3?key=$KEY")
  if [[ $code =~ ^($4)$ ]]; then echo "PASS $1 ($code)"; pass=$((pass+1)); else echo "FAIL $1 (got $code, want $4)"; fail=$((fail+1)); fi; }
t "public page: single read is open (new rules active)" GET "publicPages/$P" 404
t "public pages: listing blocked" GET "publicPages" 403
t "slug claim: read blocked" GET "slugs/$P" 403
t "slug claims: listing blocked" GET "slugs" 403
t "user profile: read blocked without sign-in" GET "users/$P" 403
t "users: listing blocked" GET "users" 403
t "saved items: read blocked" GET "users/$P/savedItems/$P" 403
t "identity projects: read blocked" GET "users/$P/identityProjects/$P" 403
t "other collections: blocked" GET "$P/$P" 403
t "site content: publicly readable" GET "site/settings" "200|404"
t "public page: delete blocked without sign-in" DELETE "publicPages/$P" 403
t "user profile: delete blocked without sign-in" DELETE "users/$P" 403
t "site content: delete blocked without sign-in" DELETE "site/$P" 403
echo "RULES PROBE: $pass passed, $fail failed"
[ $fail = 0 ]
