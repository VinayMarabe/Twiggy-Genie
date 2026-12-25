# Twiggy Genie

Twiggy Genie is a food-ordering demo with a React frontend, a Hono commerce API, a Genie agent that streams typed events, and an authenticated MCP endpoint. The backend enforces dietary/allergen guardrails and the preview-confirmation flow. The frontend uses `VITE_API_BASE_URL` to select the HTTP API; without it, the demo uses its local mock.

## URLs

- Frontend: **TODO: add the deployed frontend URL**
- API: **TODO: add the deployed API URL**
- MCP: **TODO: add the deployed MCP URL** (local: `http://localhost:8787/mcp`)
- Health check: local `http://localhost:8787/health`

Deployment configuration is present, but live URLs and deployment status have not been verified.

## Local setup

1. Install dependencies from the repository root and from `server`:
   ```powershell
   npm install
   npm --prefix server install
   ```
2. Copy `server/.env.example` to `server/.env`, then fill in the local Supabase `DATABASE_URL` and NVIDIA NIM API key. Keep secrets in environment files or your host's secret store; never commit them.
3. Apply [`server/sql/002_regulars_prefs_tour.sql`](server/sql/002_regulars_prefs_tour.sql) manually in the Supabase SQL Editor. The server does not run migrations at startup.
4. Set the frontend API origin in the ignored root `.env.local`:
   ```env
   VITE_API_BASE_URL=http://localhost:8787
   ```
5. Run `npm run dev:server` and `npm run dev:web` in separate terminals.

The backend port and MCP URL must match: the example uses `PORT=8787` and `MCP_BASE_URL=http://127.0.0.1:8787/mcp`. See [`server/.env.example`](server/.env.example) and [`server/README.md`](server/README.md) for all settings and endpoints.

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
| Separate registration/login, profile preferences, and session logout | Done | Implemented; database acceptance tests require Supabase and the manual schema patch. |
| Diet/allergen/availability checks, preview, confirmation ID, and explicit later yes | Done | Enforced in server services; no order should be placed by a preview, regular, reorder, or Do it for me request alone. |
| Regulars, guarded reorder, order history, and agent memory | Done | User-scoped REST and Genie flows; guarded paths recheck current profile data. |
| Do it for me | Done | Requires complete preferences, builds a cart and preview, and still requires a later explicit yes. |
| First-login tour and replay | Done | 11-step adaptive tour is available any time from the account menu; includes isolated sample previews, save/resume, restart, and a review checklist. Demo items never enter cart/order state. |
| Eight-tool MCP endpoint | Done | Local setup documented; no deployed endpoint or external-client session has been verified. |
| Render/Docker deployment setup | Partial | Configuration is checked in; deployment, live URLs, and production configuration are unverified. |
| Published live URLs / verified production run | Not done | No live endpoint or production run is claimed. |
| Eval and integration coverage | Partial | Scripts and tests are present; run them against the intended service/database before relying on results. |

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

**Eval results: TODO: paste from my run.**

## AI usage log template

Edit these entries to match reality before submission:

- Claude — TODO: describe actual use (**edit to match reality**).
- Codex — TODO: describe actual use (**edit to match reality**).
- Lovable — TODO: describe actual use (**edit to match reality**).
- OpenRouter model — TODO: record the exact model/provider used (**edit to match reality**).

See [`ARCHITECTURE.md`](ARCHITECTURE.md) for service diagrams, confirmation flow, data model, and trade-offs.
