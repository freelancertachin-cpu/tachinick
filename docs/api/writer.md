# AI Writing Assistant

> **Current behaviour (overrides the demo notes below):** live AI only. No demo, template or dictionary output; failures and signed-out use show an error. See README.md, "Live-only text tools".

- **Provider:** Google Gemini
- **Client config key:** `writer` in `public/feature-config.js` (default mode `demo`)
- **Endpoint:** `POST /api/ai/write` (override per feature with `endpoint` in feature-config; default shown)
- **Enable flag + secrets (backend env only):** `TN_WRITER_ENABLED=true`, `GEMINI_API_KEY`, `GEMINI_MODEL`
- **Limits:** 3000 characters.
- **Errors / rate limiting:** see the table in [README](README.md). Rate limit is per IP, per feature (`TN_RATE_LIMIT_MAX` / `TN_RATE_LIMIT_WINDOW_SEC`). Without a key the endpoint returns `503 not_configured` and the client stays in Demo Mode (no crash).

## Request schema (`input`)
```json
{ "text": "topic (mode generate) or text to edit, 1..3000", "mode": "generate | rewrite | shorten | expand | fix_grammar | caption", "type": "bio | caption | description | post (default bio)", "tone": "neutral | friendly | professional | persuasive | casual | inspirational", "lang": "output language code", "name": "optional, ≤60", "keywords": "optional, comma-separated, ≤200", "emoji": "boolean, default true", "variant": "integer, demo only (regenerate counter), ignored by the backend" }
```
The Phase 2 UI uses `mode: "generate"`.
```json
```

## Response schema (`data`)
```json
{ "text": "generated text", "mode": "generate", "type": "bio" }
```

## Demo Mode rules
**Implemented** (`j_writer.js`): deterministic template engine (4 types × 2 languages × 4 tones; opener/body/closer pools give 64 distinct variants per combination, so Regenerate always changes the text). Bios are kept ≤150 graphemes. The UI says the text comes from templates, not AI, and shows `DEMO`. Only `mode: "generate"` is supported in demo; other modes answer `bad_request`.

## Integration steps
1. Deploy `functions/` and add the `/api/**` rewrite (README, step 2).
2. Set the env vars above on the backend only.
3. Set `"writer": { "mode": "auto" }` in `public/feature-config.js`.
4. Verify `GET /api/status` → `features.writer === true`, then try the tool; confirm the `DEMO` label disappears.
