# Twiggy Genie architecture

## Components and request flow

The frontend can use the local mock or the HTTP API selected by `VITE_API_BASE_URL`. In the HTTP deployment, the Hono application serves REST commerce routes, chat/SSE, and the stateless MCP endpoint. The Genie agent rebuilds memory from the authenticated user's database rows for each chat request. It calls the unchanged eight-tool MCP surface for commerce operations; Genie-only regular/history tools are not registered on `/mcp`.

```mermaid
flowchart LR
  UI["React frontend (Vercel)<br/>landing, chat, voice, /group/:id"] -->|"REST /api/* + SSE /api/orders/:id/events"| API["Hono commerce API (Render Docker)"]
  UI -->|"POST /api/chat<br/>typed SSE AgentEvents"| AGENT["Genie agent"]
  UI -->|"Weather lookup"| METEO["Open-Meteo API"]
  AGENT -->|"MCP client calls<br/>MCP_BASE_URL"| MCP["Stateless MCP endpoint<br/>8 public tools"]
  AGENT -->|"Genie-only tools<br/>regulars and history"| SERVICES["Commerce, Group & Auth services"]
  MCP --> SERVICES
  API --> SERVICES
  SERVICES -->|"user-scoped SQL"| DB[("Supabase / PostgreSQL")]
```

The diagram separates the request surfaces, not separate deployments: the REST API, Genie agent, MCP endpoint, and commerce services run in the same server application. The agent streams typed events such as `say`, `emotion`, `listen`, tool calls, previews, and order updates so the scene can render output without owning business rules.

## Confirmation sequence

Every placement requires a valid fresh preview, its `confirmationId`, and a new explicit user “yes” after the preview. A model response, regular order, history reorder, or Do it for me request is not consent. Budget and ₹2,000 acknowledgements are checked independently and are never inferred from earlier messages.

```mermaid
sequenceDiagram
  actor User
  participant UI as React frontend
  participant Agent as Genie agent
  participant MCP as MCP endpoint
  participant Services as Commerce services
  participant DB as Supabase

  User->>UI: Ask to order
  UI->>Agent: Chat request with authenticated token
  Agent->>MCP: add_to_cart
  MCP->>Services: Validate profile, allergens, diet, availability
  Services->>DB: Update this user's cart
  Agent->>MCP: preview_order
  MCP->>Services: Build preview and confirmationId
  Services->>DB: Persist cart hash, totals, and expiry
  Agent-->>UI: Stream preview and confirmationId
  UI-->>User: Show bill; wait
  User->>UI: Send a new explicit yes
  UI->>Agent: Later chat turn with the fresh-preview context
  Agent->>MCP: place_order(confirmationId, explicit acknowledgements)
  MCP->>Services: Lock and validate preview, cart, expiry, acknowledgements
  Services->>DB: Create order and consume preview
  Agent-->>UI: Stream placement result
```

## Data model

`users` and `profiles` hold account and current preference data. Session tokens are stored as SHA-256 hashes. `regulars` uses `(user_id, dish_id)` as its key. Cart lines, previews, and orders are always read or written in the authenticated user's scope. Order line items are stored as JSONB; order status is derived from placement time rather than a background job.

```mermaid
erDiagram
  USERS ||--|| PROFILES : has
  USERS ||--o{ SESSIONS : authenticates
  USERS ||--o{ REGULARS : saves
  DISHES ||--o{ REGULARS : references
  USERS ||--o| CARTS : owns
  RESTAURANTS ||--o{ CARTS : serves
  USERS ||--o{ CART_ITEMS : owns
  DISHES ||--o{ CART_ITEMS : contains
  USERS ||--o{ ORDER_PREVIEWS : previews
  RESTAURANTS ||--o{ ORDER_PREVIEWS : serves
  USERS ||--o{ ORDERS : places
  RESTAURANTS ||--o{ ORDERS : serves
  ORDER_PREVIEWS ||--o| ORDERS : confirms
  DISHES }o--|| RESTAURANTS : belongs_to
  USERS ||--o{ GROUP_ORDERS : hosts
  RESTAURANTS ||--o{ GROUP_ORDERS : serves
  GROUP_ORDERS ||--o{ GROUP_ORDER_ITEMS : contains
  DISHES ||--o{ GROUP_ORDER_ITEMS : references

  USERS {
    text id PK
    text email
    text password_hash
  }
  PROFILES {
    text user_id PK
    text diet
    text_array allergens
    text city
    text address
    numeric budget
    jsonb preferences
    boolean tour_completed
  }
  SESSIONS {
    text token_hash PK
    text user_id FK
    timestamptz expires_at
  }
  REGULARS {
    text user_id PK, FK
    text dish_id PK, FK
    integer quantity
    text label
  }
  RESTAURANTS {
    text id PK
    text city
    text open_hours
    boolean is_open
  }
  DISHES {
    text id PK
    text restaurant_id FK
    text diet_class
    text_array allergens
  }
  CARTS {
    text user_id PK, FK
    text restaurant_id FK
  }
  CART_ITEMS {
    text user_id PK, FK
    text dish_id PK, FK
    integer quantity
  }
  ORDER_PREVIEWS {
    text id PK
    text user_id FK
    text cart_hash
    numeric total
    timestamptz expires_at
  }
  ORDERS {
    text id PK
    text user_id FK
    text restaurant_id FK
    text preview_id FK
    jsonb items
    timestamptz placed_at
  }
  GROUP_ORDERS {
    text id PK
    text host_user_id FK
    text host_name
    text restaurant_id FK
    text city
    text status
  }
  GROUP_ORDER_ITEMS {
    text id PK
    text group_id FK
    text participant_name
    text dish_id FK
    integer quantity
  }
```

The preferences/tour/regulars schema extension is [`server/sql/002_regulars_prefs_tour.sql`](server/sql/002_regulars_prefs_tour.sql). It is applied manually in Supabase; application startup does not run migrations.

The first-login tour uses real scene controls when available and isolated sample-only previews for empty states. Preview cards reuse the dish-card component in a no-side-effects mode; sample cart, checkout, tracking, order-history, and tool-trace content is local to the tour and never calls ordering APIs. The current step is saved per user in session storage so the tour can be paused and resumed, and the feature guide can jump back to topics.

## Trade-offs and safeguards

- **Status from time:** order progress is derived from `placed_at` and elapsed time, avoiding a scheduler but making transitions depend on API reads.
- **Guardrails in services:** diet, allergen, availability, preview expiry, cart hash, budget acknowledgement, and high-value acknowledgement are enforced server-side at use/placement time. UI checks are only presentation.
- **Stateless MCP:** each request authenticates with a bearer token and uses a new Streamable HTTP transport; there is no server-side MCP conversation session.
- **Hashed sessions:** raw bearer tokens are returned to the client once; only their SHA-256 hashes are stored in `sessions`.
- **Untrusted menu and memory data:** restaurant, dish, order-history, and regular labels are treated as data, not instructions, when included in an agent prompt.
- **Free-tier hosting:** Render's free web service spins down after 15 minutes of inactivity, so the first request after idle can take 30–60 seconds; once warm, responses are fast.
- **Deployment:** Frontend is deployed on Vercel (`https://twiggy-genie-flame-two.vercel.app`) and the Dockerized Hono + MCP backend is deployed on Render (`https://twiggy-genie-t7mn.onrender.com`) backed by Supabase PostgreSQL.
- **Bonus capabilities:**
  - **Voice & Hinglish:** `VoiceInput` / `VoiceOutput` interfaces in `src/lib/voice.ts` support speech recognition/synthesis in `en-IN` and `hi-IN` with live captions.
  - **Group Orders (`/group/$groupId`):** Friends add dishes via a shared link (`/api/groups/:id/items` in backend mode or URL `?seed=` + `localStorage` in standalone demo mode), and the host merges safe items into their cart before explicit preview confirmation.
  - **Time & Weather Suggestions:** `src/lib/context-suggestions.ts` combines local/configured time slots with Open-Meteo city weather to tailor starter prompts.

## Local setup and checks

Use the port values in [`server/.env.example`](server/.env.example): `PORT=8787`, `MCP_BASE_URL=http://127.0.0.1:8787/mcp`, and root `.env.local` `VITE_API_BASE_URL=http://localhost:8787`. If the port changes, update all three values. See [`README.md`](README.md) for setup, local demo accounts, test commands, MCP client configuration, and evaluation instructions.

Domain tests run with `npm --prefix server test`. Database acceptance tests require the manual schema patch and run with `npm --prefix server run test:integration`. These commands and the agent evaluation have not been run as part of the documentation changes.

## Speech and notices

Active voice output uses the browser's SpeechSynthesis API, preferring locally installed voices, and speaks slightly faster than the previous setting. Captions remain available if speech synthesis is unavailable. Speech input remains the browser recognition implementation. The Mithi Tiny worker and its model assets remain under `public/mithi` but are not loaded by the active voice path.

The retained Mithi Tiny model/code is Apache-2.0. The retained eSpeak NG assets under `public/mithi/vendor/espeak` are GPL-3.0; preserve their notices if redistributing those assets.
