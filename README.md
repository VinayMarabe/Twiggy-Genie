# Twiggy Genie

A frontend-first mock food-delivery experience: React, TypeScript, Tailwind CSS v4, shadcn/ui, Framer Motion, lucide-react, TanStack Query and Zustand. The platform's fixed TanStack Router implements `/`, `/chat`, `/login`, `/signup`, `/onboarding`, `/profile`, and `/orders` (instead of the spec's React Router).

## Development

```sh
bun install
bun run dev
bun run test --maxWorkers=2
```

## Mock mode

No database, real authentication, payment, or LLM is used. The 25-dish, eight-restaurant catalog, profile, cart and orders are in memory. Reloading resets demo state. The home page opens the demo directly; login and signup screens simulate account flow. Seeded restaurant names, menu prices and delivery timings are fictional. Images use Unsplash with a gradient fallback.

The mock checks allergens, diet, availability, single-restaurant carts, explicit confirmation, preview expiry, and extra acknowledgement above ₹2,000. Tracking advances every eight seconds. Peanut chikki, chicken for vegetarians, closed restaurants, and suspicious dessert restaurant text exercise the guardrail demos.

## Connect your own backend

Set `VITE_API_BASE_URL` to your backend base URL and restart the preview. `src/lib/api.ts` defines `TwiggyApi` and the HTTP adapter. `src/lib/agent.ts` defines the discriminated `AgentEvent` stream; UI state consumes those events in `src/lib/store.ts`.

HTTP contract (JSON bodies and responses use the exported types):

- `POST /login`, `/signup`: `{ email, password }` → `User`
- `POST /profile`: `Profile` → `Profile`
- `POST /search`: `{ query, profile }` → `Dish[]`
- `POST /preview`: `{ cart, profile }` → `OrderPreview`
- `POST /orders`: `{ preview, profile, confirmed, acknowledged }` → `Order`
- `GET /orders` → `Order[]`
- `POST /orders/:id/cancel` → `Order`
- `GET /orders/:id/events`: SSE `data: <Order JSON>\n\n`
- `POST /agent`: `{ message, profile, cart }` → SSE `data: <AgentEvent JSON>\n\n`

The endpoint contracts are proposed integration contracts, not existing services. Your backend must enforce every guardrail and provide production authentication. No API secret should be placed in a `VITE_` variable.
