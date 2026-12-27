# Hashtag Suggestions

> **Current behaviour (overrides the demo notes below):** live AI only. No demo, template or dictionary output; failures and signed-out use show an error. See README.md, "Live-only text tools".

- **Provider:** Google Gemini (JSON response mode)
- **Client config key:** `hashtags` in `public/feature-config.js` (default mode `demo`)
- **Endpoint:** `POST /api/ai/hashtags` (override per feature with `endpoint` in feature-config; default shown)
- **Enable flag + secrets (backend env only):** `TN_HASHTAGS_ENABLED=true`, `GEMINI_API_KEY`, `GEMINI_MODEL`
- **Limits:** 1500 characters.
- **Errors / rate limiting:** see the table in [README](README.md). Rate limit is per IP, per feature (`TN_RATE_LIMIT_MAX` / `TN_RATE_LIMIT_WINDOW_SEC`). Without a key the endpoint returns `503 not_configured` and the client stays in Demo Mode (no crash).

## Request schema (`input`)
```json
{ "text": "string, 1..1500", "count": "3..30 (default 15)", "lang": "language code or \"both\"", "platform": "instagram | facebook | tiktok | youtube | x | linkedin (default instagram)", "variant": "integer, demo only, ignored by the backend" }
```

## Response schema (`data`)
```json
{ "hashtags": ["#example", "#another"] }
```
The server normalises (adds `#`, strips spaces, de-duplicates case-insensitively, caps at `count`). There is **no** popularity/trending field: suggestions are not trend data.

## Demo Mode rules
**Implemented** (`k_hashtags.js`): keyword extraction from the user's own text (stop-word removal in English and Bengali, frequency/position scoring, camelCase compounds, `_` for Bengali multi-word tags) plus a curated dictionary of 22 topics (English and Bengali tags). Tags are only added for topics the text actually matches; the demo never pads with unrelated tags. Platform only changes the default count and a general-practice note. The page always shows that suggestions are **not trending and not live social-media data**, in demo and in API mode.

## Integration steps
1. Deploy `functions/` and add the `/api/**` rewrite (README, step 2).
2. Set the env vars above on the backend only.
3. Set `"hashtags": { "mode": "auto" }` in `public/feature-config.js`.
4. Verify `GET /api/status` → `features.hashtags === true`, then try the tool; confirm the `DEMO` label disappears.
