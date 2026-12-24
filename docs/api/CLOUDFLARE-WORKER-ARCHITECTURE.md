# Cloudflare Worker architecture (`tachinick-api`)

Base URL: `https://tachinick-api.begumsohida446.workers.dev`. One Worker, source in `worker/src/index.js` (no dependencies), tests in `worker/test/`.

## Deployed state (inspected through the Cloudflare API on 2026-12-23; no secret values were read)
- Script `tachinick-api`, compatibility date `2025-12-01`, workers.dev subdomain enabled.
- Bindings: `FIREBASE_PROJECT_ID` (plain text), `GEMINI_MODEL` (plain text), `GEMINI_API_KEY` (secret). No `BGREMOVE_API_KEY`, no rate-limit binding.
- The **deployed** script is the older flat-contract version (3 AI routes, `POST {text,...}` → `{ok,text,model}`, `/api/status` without a `features` map, no rate limiting, JWKs fetched on every request, CORS without `firebaseapp.com`, ignores writer mode/keywords/emoji and hashtag language).
- **The version in this repository (v1) is NOT yet deployed** (this session cannot reach `workers.dev`, so a live smoke test was impossible and the working Worker was not replaced). Deployment steps: see OWNER-SECRET-SETUP.md.

## Endpoints
| Method / path | Auth | Purpose |
|---|---|---|
| `GET /` | none | service info |
| `GET /api/status` | none | booleans only: `features:{translator,writer,hashtags,bgremove}`, `rateLimiting:'binding'|'instance-only'`, legacy flags (`geminiConfigured`, `firebaseProjectConfigured`, `modelConfigured`) |
| `POST /api/ai/translate` | Firebase ID token | Gemini translation |
| `POST /api/ai/write` | Firebase ID token | Gemini writing (6 modes) |
| `POST /api/ai/hashtags` | Firebase ID token | Gemini hashtag suggestions |
| `POST /api/image/remove-background` | Firebase ID token | remove.bg-compatible provider |
| `OPTIONS *` | none | CORS preflight (204 for allowed origins, 403 otherwise) |

Local tools have no endpoint on purpose.

## Contract v1 (used by the app) and legacy
Request: `Content-Type: application/json`, `Authorization: Bearer <Firebase ID token>`, body `{"feature":"<name>","input":{...}}` (`feature` optional, must match the route). Success: `200 {"ok":true,"data":{...},"provider":"gemini"|"remove.bg","requestId":"..."}`. Error: `{"ok":false,"error":{"code","message"},"requestId"}`.
Legacy flat bodies (`{text,language,tone}`) are still accepted and answered as `{ok,text,model}` (hashtags as a `#a #b` string). Error bodies are now always the v1 shape (the old string `error` field was only ever seen by hand-written clients; the app never worked against it).

| Route | `input` | `data` | Limits |
|---|---|---|---|
| translate | `{text, from:'bn'|'en'(optional), to:'bn'|'en'}` (language names also accepted) | `{text}` | text ≤ 5,000 chars (truncated) |
| write | `{text, mode:'generate'|'rewrite'|'shorten'|'expand'|'grammar'|'caption', type, tone, lang:'bn'|'en', name, keywords, emoji:boolean, variant:int}` | `{text}` | text ≤ 3,000, name ≤ 60, keywords ≤ 200; unknown mode → 400 |
| hashtags | `{text, count 3–30, lang:'bn'|'en', platform, variant}` | `{hashtags:[words without #], source:'ai-suggestion', note}` | text ≤ 1,500; de-duplicated, ≤ 40 chars, letters/marks/digits/`_` only |
| remove-background | `{imageBase64 (raw), mime:'image/png'|'image/jpeg'|'image/webp'}` | `{imageBase64 (PNG), mime:'image/png'}` | decoded ≤ 8,000,000 B, magic bytes must match the MIME, provider output must be a real PNG |

Body size caps: 40 KB (text routes), 12 MB (image). Both the `Content-Length` header and the actual body are checked.

## Authentication
Firebase ID token verified in the Worker with WebCrypto: RS256 only, `kid` found in Google's securetoken JWK set (cached per `Cache-Control`, refetched once on an unknown `kid`), signature, `aud == FIREBASE_PROJECT_ID`, `iss == https://securetoken.google.com/<project>`, `exp`, `iat` (≤ 60 s skew), `auth_time`, non-empty `sub`. Tested with real generated RSA keys (wrong key, wrong aud/iss, expired, future iat, `alg` none/HS256, unknown kid, empty sub are all rejected). Revoked tokens are not checked (would need an Admin API call).

## CORS
Allowed origins: `https://tachinick-880ab.web.app`, `https://tachinick-880ab.firebaseapp.com`, `http://localhost:3000`, `:5000`, `http://127.0.0.1:5500`, `:5000`. Other browser origins get 403. Requests without an `Origin` header (curl, servers) are not blocked by CORS; they still need a valid token for every non-status route.

## Secrets and bindings
`GEMINI_API_KEY` (secret), `GEMINI_MODEL`, `FIREBASE_PROJECT_ID`, optional `BGREMOVE_API_KEY` (secret), optional `BGREMOVE_API_URL` (default `https://api.remove.bg/v1.0/removebg`), optional `RATE_LIMITER` (Workers Rate Limiting binding). Keys are sent to the providers only in headers, never returned or logged.

## Rate limiting
Per user and feature (`uid:feature`) via the `RATE_LIMITER` binding when present (recommended: 20 requests / 60 s). Cloudflare's binding is per Cloudflare location and eventually consistent, so it is abuse protection, not an exact global quota. Without the binding the Worker uses a per-instance in-memory counter (20/min), which is **not** global; `/api/status` reports which mode is active. Provider 429s are passed through as `429 rate_limited` with `Retry-After`.

## Errors
400 `invalid_input`/`invalid_json`, 401 `unauthorized`, 403 `origin_not_allowed`, 404, 405, 413 `too_large`, 415 `unsupported_media_type`, 422 `blocked`, 429 `rate_limited`, 502 `bad_upstream`, 503 `not_configured`, 504 `upstream_timeout` (Gemini 25 s, image provider 55 s), 500 `internal_error`. Messages are fixed strings: no upstream text, stack traces, keys or user content. The Worker does not log request content.

## Client behaviour
`public/index.html` (`apiProvider`): gets the signed-in user's token from the existing Firebase Auth instance, calls `<apiBase><endpoint>` with `credentials:'omit'`. Signed out, 401, unreachable, 5xx, timeout or malformed reply → falls back to the clearly labelled DEMO provider (with a "sign in" note for auth). 429 and 400/413/422 are shown to the user, never masked.
