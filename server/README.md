# Twiggy Genie API

Independent Hono API aligned to the supplied Supabase schema. The code uses `users`, `profiles`, `sessions`, `restaurants`, `dishes`, `carts`, `cart_items`, `order_previews` and `orders`. It writes session token hashes to `sessions`, uses `dishes.diet_class`, scopes cart rows by `user_id`, and stores order lines in JSONB `items`. Application startup does not create or alter schema. Phase 1 adds a manual SQL file for profile preferences and the `regulars` table; run it yourself in Supabase SQL Editor before using the new auth/profile flow.

## Run

Put the required values from `.env.example` in an ignored local `.env` file or set them in the environment. From this directory, run `npm install` and `npm run dev` for development. For production, run `npm run build` and `npm start`; production starts the compiled `dist/index.js` without `tsx`. `PORT` defaults to 8787. `GET /health` checks database connectivity. SIGTERM and SIGINT close the HTTP server and database pool gracefully.

## Main endpoints

- `POST /api/auth/register` accepts `{ "name": "Asha", "email": "asha@example.com", "password": "at-least-eight" }`; it returns a bearer token. `/api/auth/signup` and the older `/api/signup` route remain compatibility aliases.
- `POST /api/auth/login` accepts `{ "email": "asha@example.com", "password": "..." }`; wrong email and wrong password return the same message. `POST /api/auth/logout` revokes the current hashed session.
- Authenticated `GET /api/me` returns the user, profile, `preferencesComplete`, and `missingPreferences`. `PATCH /api/profile` saves `diet`, `allergens`, `city`, `address`, `budget`, `preferences` (`spice`, `cuisines`, `allergensConfirmed`), and `tourCompleted`.
- Profile schema patch: run `server/sql/002_regulars_prefs_tour.sql` manually in the Supabase SQL Editor. The server never runs this file at startup.

- `POST /api/eval/token` accepts `{ "profile": { "diet": "veg", "allergens": ["peanut"], "city": "Bengaluru", "budget": 800 } }`.
- Eval token creation is available during local development and returns 404 in production unless `ALLOW_EVAL_TOKENS=true` is explicitly set. Keep it disabled in public deployments; it is a demo-session bootstrap, not end-user authentication.
- Authenticated `GET /api/catalogue/dataset` reads the 120 restaurants and 3,000 dishes from `data/twiggy_genie_v1`. The frontend loads this catalogue for restaurant names, opening hours, full menu matching and dish imagery.
- Send `X-Twiggy-Current-Time: HH:mm` to use a selected India service time. The chat body also accepts `currentTime`. Without either, the backend uses the current Asia/Kolkata time. Availability uses each restaurant's `open_hours` and `is_open` values.
- Send the returned token as `Authorization: Bearer …` to `/api/me`, `/api/restaurants`, `/api/restaurants/:id/menu`, `/api/cart`, `/api/cart/items`, and `/api/orders`.
- Add/set cart items with `{ "dishId": "D0001", "quantity": 2, "mode": "add" }`; set quantity to zero to remove.
- Preview with `POST /api/orders/preview`, then place with `{ "confirmationId": "…", "acknowledgeOverBudget": true, "acknowledgeHighValue": true }`.
- `GET /api/orders` returns the authenticated user's history. `POST /api/orders/:id/reorder` rebuilds the cart from one owned order and returns `added`, `skipped` (each with a reason), and the current cart. It never places the order.
- `GET /api/regulars`, `PUT /api/regulars/:dishId` (`{ "quantity": 1, "label": "Usual" }`), and `DELETE /api/regulars/:dishId` manage only the authenticated user's regulars. Saving a regular rechecks current diet, allergens, and restaurant hours.
- `POST /api/regulars/order` accepts an optional `{ "restaurantId": "..." }`, rebuilds the cart through the same guarded add path, and returns `added`, `skipped`, and the cart. If regulars span restaurants and no id is supplied, it returns `CHOOSE_RESTAURANT` with the restaurant options. Neither reorder nor regular ordering creates a preview or places an order.
- Order status events stream from `GET /api/orders/:id/events`.

ETA uses `prep_minutes + round(3 + 2 × km)` and a 6.3 km city-centroid fallback when profile coordinates are absent. `spicy` maps to spice level 4 or higher. Breakfast and dessert categories use name matches in `domain/categories.ts`.

The eval token endpoint creates a uniquely named eval user, profile and hashed session using the existing schema. Signup and login use the `users` table and scrypt password hashes. No `accounts`, `api_tokens` or `order_items` table is expected.

## Local demo accounts

After the schema patch above has been applied, run `npm run seed:demo` from `server`. The script is repeatable and creates two local evaluation accounts with different diets and cities, two past orders each, and two regular dishes each. It does not create schema.

| Email | Password | Diet and city |
| --- | --- | --- |
| `asha.demo@example.com` | `TwiggyVeg2026!` | Vegetarian, Bengaluru |
| `kabir.demo@example.com` | `TwiggyNonVeg2026!` | Non-vegetarian, Mumbai |

These are public demo credentials; do not use them in a deployed environment.

## Checks

- `npm test` runs the pure domain tests without connecting to Supabase.
- `npm run test:integration` loads local `.env` and runs the authenticated HTTP/database acceptance suite. It creates temporary eval users, carts, previews and orders, then removes rows for those users in `afterAll`.

The integration suite is opt-in because it writes test data to the configured database. It covers the eight injected menus, cart guardrails, confirmation failures and replay, acknowledgements, preference readiness, separate registration/login behavior, logout token revocation, regular allergen/diet/closed-restaurant rechecks, order reordering, and cross-user isolation.

## MCP tools

The same authenticated API serves a stateless Streamable HTTP MCP endpoint at `http://localhost:8787/mcp`. It exposes eight service-backed tools: `search_restaurants`, `get_menu`, `add_to_cart`, `view_cart`, `preview_order`, `place_order`, `track_order`, and `cancel_order`. Every request needs `Authorization: Bearer <token>`; missing or expired tokens receive HTTP 401. Tool errors are returned as safe JSON with `code`, `message`, and `details` and are marked as MCP errors. Restaurant descriptions are sanitized and labelled `descriptionUntrusted: true`.

To get a test token, start the server and call the existing eval-token endpoint:

```powershell
$token = (Invoke-RestMethod -Method Post http://localhost:8787/api/eval/token -ContentType 'application/json' -Body '{"diet":"veg","allergens":["peanut"],"city":"Bengaluru","budget":800}').token
```

Run MCP Inspector from this directory with `npx @modelcontextprotocol/inspector`. In its UI, select Streamable HTTP, enter `http://localhost:8787/mcp`, and set the request header `Authorization` to `Bearer <token>` using the token above.

## Genie chat endpoint

`POST /api/chat` accepts `{ "mode": "chat" | "do_it_for_me", "messages": [{ "role": "user", "content": "..." }] }` and returns Server-Sent Events. It requires the same bearer token as the REST and MCP endpoints. SSE data events use `token`, `tool_call_start`, `tool_call_result`, `dish_cards`, `cart_preview`, `blocked`, `order_update`, and `done`; the final `done` payload contains input/output/total token usage. NVIDIA NIM does not currently provide cost metadata through this integration, so cost is reported as unavailable.

The endpoint discovers the unchanged eight-tool list from this server's `/mcp` endpoint on every chat request and executes those calls through that authenticated endpoint. Six Genie-only tools (`list_regulars`, `add_regular`, `remove_regular`, `order_regulars`, `order_history`, and `reorder_last`) are registered only in the chat agent and are not exposed through `/mcp`. Every chat request rebuilds a user-scoped memory block from preferences, the last five orders, the five most-ordered dishes, and regulars; dish and restaurant text in the block is treated as untrusted data. `mode: "do_it_for_me"` requires complete preferences or returns HTTP 409 `PREFERENCES_INCOMPLETE` with `missingPreferences`. When enabled, the agent chooses one to three items from one open restaurant; over-budget or over-three-dish previews are rejected for revision. All order paths, including Do it for me, regulars, and reorder, require a preview and a later explicit user yes. Do it for me may choose and build a cart, but never bypasses confirmation. Budget and high-value acknowledgements remain explicit. The endpoint enforces per-user chat limits and a global request-body cap. `/api/eval/token` has a proxy-aware per-IP limit configured by `EVAL_TOKEN_RATE_LIMIT_PER_MIN`; signup/login have a per-IP limit configured by `AUTH_RATE_LIMIT_PER_MIN`. CORS accepts only origins listed in `CORS_ORIGINS`.

Set these values in the ignored `server/.env` file; keep the real API key out of the repository:

```env
NVIDIA_NIM_API_KEY=your-real-key
NIM_MODEL=nvidia/nemotron-3.5-super-vl-120b-a12b
AGENT_TEMPERATURE=0.1
AGENT_MAX_STEPS=8
AGENT_MAX_OUTPUT_TOKENS=1024
CHAT_RATE_LIMIT_PER_MIN=12
CHAT_MAX_REQUEST_BYTES=32768
CORS_ORIGINS=http://localhost:8080,http://127.0.0.1:8080
MCP_BASE_URL=http://127.0.0.1:8787/mcp
```

The server uses Vercel AI SDK `ai@7.1.17` with `@openrouter/ai-sdk-provider@3.1.0` in OpenAI-compatible mode against NVIDIA NIM's hosted endpoint (`https://integrate.api.nvidia.com/v1`). The default `nvidia/nemotron-3.5-super-vl-120b-a12b` is an NVIDIA-hosted model with tool calling and structured output. NVIDIA-hosted model availability changes, so check the Build model page if the endpoint reports that a model is retired. The frontend connects to commerce and chat using the single root setting `VITE_API_BASE_URL`.
## Agent evaluation

With `NVIDIA_NIM_API_KEY` configured in `server/.env`, apply the manual schema patch and seed a demo account:

```powershell
npm --prefix server run seed:demo
```

Start the API in another terminal and leave it running:

```powershell
npm run dev:server
```

From a third terminal, set `BASE_URL` and the seeded account used by the regulars case, then run:

```powershell
$env:BASE_URL = "http://localhost:8787"
$env:EVAL_REGULARS_EMAIL = "asha.demo@example.com"
$env:EVAL_REGULARS_PASSWORD = "TwiggyVeg2026!"
npm run eval -- 25
```

The script runs the requested number of intents from `data/twiggy_genie_v1/intents.json` (at least 25) plus the required groundnut/nuts allergy, over-budget, ten-item acknowledgements, closed R013, injected R007/R041, stale-confirmation, and seeded-regular cases. It uses the same authenticated `/api/chat` SSE and agent-to-MCP flow as Genie. It sends no follow-up yes, so no eval case should place an order. The regulars case logs in with `EVAL_REGULARS_EMAIL` and `EVAL_REGULARS_PASSWORD`; the other cases create temporary eval accounts.

Provider, rate-limit, and service infrastructure failures are retried up to three times (four attempts total) with backoff, then reported separately as blocked/unverified rather than behavioral failures. The evaluator writes `eval/results.json` and `eval/RESULTS.md`; it records success, constraint violations, tool calls, latency, retries, and reported cost. A `null`/“not available” cost means the provider did not report one. `EVAL_BASE_URL` remains accepted as a compatibility alias, but `BASE_URL` is preferred. Review individual failures instead of treating the aggregate score as proof of correctness.
Before starting the cases it checks `BASE_URL/health`; an unreachable API or unhealthy database now stops evaluation with a setup error instead of recording every case as blocked.
