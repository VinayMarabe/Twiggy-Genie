---
name: frontend-design
description: Design tokens, typography, spacing, and visual hierarchy rules for Twiggy Genie's warm Indian food-ordering interface.
---

# Twiggy Genie Frontend Design Skill

## Brand Identity & Palette
Preserve Twiggy Genie's warm, appetizing, food-inspired identity:
- **Background (Warm Cream)**: `oklch(0.982 0.015 77)` (`--background`)
- **Card Surface**: `oklch(1 0 0)` (`--card`)
- **Primary Accent (Twiggy Orange)**: `oklch(0.647 0.193 42)` (`--primary`), hover `oklch(0.589 0.178 42)` (`--primary-hover`)
- **Foreground (Dark Chocolate)**: `oklch(0.273 0.012 49)` (`--foreground`)
- **Secondary Surface**: `oklch(0.956 0.035 66)` (`--secondary`)
- **Safe / Verified Green**: `oklch(0.49 0.115 151)` (`--safe`)

## Typography
- **Display / Headings**: `"Fraunces", serif` (weight 500–600) for warm, editorial food personality.
- **Body / UI**: `"Plus Jakarta Sans", sans-serif` (weights 400–800) for crisp legibility on prices, dietary badges, and controls.
- Avoid all-caps eyebrow clutter above every heading; use eyebrow labels only where they convey real structural metadata (e.g., step counters or simulated preview badges).

## Layout & Component Discipline
- Keep the Scene (`src/components/twiggy/scene/Scene.tsx`) spacious: Raju is the focal point, flanked by contextual props (`MenuBoard`, `NotepadCart`, `BillSlip`).
- Maintain 44px minimum touch targets on all interactive buttons, chips, and icon controls.
- Provide explicit loading, empty, error, and success states with clear next actions.
- Respect `prefers-reduced-motion` via `<MotionConfig reducedMotion="user">` and CSS `@media (prefers-reduced-motion: reduce)`.
