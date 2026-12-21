<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Twiggy Genie architecture
- Keep the app frontend-only: `TwiggyApi` in `src/lib/api.ts` selects an in-memory mock or HTTP client using `VITE_API_BASE_URL`; no real auth, database or LLM is needed for the demo.
- Render agent output from typed `AgentEvent` streams in `src/lib/agent.ts`, so a future SSE endpoint can replace the mock without changing chat components.
- Use Zustand for shared chat/cart/profile UI state and TanStack Query for API operations; TanStack Router is the platform's fixed router and implements the requested screen URLs.
- Revalidate diet, allergens, availability, preview expiry, explicit confirmation and high-value acknowledgement at mock order placement, not only in presentation controls.
- Keep speech behind the `VoiceInput` and `VoiceOutput` interfaces in `src/lib/voice.ts`; the scene and hooks never call the browser speech APIs directly, so a cloud speech service can replace them.
- The scene (`src/components/twiggy/scene`) only renders and maps agent events (`say`, `emotion`, `listen` and the original ones) to animation; confirmation, guardrail and spoken-line rules live in `src/lib/agent.ts` and `src/lib/api.ts`, with `src/lib/store.ts` applying events.
