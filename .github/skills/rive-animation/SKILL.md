---
name: rive-animation
description: Guidelines for Rive React integration and honest SVG/CSS/Motion fallback when .riv assets are unavailable.
---

# Rive Animation Skill

## Asset Honesty Rule
- **Never** reference non-existent `.riv` paths or pretend a Rive state machine is active when no `.riv` file exists in `public/`.
- When a `.riv` asset is available, load it via `@rive-app/react-canvas` and bind state machine inputs (`state`, `isSpeaking`, `isListening`, `skinTone`) to `useWaiterState`.
- When `.riv` assets are unavailable (current state), render the high-craft layered SVG + CSS + Framer Motion `WaiterCharacter` fallback with full parity for all 11 states, viseme lip-sync, and reduced-motion support.

## Interface Contract
Keep Raju's renderer behind a clean `RajuAvatar` / `WaiterCharacter` interface taking `{ view: WaiterView; overrideState?: RajuState; size?: "sm" | "md" | "lg" }` so Rive can be dropped in without changing `Scene.tsx` or `FirstLoginTour.tsx`.
