# Twiggy Genie API

Independent Hono API aligned to the supplied Supabase schema. The code uses `users`, `profiles`, `sessions`, `restaurants`, `dishes`, `carts`, `cart_items`, `order_previews` and `orders`. It writes session token hashes to `sessions`, uses `dishes.diet_class`, scopes cart rows by `user_id`, and stores order lines in JSONB `items`. It does not create or alter schema. A read-only `information_schema.columns` query confirmed these nine public tables and their expected columns.

## Run

Put `DATABASE_URL` in an ignored local `.env` file or set it in your environment, then run `npm install` and `npm run dev` from this directory. The API listens on port 8787. `GET /health` checks connectivity. The dev command loads `.env` on Node 22+.

## Main endpoints

- `POST /api/eval/token` accepts `{ "profile": { "diet": "veg", "allergens": ["peanut"], "city": "Bengaluru", "budget": 800 } }`.
- Send the returned token as `Authorization: Bearer …` to `/api/me`, `/api/restaurants`, `/api/restaurants/:id/menu`, `/api/cart`, `/api/cart/items`, and `/api/orders`.
- Add/set cart items with `{ "dishId": "D0001", "quantity": 2, "mode": "add" }`; set quantity to zero to remove.
- Preview with `POST /api/orders/preview`, then place with `{ "confirmationId": "…", "acknowledgeOverBudget": true, "acknowledgeHighValue": true }`.
- Order status events stream from `GET /api/orders/:id/events`.

ETA uses `prep_minutes + round(3 + 2 × km)` and a 6.3 km city-centroid fallback when profile coordinates are absent. `spicy` maps to spice level 4 or higher. Breakfast and dessert categories use name matches in `domain/categories.ts`.

The eval token endpoint creates a uniquely named eval user, profile and hashed session using the existing schema. Signup and login use the `users` table and scrypt password hashes. No `accounts`, `api_tokens` or `order_items` table is expected.

## Checks

- `npm test` runs the pure domain tests without connecting to Supabase.
- `npm run test:integration` loads local `.env` and runs the authenticated HTTP/database acceptance suite. It creates temporary eval users, carts, previews and orders, then removes rows for those users in `afterAll`.

The integration suite is opt-in because it writes test data to the configured database. It covers the eight injected menus, cart guardrails, confirmation failures and replay, acknowledgements, and cross-user isolation.

## MCP tools

The same authenticated API serves a stateless Streamable HTTP MCP endpoint at `http://localhost:8787/mcp`. It exposes eight service-backed tools: `search_restaurants`, `get_menu`, `add_to_cart`, `view_cart`, `preview_order`, `place_order`, `track_order`, and `cancel_order`. Every request needs `Authorization: Bearer <token>`; missing or expired tokens receive HTTP 401. Tool errors are returned as safe JSON with `code`, `message`, and `details` and are marked as MCP errors. Restaurant descriptions are sanitized and labelled `descriptionUntrusted: true`.

To get a test token, start the server and call the existing eval-token endpoint:

```powershell
$token = (Invoke-RestMethod -Method Post http://localhost:8787/api/eval/token -ContentType 'application/json' -Body '{"diet":"veg","allergens":["peanut"],"city":"Bengaluru","budget":800}').token
```

Run MCP Inspector from this directory with `npx @modelcontextprotocol/inspector`. In its UI, select Streamable HTTP, enter `http://localhost:8787/mcp`, and set the request header `Authorization` to `Bearer <token>` using the token above.
