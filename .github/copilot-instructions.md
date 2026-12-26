# Twiggy Genie — Copilot & Agent Instructions

## Architecture Rules
- **Frontend-Only Demo Mode**: `TwiggyApi` in `src/lib/api.ts` switches between in-memory mock and HTTP client via `VITE_API_BASE_URL`. Preserve all existing business logic, diet/allergen guardrails, and API contracts.
- **Typed Event Streams**: Agent output flows through `AgentEvent` in `src/lib/agent.ts` and `src/lib/store.ts`.
- **State & Routing**: Zustand (`useApp`, `usePrefs`, `useVoice`) for UI state; TanStack Query for mutations/queries; TanStack Router for `/`, `/chat`, `/orders`, `/profile`, `/onboarding`, `/login`, `/register`.
- **Voice Abstraction**: All speech goes through `VoiceInput` and `VoiceOutput` in `src/lib/voice.ts`.
- **Scene Separation**: `src/components/twiggy/scene/*` renders UI and maps agent/waiter states; business rules live in `src/lib/agent.ts`, `src/lib/api.ts`, and `src/domain/*`.
- **Demo Isolation**: Onboarding tour previews and contextual hints must NEVER mutate real cart, orders, regulars, or trigger backend order placement.

## Project Skills
Refer to `.github/skills/` for domain-specific rules:
- `frontend-design`
- `adaptive-product-tour`
- `raju-character-design`
- `rive-animation`
- `ui-quality-audit`
