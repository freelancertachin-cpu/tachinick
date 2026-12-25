# Owner secret and approval checklist (no secret values here)

| Name | Needed by | Provider | Configured now? | Where to add |
|---|---|---|---|---|
| `GEMINI_API_KEY` | translate / write / hashtags | Google Gemini | **Yes** (binding of type secret verified; value not read, and the key has not been tested live) | already in Worker `tachinick-api` |
| `GEMINI_MODEL` | same | — | **Yes** (plain-text binding present) | Worker variables |
| `FIREBASE_PROJECT_ID` | token verification | — | **Yes** (`tachinick-880ab` expected; binding present) | Worker variables |
| `CLEARBACKDROP_API_KEY` | `POST /api/image/remove-background` | ClearBackdrop | Yes, for background removal | Cloudflare dashboard → Workers & Pages → `tachinick-api` → Settings → Variables and Secrets → type *Secret* |
| `RATE_LIMITER` (binding, not a secret) | all POST routes | Cloudflare Workers Rate Limiting | Yes | `worker/wrangler.toml.example` (`[[ratelimits]]`, 20 per 60 s) |

## Owner approvals needed
1. **ClearBackdrop is a third-party service.** Images are uploaded to it, and the free key's quota (80/day, 40/hour) is shared by all users of the site. Paid plans are your decision.
2. **Deploy the v1 Worker** from `worker/src/index.js` (not deployed by this change; see CLOUDFLARE-WORKER-ARCHITECTURE.md). Suggested: `cd worker && npx wrangler deploy` with `wrangler.toml.example` copied to `wrangler.toml`; existing secrets are kept. Then check `GET /api/status`: `features.translator/writer/hashtags` must be `true`.
3. **Firestore Rules** (Phase 3) are still awaiting your manual installation; Link in Bio / public pages depend on them. Separate from this change.

Never paste keys into chat, the repository, `public/` or `feature-config.js`.
