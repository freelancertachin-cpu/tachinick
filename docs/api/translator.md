# AI Translator

> **Current behaviour (overrides the demo notes below):** live AI only. No demo, template or dictionary output; failures and signed-out use show an error. See README.md, "Live-only text tools".

- **Provider:** Google Gemini (generateContent, key in `x-goog-api-key` header)
- **Client config key:** `translator` in `public/feature-config.js` (default mode `demo`)
- **Endpoint:** `POST /api/ai/translate` (override per feature with `endpoint` in feature-config; default shown)
- **Enable flag + secrets (backend env only):** `TN_TRANSLATOR_ENABLED=true`, `GEMINI_API_KEY`, `GEMINI_MODEL` (+ optional `GEMINI_BASE_URL`)
- **Limits:** 5000 characters (counted by code point, so Bengali and emoji count fairly).
- **Errors / rate limiting:** see the table in [README](README.md). Rate limit is per IP, per feature (`TN_RATE_LIMIT_MAX` / `TN_RATE_LIMIT_WINDOW_SEC`). Without a key the endpoint returns `503 not_configured` and the client stays in Demo Mode (no crash).

## Request schema (`input`)
```json
{ "text": "string, 1..5000 code points", "from": "auto | bn | en | hi | ar | ur | es | fr | de | zh | ja | ko | ru | pt | tr | id", "to": "same list without auto (required)" }
```

## Response schema (`data`)
```json
{ "text": "translated text", "from": "en", "to": "bn" }
```

## Demo Mode rules
**Implemented** (`h_translator_engine.js`): Bengali ⇄ English only. Whole-sentence phrase lookup first; otherwise longest-match word lookup plus rules (subject–verb–object ↔ subject–object–verb order, `না`/not, postpositions ⇄ prepositions, digit conversion). `#tags`, `@mentions`, links and emoji pass through unchanged. Words not in the dictionary are left as-is and reported in a coverage panel. The UI states that vocabulary is limited and that this is not equivalent to a live AI API, and shows `DEMO`. The demo returns extra fields (`approach`, `coverage`) that the API response does not have; the UI hides the coverage panel when they are absent. If `from`/`to` is any language other than bn/en the demo answers `bad_request`.

## Integration steps
1. Deploy `functions/` and add the `/api/**` rewrite (README, step 2).
2. Set the env vars above on the backend only.
3. Set `"translator": { "mode": "auto" }` in `public/feature-config.js`.
4. Verify `GET /api/status` → `features.translator === true`, then try the tool; confirm the `DEMO` label disappears.
