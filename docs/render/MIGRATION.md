# TachiNick API on Render

## How it works
`server/index.mjs` runs Node's built-in HTTP server and passes every request to `worker/src/index.js`, the same code the
Cloudflare Worker runs. No npm dependencies (Express is not needed). Routes, request/response shapes, Firebase ID-token
verification, CORS list, validation and provider calls are therefore identical. Firestore is used only by the browser.

## Differences from Cloudflare
| | Worker | Render |
|---|---|---|
| Rate limit (20 / 60 s per user and feature) | Cloudflare binding | in memory: per instance, resets on restart |
| `/api/status` `rateLimiting` | `binding` | `instance-only` |
| Health check | none | `GET /health` |
| Idle | always on | free plan sleeps after 15 minutes; waking takes about a minute |

Keep a single instance while the limiter is in memory.

## Deploy
Render dashboard: New, then Blueprint, pick this repository (`render.yaml`). Or New Web Service with:

- Branch `main`, root directory empty (the server imports from `worker/`)
- Build command `npm install --omit=dev`
- Start command `npm start`
- Health check path `/health`

## Environment variables
| Name | Secret | Value |
|---|---|---|
| `GEMINI_API_KEY` | yes | your Gemini key |
| `CLEARBACKDROP_API_KEY` | yes | your ClearBackdrop key (background remover) |
| `GEMINI_MODEL` | no | `gemini-3.5-flash-lite` |
| `FIREBASE_PROJECT_ID` | no | `tachinick-880ab` |
| `NODE_VERSION` | no | `22` |
| `PORT` | no | set by Render |

Cloudflare does not show stored secrets, so take both keys from Google AI Studio and ClearBackdrop.

## Switch over, in this order
1. Deploy on Render. 2. `API_BASE=https://<service>.onrender.com RATE_MODE=instance-only bash tests/live/smoke.sh`
3. Put the address in `RENDER_API_URL` in `public/feature-config.js` and merge. 4. Signed in, try each AI tool and the
background remover. 5. Only then retire the Worker (first move `worker/src/index.js` into `server/`).

Rollback: set `RENDER_API_URL` back to `''`.
