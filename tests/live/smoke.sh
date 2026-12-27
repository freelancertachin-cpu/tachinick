#!/usr/bin/env bash
# Unauthenticated smoke test of the deployed Worker. Sends no credentials and uses no provider quota. Run after each Worker deploy.
B=https://tachinick-api.begumsohida446.workers.dev; O=https://tachinick-880ab.web.app; p=0; f=0
chk(){ if [ "$2" = "$3" ]; then p=$((p+1)); echo "PASS $1 ($3)"; else f=$((f+1)); echo "FAIL $1: expected $2 got $3"; fi; }
code(){ curl -s -o /dev/null -w '%{http_code}' --max-time 30 "$@"; }
S=$(curl -s --max-time 30 $B/api/status); echo "$S"
chk "rate limiting uses the binding" binding "$(echo "$S" | jq -r .rateLimiting)"
for k in translator writer hashtags bgremove; do chk "feature $k configured" true "$(echo "$S" | jq -r .features.$k)"; done
for r in ai/translate ai/write ai/hashtags image/remove-background; do
  chk "$r no token" 401 "$(code -X POST -H "Origin: $O" -H 'content-type: application/json' -d '{}' $B/api/$r)"
  chk "$r forged token" 401 "$(code -X POST -H "Origin: $O" -H 'content-type: application/json' -H 'authorization: Bearer a.b.c' -d '{}' $B/api/$r)"
done
chk "foreign origin rejected" 403 "$(code -H 'Origin: https://evil.example' $B/api/status)"
chk "preflight from site" 204 "$(code -X OPTIONS -H "Origin: $O" $B/api/ai/translate)"
chk "unknown route" 404 "$(code $B/nope)"
chk "GET on POST route" 405 "$(code $B/api/ai/write)"
chk "live website up" 200 "$(code $O/)"
V=https://tachinick-880ab--pr1-integration-complete-j05jtrdx.web.app
chk "preflight from PR preview" 204 "$(code -X OPTIONS -H "Origin: $V" $B/api/ai/translate)"
chk "preview website up" 200 "$(code $V/)"
for a in create-identity text-tools image-tools social-media brand-design everyday-utilities my-workspace account-privacy; do chk "preview art $a" "200 image/webp" "$(curl -s -o /dev/null -w '%{http_code} %{content_type}' --max-time 30 $V/assets/categories/$a.webp)"; done
for f in index.html feature-config.js; do chk "live $f matches repository" "$(sha256sum public/$f | cut -d' ' -f1)" "$(curl -s --max-time 30 $O/$f | sha256sum | cut -d' ' -f1)"; done
chk "no demo provider on live site" 0 "$(curl -s --max-time 30 $O/ | grep -cE 'demoProvider|fallbackToDemo')"
chk "http redirects to https" 301 "$(code http://tachinick-880ab.web.app/)"
echo "LIVE SMOKE: $p passed, $f failed"; [ $f -eq 0 ]
