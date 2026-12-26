---
name: ui-quality-audit
description: Visual, functional, accessibility, and Playwright verification checklist for Twiggy Genie.
---

# UI Quality Audit Skill

## Verification Checklist
After every implementation phase:
1. **Typecheck & Unit Tests**: Run `npm run typecheck` and `npx vitest run`.
2. **Live Browser Inspection**: Start `npm run dev:web` and inspect actual rendered UI across desktop (`1280x800`) and mobile (`390x844`) viewports.
3. **Zero Console/Page Errors**: Assert no uncaught exceptions or React hydration/runtime errors.
4. **Adaptive Tour Coverage**: Verify all 11 tour steps render cleanly, live spotlights highlight visible elements, missing targets fall back to simulated/explanatory demos, and no demo mutates real cart/orders/regulars.
5. **Accessibility**: Verify keyboard navigation (`Tab`, `Enter`, `Escape`, `ArrowLeft`/`ArrowRight` in tour), visible focus rings, `aria-live` announcements, and `prefers-reduced-motion` support.
