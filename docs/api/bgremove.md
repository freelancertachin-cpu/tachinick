# Background Remover

- **Provider:** remove.bg-compatible adapter (`functions/lib/providers/bgremove.js`; replace the file to use another vendor, keep the same request/response contract)
- **Client config key:** `bgremove` in `public/feature-config.js` (default mode `demo`)
- **Endpoint:** `POST /api/image/remove-background` (override per feature with `endpoint` in feature-config; default shown)
- **Enable flag + secrets (backend env only):** `TN_BGREMOVE_ENABLED=true`, `BGREMOVE_API_KEY`, optional `BGREMOVE_API_URL` (default remove.bg-compatible)
- **Limits:** 8,000,000 bytes decoded (client config `maxInputBytes`). The user is shown a clear notice that in API mode the image is sent to the backend and vendor; in Demo/local mode it never leaves the device.
- **Errors / rate limiting:** see the table in [README](README.md). Rate limit is per IP, per feature (`TN_RATE_LIMIT_MAX` / `TN_RATE_LIMIT_WINDOW_SEC`). Without a key the endpoint returns `503 not_configured` and the client stays in Demo Mode (no crash).

## Request schema (`input`)
```json
{ "imageBase64": "raw base64 (no data: prefix)", "mime": "image/png | image/jpeg | image/webp", "options": "optional, demo only: {tol, soft, contiguous, color}; ignored by the backend" }
```

## Response schema (`data`)
```json
{ "imageBase64": "base64 PNG with transparency", "mime": "image/png" }
```

## Demo Mode rules
**Implemented** (`l_bgremove.js`): runs fully in the browser on a canvas. Background colour auto-detected from the image edges, picked by clicking the image, or typed; tolerance (redmean colour distance), edge softness, and a choice between removing only background connected to the edges (flood fill) or every matching pixel. Export is a transparent PNG (longest side capped at 4096 px / 12 MP). In demo mode the image is never uploaded. The UI says this is a basic colour-based tool, not AI subject detection, and shows `DEMO`. In API mode the colour controls are hidden, a privacy notice says the image is sent to the server, and the backend PNG is shown and downloaded unchanged. If the API is unreachable the page switches to the local tool.

## Integration steps
1. Deploy `functions/` and add the `/api/**` rewrite (README, step 2).
2. Set the env vars above on the backend only.
3. Set `"bgremove": { "mode": "auto" }` in `public/feature-config.js`.
4. Verify `GET /api/status` → `features.bgremove === true`, then try the tool; confirm the `DEMO` label disappears.
