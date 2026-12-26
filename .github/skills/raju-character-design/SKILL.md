---
name: raju-character-design
description: Visual identity, anatomy, expressions, and state-machine mapping for Raju, Twiggy Genie's friendly Indian waiter assistant.
---

# Raju Character Design Skill

## Character Identity (Must Preserve)
- **Appearance**: Friendly Indian male waiter.
- **Hair & Grooming**: Short black hair, expressive eyebrows, signature curved moustache.
- **Attire**: Crisp white collared shirt with orange apron (`--primary`), pocket, and optional notepad/pen props.
- **Skin Tones**: Supports the 3 user-selectable skin tones (`raju-skin-0`, `raju-skin-1`, `raju-skin-2`).

## Required Animation States
Raju must visually express all 11 states, connected to real application events via `useWaiterState`:
1. `idle` — Gentle breathing, occasional blinks, subtle attentive fidgets.
2. `greeting` — Warm smile, welcoming wave, raised brows.
3. `listening` — Slight lean-in, attentive head tilt, ear/mic-level reactivity.
4. `thinking` — Hand near chin/head, upward glance, thoughtful brow.
5. `speaking` — Lip-sync visemes (`useLipSync`) + natural conversational gestures.
6. `recommending` — Pointing toward the menu board / dish cards with an enthusiastic smile.
7. `excited` — Upbeat posture, wide smile, energetic brows (e.g., great match / celebration).
8. `success` — Celebratory pose (thumbs up / fist pump / sparkles) on order placed.
9. `error` — Concerned expression, worried brows, gentle head shake on blocked/failed action.
10. `apologetic` — Sheepish smile/brow tilt when declining or clarifying an issue.
11. `farewell` — Warm bow/wave when wrapping up or pausing.
