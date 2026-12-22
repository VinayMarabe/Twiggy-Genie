# Twiggy Genie API

Independent Hono API for the Twiggy dataset. It uses the existing PostgreSQL tables `restaurants` and `dishes`, with the supporting tables `users`, `profiles`, `api_tokens`, `accounts`, `carts`, `cart_items`, `order_previews`, `orders` and `order_items` expected to be provisioned in the connected database. No database migration is included because Lovable manages schema changes.

## Run

Set `DATABASE_URL` in your environment (never commit it), then run `npm install` and `npm run dev` from this directory. The API listens on port 8787. `GET /health` checks connectivity.

## Main endpoints

- `POST /api/eval/token` accepts `{ "profile": { "diet": "veg", "allergens": ["peanut"], "city": "Bengaluru", "budget": 800 } }`.
- Send the returned token as `Authorization: Bearer …` to `/api/me`, `/api/restaurants`, `/api/restaurants/:id/menu`, `/api/cart`, `/api/cart/items`, and `/api/orders`.
- Add/set cart items with `{ "dishId": "D0001", "quantity": 2, "mode": "add" }`; set quantity to zero to remove.
- Preview with `POST /api/orders/preview`, then place with `{ "confirmationId": "…", "acknowledgeOverBudget": true, "acknowledgeHighValue": true }`.
- Order status events stream from `GET /api/orders/:id/events`.

ETA uses `prep_minutes + round(3 + 2 × km)` and a 6.3 km city-centroid fallback when profile coordinates are absent. `spicy` maps to spice level 4 or higher. Breakfast and dessert categories use name matches in `domain/categories.ts`.

The auth service uses a support `accounts` table for email/password login. The eval token endpoint is intended for the seeded demonstration profile flow. Because schema is Lovable managed, provision the listed support tables through Lovable before enabling this service against Supabase.
