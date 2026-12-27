> The production backend is the Cloudflare Worker in `worker/` (see CLOUDFLARE-WORKER-ARCHITECTURE.md). The `functions/` notes below are historical.

# TachiNick API Integration Architecture

> **Update (API audit branch):** the backend is the Cloudflare Worker `tachinick-api` (`worker/`), not a Firebase Function (`functions/` does not exist in the repository and `firebase.json` has no `/api` rewrite). The contract below (`{feature,input}` → `{ok,data,provider}`) is unchanged; calls now go to `apiBase` from `public/feature-config.js` and carry `Authorization: Bearer <Firebase ID token>`. See CLOUDFLARE-WORKER-ARCHITECTURE.md, COMPLETE-FEATURE-API-MAP.md, FEATURE-INTEGRATION-STATUS.md and OWNER-SECRET-SETUP.md. Where this page mentions Firebase Functions, `TN_*_ENABLED` flags or per-IP limits, the newer documents win.


Status (Phase 2, completed): architecture, backend skeleton, docs and tests are done, **and all four API-capable tools (`#translator`, `#writer`, `#hashtags`, `#bgremove`) are built with a working Demo Mode** that needs no network or key. Each tool calls `TN_API.run(...)`; with the default `demo` mode nothing talks to a real provider. A real provider is used only after you add keys and switch the mode.

## Layers

```
Tool UI  ──►  TN_API.run(feature, input)          public/index.html (a_foundation layer)
                 │ reads public/feature-config.js  (modes only, NO secrets)
                 ├─ demoProvider  : local logic registered with TN_API.register(feature, fn). Result is labelled DEMO. Never claims to be live.
                 └─ apiProvider   : POST <endpoint> {feature, input}  ──►  Firebase Function `api`  (functions/)
                                                                      └─ providers/gemini.js | providers/bgremove.js  ──► vendor
                                                                         keys come ONLY from backend environment variables
```

| Mode (`feature-config.js`) | Behaviour |
|---|---|
| `demo` (default) | Only the local demo provider. Zero network calls. `DEMO` badge shown. |
| `api` | Calls the backend. If the backend is missing/not configured/times out/returns a malformed body, the client **falls back to demo** (badge shown again). `429` (rate limit) and `400/413` (bad input) are **surfaced to the user**, not masked. |
| `auto` | Asks `GET /api/status` which features are live; uses the API only for those, otherwise demo. |

Rules the demo provider must follow: it may transform what the user typed with real local logic, but it must **never** present itself as a live API, invent trending data, or claim username availability. Every demo result carries `live:false` and the UI shows the `DEMO` label (`TN_API.badge(mode)` returns `''` in API mode, so the label disappears automatically).

## Switching Demo → Gemini (checklist)

1. `cd functions && npm install` and deploy: `firebase deploy --only functions`.
2. Add the rewrite to `firebase.json` (not changed by Phase 2, so you can review it):
   ```json
   "rewrites": [ { "source": "/api/**", "function": "api" } ]
   ```
3. Set backend environment (never in `public/`): `GEMINI_API_KEY` (use `firebase functions:secrets:set GEMINI_API_KEY`), `GEMINI_MODEL`, and `TN_TRANSLATOR_ENABLED=true` (and the other `TN_*_ENABLED` flags you want). See `functions/.env.example`.
4. Edit `public/feature-config.js`: set the feature's `mode` to `"auto"` (recommended) or `"api"`.
5. Check `GET /api/status` returns `true` for the feature, then smoke-test the tool. Without a key everything keeps working in Demo Mode.

`GEMINI_MODEL` has **no hard-coded default** on purpose (model names change). If it is empty the endpoint answers `503 not_configured` and the client uses demo.

## Common contract

Request: `POST <endpoint>` with `Content-Type: application/json`, body `{ "feature": "<name>", "input": { ... } }` (`feature` is optional but must match the endpoint if present).

Success: `200 { "ok": true, "data": { ... }, "provider": "gemini", "requestId": "..." }`

Error: `{ "ok": false, "error": { "code": "...", "message": "..." }, "requestId": "..." }`

| HTTP | `error.code` | Meaning | Client behaviour |
|---|---|---|---|
| 400 | `invalid_input`, `invalid_json` | Bad field/JSON | Surface message (`bad_request`) |
| 404 / 405 | `not_found`, `method_not_allowed` | Wrong URL/method / no backend | Fallback to demo |
| 413 | `too_large` | Text/image over limit | Surface (`bad_request`) |
| 415 | `unsupported_media_type` | Not JSON | — |
| 422 | `blocked` | Provider safety filter | Surface |
| 429 | `rate_limited` (+ `Retry-After` seconds) | Our limiter or upstream | Surface; show wait time |
| 503 | `not_configured` | Feature disabled / key or model missing / provider rejected key | Fallback to demo |
| 502 / 504 | `bad_upstream`, `upstream_timeout` | Vendor failed | Fallback to demo |

Security: keys are read from `process.env` at request time, sent to the vendor in a header (never in a URL), and never returned, logged, or included in error text. `GET /api/status` returns booleans only. User text is wrapped in `<text>` tags in prompts and treated as data. CORS is closed unless `TN_ALLOWED_ORIGINS` lists origins.

Rate limiting: sliding window per client IP **per feature**, `TN_RATE_LIMIT_MAX` (default 20) per `TN_RATE_LIMIT_WINDOW_SEC` (default 60). It is in-memory per instance; with several instances use a shared store (Firestore/Redis) or Cloud Armor/API Gateway quotas. Auth: add Firebase ID-token verification in `lib/handler.js` before `PROVIDERS[...]` if you want to restrict to signed-in users.

## Tests

- Backend (no network, no keys, mocked fetch): `cd functions && npm test` (22 tests).
- Per-tool UI tests (Playwright): `translator.test.js`, `writer.test.js`, `hashtags.test.js`, `bgremove.test.js` each cover demo mode, API mode, fallback, surfaced errors and the DEMO label.
- Client provider layer (Playwright): `tests/e2e/provider.test.js` covers demo / api / auto modes, every fallback path, surfaced errors, DEMO badge, and the no-secrets-in-client check.
- Live smoke test (manual, needs your key): set env, `firebase emulators:start --only functions,hosting`, then `curl -s localhost:5000/api/status`.

## Per-feature docs

[translator](translator.md) · [writer](writer.md) · [hashtags](hashtags.md) · [bg-remover](bgremove.md)

## Live-only text tools

Translator, Writer and Hashtags never show demo or template output. If a call fails or the user is signed out, the page shows the error. Writer modes: generate, rewrite, grammar, expand, summarize; types add product, marketing, facebook, instagram; `lang` also accepts `banglish` and `auto`. Translator accepts `from: auto` and the language codes listed in `LANGS`. Hashtags `lang` accepts `bn`, `en`, `both`. This section supersedes earlier demo-fallback notes for these three.
