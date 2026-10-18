---
description: Design tokens and styling conventions for MTZ Sport
paths:
  - "src/components/**"
  - "src/app/globals.css"
---

- All colors reference semantic tokens defined in `src/app/globals.css` (`@theme`). A hex code in a
  component file is a bug.
- Spacing uses only the 4px-based scale (4/8/12/16/24/32/48/64). No arbitrary pixel values.
- Dark mode tokens exist for every semantic token and are defined via
  `@media (prefers-color-scheme: dark)` — there is no manual toggle in v1, so never add theme-cookie
  or `localStorage` persistence logic for it.
- Only one font family (Inter), loaded via `next/font`. Never add a second family without updating
  this rule and the blueprint's Decision Log.
- Only the shadcn primitives listed in the blueprint (button, input, label, select, dialog,
  dropdown-menu, card, table, toast, form, badge, carousel, sheet) are installed. Adding a new one is
  a deliberate decision, not a default.
- Every interactive target is at least 24×24 CSS px (WCAG 2.5.8), and focus is always visible with
  ≥3:1 contrast — never `outline: none` without a replacement.
