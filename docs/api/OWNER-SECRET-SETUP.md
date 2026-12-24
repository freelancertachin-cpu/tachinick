# Owner secret and approval checklist (no secret values here)

| Name | Needed by | Provider | Configured now? | Where to add |
|---|---|---|---|---|
| `GEMINI_API_KEY` | translate / write / hashtags | Google Gemini | **Yes** (binding of type secret verified; value not read, and the key has not been tested live) | already in Worker `tachinick-api` |
| `GEMINI_MODEL` | same | — | **Yes** (plain-text binding present) | Worker variables |
| `FIREBASE_PROJECT_ID` | token verification | — | **Yes** (`tachinick-880ab` expected; binding present) | Worker variables |
| `BGREMOVE_API_KEY` | `POST /api/image/remove-background` | remove.bg (or compatible) | **No** | Cloudflare dashboard → Workers & Pages → `tachinick-api` → Settings → Variables and Secrets → Add → type *Secret*; or `npx wrangler secret put BGREMOVE_API_KEY` |
| `BGREMOVE_API_URL` (optional) | same | alternative compatible vendor | No (default is remove.bg) | Worker variables |
| `RATE_LIMITER` (binding, not a secret) | all API routes | Cloudflare Workers Rate Limiting | No | in `worker/wrangler.toml.example` (`[[unsafe.bindings]] type="ratelimit"`, 20 per 60 s) |

## Owner approvals needed
1. **remove.bg is a paid third-party service** (free tier is small; images are uploaded to the vendor). No vendor was chosen or activated for you. Decide on the vendor and billing, then add `BGREMOVE_API_KEY`. Until then Background Remover works only with its local colour-based tool and `/api/status` reports `bgremove:false`.
2. **Deploy the v1 Worker** from `worker/src/index.js` (not deployed by this change; see CLOUDFLARE-WORKER-ARCHITECTURE.md). Suggested: `cd worker && npx wrangler deploy` with `wrangler.toml.example` copied to `wrangler.toml`; existing secrets are kept. Then check `GET /api/status`: `features.translator/writer/hashtags` must be `true`.
3. **Firestore Rules** (Phase 3) are still awaiting your manual installation; Link in Bio / public pages depend on them. Separate from this change.

Never paste keys into chat, the repository, `public/` or `feature-config.js`.
