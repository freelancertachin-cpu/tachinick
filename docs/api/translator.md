# AI Translator

> **Current behaviour (overrides the demo notes below):** live AI only. No demo, template or dictionary output; failures and signed-out use show an error. See README.md, "Live-only text tools".

- **Provider:** Google Gemini (generateContent, key in `x-goog-api-key` header)
- **Client config key:** `translator` in `public/feature-config.js` (default mode `demo`)
- **Endpoint:** `POST /api/ai/translate` (override per feature with `endpoint` in feature-config; default shown)
- **Enable flag + secrets (backend env only):** `TN_TRANSLATOR_ENABLED=true`, `GEMINI_API_KEY`, `GEMINI_MODEL` (+ optional `GEMINI_BASE_URL`)
- **Limits:** 5000 characters (counted by code point, so Bengali and emoji count fairly).
- **Errors / rate limiting:** see the table in [README](README.md). Rate limit is per IP, per feature (`TN_RATE_LIMIT_MAX` / `TN_RATE_LIMIT_WINDOW_SEC`). Without a configured key the Worker answers 503 and the page shows an error.

## Request schema (`input`)
```json
{ "text": "string, 1..5000 code points", "from": "auto | bn | en | hi | ar | ur | es | fr | de | zh | ja | ko | ru | pt | tr | id", "to": "same list without auto (required)" }
```

## Response schema (`data`)
```json
{ "text": "translated text", "from": "en", "to": "bn" }
```

## No Demo Mode
Live API only. A signed-out user is asked to sign in; API, quota and network errors are shown as errors. No local or demo result is ever substituted.

## Integration steps
1. Deploy `functions/` and add the `/api/**` rewrite (README, step 2).
2. Set the env vars above on the backend only.
3. Set `"translator": { "mode": "auto" }` in `public/feature-config.js`.
4. Verify `GET /api/status` → `features.translator === true`, then try the tool; confirm the `DEMO` label disappears.
