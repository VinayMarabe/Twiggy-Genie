# Twiggy Genie
[![M8ven Score](https://m8ven.ai/badge/mcp/vinaymarabe/twiggy-genie)](https://m8ven.ai/mcp/vinaymarabe/twiggy-genie?s=readme)


Twiggy Genie is a food-ordering demo with a React frontend, a Hono commerce API, a Genie agent that streams typed events, and an authenticated MCP endpoint. The backend enforces dietary/allergen guardrails and the preview-confirmation flow. The frontend uses `VITE_API_BASE_URL` to select the HTTP API; without it, the demo uses its local mock.

## URLs

- Frontend (Vercel): `https://twiggy-genie-flame-two.vercel.app` (alias: `https://twiggy-genie-vinay-marabe.vercel.app`)
- API (Render Docker): `https://twiggy-genie-t7mn.onrender.com`
- MCP (Streamable HTTP): `https://twiggy-genie-t7mn.onrender.com/mcp` (local: `http://localhost:8789/mcp`)
- Health check: `https://twiggy-genie-t7mn.onrender.com/health` (local: `http://localhost:8789/health`)

## Local setup

1. Install dependencies from the repository root and from `server`:
   ```powershell
   npm install
   npm --prefix server install
   ```
2. Copy [`server/.env.example`](server/.env.example) to `server/.env`, then fill in the local Supabase `DATABASE_URL` and NVIDIA NIM API key. Keep secrets in environment files or your host's secret store; never commit them.
3. Apply [`server/sql/002_regulars_prefs_tour.sql`](server/sql/002_regulars_prefs_tour.sql) manually in the Supabase SQL Editor. The server does not run migrations at startup.
4. Copy [`.env.example`](.env.example) to `.env.local` and set the frontend API origin:
   ```env
   VITE_API_BASE_URL=http://localhost:8787
   ```
   (Leave `VITE_API_BASE_URL` unset to run the frontend in standalone in-memory demo mode.)
5. Run `npm run dev:server` and `npm run dev:web` in separate terminals.

The backend port and MCP URL must match: the example uses `PORT=8787` and `MCP_BASE_URL=http://127.0.0.1:8787/mcp`. See [`.env.example`](.env.example), [`server/.env.example`](server/.env.example), and [`server/README.md`](server/README.md) for all settings and endpoints.

## Deployment (Vercel + Render / Docker)

- **Frontend (Vercel):** Connect the repository in Vercel with the root directory `.`, build command `npm run build`, and install command `npm install`. Nitro automatically detects `VERCEL=1` and emits `.vercel/output` (`nodejs22.x`).
  - Set `VITE_API_BASE_URL` in Vercel Project Settings -> Environment Variables to your deployed backend URL (or leave it unset to serve the standalone in-memory demo that works in incognito without a backend).
- **Backend (Render / Docker):** [`render.yaml`](render.yaml) and [`server/Dockerfile`](server/Dockerfile) configure the Hono API + MCP server on port `8787` with health check `/health`. Set `DATABASE_URL`, `NVIDIA_NIM_API_KEY`, `MCP_BASE_URL`, and `CORS_ORIGINS` (including your Vercel domain) in your host's secret store.

## Test logins (demo data only)

After applying the schema patch, seed the local demo accounts with `npm --prefix server run seed:demo`.

| Email | Password | Profile |
| --- | --- | --- |
| `asha.demo@example.com` | `TwiggyVeg2026!` | Vegetarian, Bengaluru |
| `kabir.demo@example.com` | `TwiggyNonVeg2026!` | Non-vegetarian, Mumbai |

These are public demo credentials, not production accounts. Do not seed or use them in a public deployment.

## Test token and MCP clients

For local evaluation only, start the API and create a short-lived bearer token:

```powershell
curl.exe -X POST "http://localhost:8787/api/eval/token" `
  -H "Content-Type: application/json" `
  --data-raw '{"diet":"veg","allergens":["peanut"],"city":"Bengaluru","budget":800}'
```

`/api/eval/token` is disabled in production unless explicitly enabled; it is not user authentication. Use the regular register/login flow for accounts.

**MCP Inspector:** run `npx @modelcontextprotocol/inspector`, choose Streamable HTTP, use `http://localhost:8787/mcp`, and set `Authorization` to `Bearer <token>`. The server exposes exactly these eight MCP tools: `search_restaurants`, `get_menu`, `add_to_cart`, `view_cart`, `preview_order`, `place_order`, `track_order`, and `cancel_order`.

**Claude Desktop:** in the Claude Desktop MCP configuration, add the local HTTP server URL and bearer header below, replace the placeholder with the token, save the config, and restart Claude Desktop. The token expires; generate a new local token when needed. Do not commit a real token.

```json
{
  "mcpServers": {
    "twiggy-genie": {
      "url": "http://localhost:8787/mcp",
      "headers": {
        "Authorization": "Bearer REPLACE_WITH_LOCAL_TEST_TOKEN"
      }
    }
  }
}
```

## Feature status

| Feature | Status | Notes |
| --- | --- | --- |
| M1: Auth, profile (address, diet, allergens, budget), user-scoped carts/orders | Done | Separate `/api/auth/register` and `/api/auth/login`, SHA-256 hashed sessions, and strict user-scoped SQL queries. |
| M2: Commerce API (filters, ETA, menus, cart, lifecycle simulator, closed-restaurant block) | Done | Search with cuisine/veg/price/rating/ETA (`prep + travel`), plus `PLACED → ACCEPTED → PREPARING → OUT_FOR_DELIVERY → DELIVERED` simulator. |
| M3: Eight-tool MCP server (`/mcp` with typed schemas & per-user auth) | Done | Exposes `search_restaurants`, `get_menu`, `add_to_cart`, `view_cart`, `preview_order`, `place_order`, `track_order`, `cancel_order`; requires valid unexpired `confirmationId`. |
| M4: Genie agent (natural-language, multi-turn, clarifying question, preview + explicit yes) | Done | Streams typed `AgentEvent` SSE (`say`, `emotion`, `listen`, `tool_call_*`, `dish_cards`, `cart_preview`, `order_update`). |
| M5: Code-level guardrails (diet, allergens, >₹2,000 re-ack, prompt-injection sanitization) | Done | Enforced in backend services and revalidated at add/reorder/regulars/placement time; restaurant descriptions sanitized. |
| M6: Evals script (`server/scripts/eval.mjs`) | Done | Evaluates 25+ intents + safety/injection/budget/regulars edge cases; writes `server/eval/RESULTS.md` and `results.json`. |
| G1: Streaming replies with readable tool-call trace | Done | Live SSE tool-call trace rendered in `KitchenNotesDrawer`. |
| G2: Preference memory from past orders ("your usual") | Done | User-scoped `regulars` + guarded `/api/orders/:id/reorder` and `/api/regulars/order`. |
| G3: Live order tracking pushed into chat (SSE) | Done | `GET /api/orders/:id/events` SSE stream + delivered-order notification acknowledgement in `KitchenWindow`. |
| Bonus: Voice ordering (speech in/out) & Hinglish | Done | `VoiceInput`/`VoiceOutput` abstractions with `en-IN` and `hi-IN` support and live captions. |
| Bonus: Group orders via shared link (`/group/:id`) | Done | Cross-device Supabase-backed `/api/groups*` endpoints (with URL `?seed=` fallback in standalone demo mode) and safe host cart merge. |
| Bonus: Time-of-day & weather suggestions | Done | `src/lib/context-suggestions.ts` adapts starter prompts to local/configured time slot and live Open-Meteo city weather. |
| UI/UX & Adaptive 11-step Tour | Done | Public landing page, split-screen auth, animated 2D SVG/Motion/GSAP `RajuCharacter`, contextual hints, and Driver.js adaptive tour. |
| Vercel + Render + Supabase Production Deployment | Done | Frontend live on Vercel, Docker Hono+MCP API live on Render, PostgreSQL hosted on Supabase. |

## Tests and evaluation

Run the API's domain tests with:

```powershell
npm --prefix server test
```

The authenticated integration suite writes temporary rows to the configured database and is opt-in:

```powershell
npm --prefix server run test:integration
```

For evaluation, apply the schema and seed the demo user:

```powershell
npm --prefix server run seed:demo
```

Start the API in a separate terminal and leave it running:

```powershell
npm run dev:server
```

Then configure the base URL and seeded account used by the “order my regular” case, and run the evaluator:

```powershell
$env:BASE_URL = "http://localhost:8787"
$env:EVAL_REGULARS_EMAIL = "asha.demo@example.com"
$env:EVAL_REGULARS_PASSWORD = "TwiggyVeg2026!"
npm run eval -- 25
```

The evaluator runs at least 25 intents from `intents.json` plus the requested allergy, budget, high-value, closed-restaurant, prompt-injection, confirmation, and seeded-regular cases. It retries provider/infrastructure errors up to three times (four attempts total), reports those separately from behavioral failures, and writes `server/eval/results.json` and `server/eval/RESULTS.md`. Provider cost may be unavailable.
Before running cases, it checks `BASE_URL/health` and exits with a setup error if the API or database is unavailable, rather than recording a full run of blocked cases.

**Verified checks:**
- `npm run typecheck`: `0` errors (server + web).
- `npm run build` and `VERCEL=1 npm run build`: production client + SSR/Vercel `.vercel/output` bundles build cleanly.
- `npm --prefix server run test:integration`: `26/26` passed (`14` domain unit tests + `12` live Supabase database integration tests).
- `npx playwright test`: `8/8` E2E tests passed across desktop (`1280x720`) and mobile (`390x844`), covering landing, auth, 11-step adaptive tour, Raju proportions, notification dismissal persistence, time/weather suggestions, and shared-link group ordering.
- `node scripts/check-secrets.mjs`: `0` leaked secrets found.

## AI usage log

- **Antigravity (Gemini):** Used for UI/UX redesign (public landing page, split-screen `/login` & `/register`), modular 2D SVG/Motion/GSAP `RajuCharacter` puppet, 11-step adaptive Driver.js product tour, contextual hints, notification lifecycle fixes, Playwright E2E verification, and deployment preparation.
- **Lovable:** Initial TanStack Start + Vite project scaffolding (`@lovable.dev/vite-tanstack-config`) and base UI primitives.
- **NVIDIA NIM (`nvidia/nemotron-3.5-super-vl-120b-a12b`):** Configured via `@openrouter/ai-sdk-provider` compatible client in `server/` for the Genie conversational agent.

See [`ARCHITECTURE.md`](ARCHITECTURE.md) for service diagrams, confirmation flow, data model, and trade-offs.
