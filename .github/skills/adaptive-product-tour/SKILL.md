---
name: adaptive-product-tour
description: Architecture for Twiggy Genie's 11-step adaptive onboarding tour using headless Driver.js and isolated simulated React previews.
---

# Adaptive Product Tour Skill

## Core Principle
Never skip a feature because its UI element is conditionally rendered or absent, and never highlight a broken or unrelated fallback element.

## Three Step Modes
1. **LIVE_SPOTLIGHT**: Target `[data-tour="..."]` exists and has a visible bounding box (`getClientRects().length > 0`). Driver.js highlights the live element, scrolls it into view, and renders a custom React popover positioned responsively.
2. **SIMULATED_DEMO**: Target is absent or conditionally rendered (e.g., dish cards before recommendations, cart before items, bill preview, order tracking, kitchen notes). Render real application components (`DishCard`, `ToolTrace`, cart/checkout/tracking views) using isolated mock data inside the tour's stage/popover. Clearly badge as `SIMULATED PREVIEW · DOES NOT CHANGE YOUR ORDER`.
3. **EXPLANATORY**: Concept-level or wrap-up steps (e.g., Meet Raju, Finish & Explore) with Raju's matching expression, concise explanation, and interactive topic checklist.

## Hard Requirements
- **Headless Driver.js**: Use `driver.js` for overlay/spotlight geometry and scroll management (`onPopoverRender` / custom React portal or overlay card) so all UI, accessibility, keyboard navigation (`ArrowRight`, `ArrowLeft`, `Escape`), and reduced-motion behavior match Twiggy Genie's design system.
- **State Isolation**: Simulated interactions (toggling a heart, inspecting a dish, viewing a sample bill) MUST use local/ephemeral state and NEVER mutate `useApp` cart, orders, regulars, or call `api.*` order endpoints.
- **Persistence**: Save step progress and visited steps in `sessionStorage` keyed by `userKey`; support Restart, Resume (Save & exit), Skip, Back, Next, and Finish.
