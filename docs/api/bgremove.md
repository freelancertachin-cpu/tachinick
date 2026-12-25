# Background Remover

- **Provider (Cloudflare Worker):** ClearBackdrop, `POST https://clearbackdrop.com/api/v1/remove-background`, header `X-API-Key`, multipart field `image`, default `fast` model, binary PNG response. API reference: https://clearbackdrop.com/api
- **Client config key:** `bgremove` in `public/feature-config.js` (default mode `demo`)
- **Endpoint:** `POST /api/image/remove-background` (override per feature with `endpoint` in feature-config; default shown)
- **Secret (Worker only):** `CLEARBACKDROP_API_KEY`. A `RATE_LIMITER` binding is also required.
- **Limits:** 8,000,000 bytes decoded (client config `maxInputBytes`). The user is shown a clear notice that in API mode the image is sent to the backend and vendor; in Demo/local mode it never leaves the device.
- **Errors:** provider 401/403 → 503 `not_configured`; 413/415/422 passed through; 429 → 429 with `Retry-After`; other failures → 502; timeout → 504.
- **Quota (free key, per the provider page):** 80 requests/day and 40/hour, shared by ALL users of the site. Each real test uses quota.
- **Privacy:** the provider page does not state how long uploaded or processed images are kept. The UI tells users the image goes to ClearBackdrop.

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
1. Add the secret `CLEARBACKDROP_API_KEY` to the Worker and deploy it with the `RATE_LIMITER` binding (`worker/wrangler.toml.example`).
2. Keep `"bgremove": { "mode": "auto" }` in `public/feature-config.js`.
3. Verify `GET /api/status` → `features.bgremove === true`, then try one image while signed in.
