# MTZ Sport

Tienda online de suplementos deportivos con entrega local en Castelar, Zona Oeste (Buenos Aires).
Checkout guest-first, Mercado Pago + efectivo, panel admin sin código para el operador.

## Commands

| Task | Command |
|---|---|
| Install | `pnpm install` |
| Dev server | `pnpm dev` — http://localhost:3000 |
| Build | `pnpm build` |
| Typecheck | `pnpm typecheck` |
| Lint / format | `pnpm lint` · `pnpm lint:fix` |
| Unit + integration tests | `pnpm test` · one file: `pnpm test {path/to/file}` |
| E2E | `pnpm test:e2e` |
| DB migrate | `pnpm db:migrate` |
| DB generate migration | `pnpm db:generate` |
| DB studio | `pnpm db:studio` |
| DB seed | `pnpm db:seed` |
| Test Postgres up/down | `pnpm test:db:up` · `pnpm test:db:down` |
| MP sandbox smoke test | `pnpm check:mp-sandbox` |
| Payment reconciliation (manual) | `pnpm reconcile:payments` |

**Gate:** `pnpm typecheck && pnpm lint && pnpm test` must pass before any task is marked done.

Runtime pinned in `.nvmrc` (Node 24). `pnpm@12.11.2` via `packageManager`. Dependency versions live in
the lockfile — read it, never guess one.

## Stack

Next.js 16.4.1 (App Router) · TypeScript 5.9.3 exact · Tailwind v4 (CSS-first) · shadcn (copy-in) ·
PostgreSQL (Supabase) · Drizzle ORM 0.45.4 exact + `postgres` driver · Supabase Auth (admin only) ·
Mercado Pago · Vercel.

## Architecture

**Request path (público):** browser → `src/app/(storefront)/producto/[slug]/page.tsx` (Server
Component) → `src/server/catalog/queries.ts` → `src/db/client.ts` → Postgres. Mutaciones
(agregar al carrito, checkout) van por Server Actions en `src/server/{cart,checkout}/*.ts`, nunca por
un `fetch` del cliente.

**Request path (admin):** browser → `src/app/(admin)/admin/productos/page.tsx` → `requireAdmin()`
(`src/server/auth/guard.ts`) → `src/server/catalog/mutations.ts` → `src/db/client.ts`.

**Capa de datos — regla no negociable:** Drizzle + `postgres` (postgres.js) es el ÚNICO camino de
lectura/escritura para TODAS las tablas de negocio. `@supabase/supabase-js` + `@supabase/ssr` se usan
SOLO para sesión de admin y Storage — nunca para consultar `product`, `order`, etc. El dashboard de
Supabase es de **solo lectura de esquema** — toda migración pasa por Drizzle Kit.

**Boundaries.**

| Layer | May import from | Must never |
|---|---|---|
| `src/app/**` (routes) | `components`, `server`, `lib` | Import `db/` directly |
| `src/components/**` | `lib`, other components | Import `server/` or `db/` |
| `src/server/**` | `db`, `lib` | Import React or anything in `components/` |
| `src/db/**` | nothing internal | Import `server/` |

**Where things live.**

| Concern | Single source of truth |
|---|---|
| DB schema | `src/db/schema.ts` — change here, then `pnpm db:generate && pnpm db:migrate` |
| Env access (app) | `src/lib/env.ts` — validated at boot; never read `process.env` elsewhere in app code |
| Env access (scripts) | `process.loadEnvFile()` at the top of each standalone script/config — Next's loader does not cover them |
| Design tokens | `src/app/globals.css` (`@theme`) — no raw hex or px in components |
| Auth session | `src/server/auth/session.ts` — one `getAdminSession()`, used everywhere |
| Money | `src/lib/money.ts` — integer cents, never floats |

## Module resolution convention

Relative imports inside `src/` and `scripts/` use the **`.ts` extension literally**
(`import { x } from "./foo.ts"`), enabled by `allowImportingTsExtensions: true` and
`rewriteRelativeImportExtensions: true` in `tsconfig.json`. This is decided once, for every loader
(app, tests, scripts, build) — do not reopen it. See `blueprints/mtz-sport/blueprint.md` §19.6 if a
new loader is ever added.

## Code rules

1. **One component per file. Max 300 lines.** Longer means it should be split.
2. **Path alias `@/` → `src/`.** No `../../..` imports.
3. **Server-first.** Components are server by default. `"use client"` only for state/effects/events,
   pushed to the leaf, never the page.
4. **No barrel files.** Import from the source module.
5. **Validate at the edge.** Every Server Action and Route Handler parses input with `zod` v4
   (top-level `z.email()`/`z.uuid()`, `.issues` — never v3-style calls) before touching
   `src/server/`.
6. **Errors return typed results**, not thrown strings: `{ ok: true, data } | { ok: false, error } }`.
7. **Money is always integer cents + a currency column.** Never a float, never in JSON either.
8. **No new dependency without a reason in the commit message.**

## Design system

Tokens defined once in `src/app/globals.css` (`@theme`). Dark mode follows `prefers-color-scheme`
only — no manual toggle in v1 (see blueprint §7 for why).

| Role | Value | Used for |
|---|---|---|
| Primary | `#D71F2B` (logo red; text on it `#FFFFFF`) | Primary buttons, focus ring, accents |
| Inverse | `#15151B` light / `#0C0C10` dark | Header, hero, combos band, footer (logo black) |
| Background | `#F7F7F3` light / `#15151B` dark | Page background |
| Surface | `#FFFFFF` light / `#22222B` dark | Cards, panels |
| Border | `#E5E5E0` light / `#33333D` dark | Dividers, inputs |
| Text | `#15151B` light / `#EDEDE8` dark | Body copy |
| Muted text | `#4B4B57` light / `#9A9AA5` dark | Captions |
| Destructive | `#C8242F` light / `#FF6B6B` dark | Errors, cancel |
| Success | `#15803D` light / `#4ADE80` dark | Confirmations |

- **Type:** Inter (self-hosted via `next/font`); Display/h1/h2 at weight 800.
- **Spacing:** 4px base — 4/8/12/16/24/32/48/64. No arbitrary values.
- **Radius:** 8px inputs, full (pill) for the storefront's call-to-action buttons, 16px cards, full avatars/badges.

## Environment

See `.env.example` for all 13 keys. `SUPABASE_SERVICE_ROLE_KEY`, `MERCADOPAGO_ACCESS_TOKEN`,
`MERCADOPAGO_WEBHOOK_SECRET`, `CRON_SECRET`, `DATABASE_URL`, `DIRECT_URL` are server-only — never
prefix them `NEXT_PUBLIC_`. `.env.example` is committed and stays in sync; `.env*` with real values
never is.

## Rules

| File | Applies to |
|---|---|
| `.claude/rules/database.md` | `src/db/**`, `drizzle/**` |
| `.claude/rules/payments.md` | `src/server/checkout/**`, `app/api/webhooks/**` |
| `.claude/rules/styling-design-system.md` | `src/components/**`, `src/app/globals.css` |
| `.claude/rules/seo-agent-readable.md` | `src/app/(storefront)/**` |

## Non-negotiable

1. Drizzle owns the schema exclusively — never edit the Supabase dashboard's schema editor.
2. Every checkout/webhook mutation goes through the atomic reservation + refetch-on-webhook pattern —
   never trust a client price or a webhook payload's status field directly.
3. Never apply an automatic cash-payment discount in code — it is a manual WhatsApp conversation by
   explicit decision.
4. Never commit secrets, `.env`, or generated build output.
5. Never edit a file in `drizzle/` by hand.
6. Never mark a task done with a failing gate command.

## Tareas comunes para el operador (lenguaje llano)

- **Agregar un producto o combo:** usar el skill `.claude/skills/agregar-producto-o-combo/SKILL.md`,
  o seguir manualmente: entrar a `/admin/productos` → "Nuevo producto" → completar nombre, categoría,
  foto, y agregar al menos una variante con precio y stock → "Publicar". Un combo se carga igual desde
  `/admin/combos`.
- **Marcar un pedido en efectivo como pagado:** `/admin/pedidos` → abrir el pedido → botón "Marcar
  pagado". El comprobante queda disponible después de eso.
- **Agregar un post de blog:** `/admin/blog` → "Nuevo post" → escribir en Markdown (hay vista previa
  en vivo) → poner fecha de publicación para que salga público.
- **Cambiar un banner del home:** `/admin/banners` → editar imagen, texto y fechas de vigencia.

## Antes de lanzar (checklist de pre-lanzamiento)

- [ ] Google Search Console y GA4 verificados de verdad desde sus propios dashboards (no solo el
      código pegado).
- [ ] Credenciales de Mercado Pago cambiadas de sandbox a producción en Vercel.
- [ ] Las 13 variables de entorno de producción están puestas en Vercel (ver `.env.example`).
- [ ] `pnpm install --frozen-lockfile && pnpm typecheck && pnpm lint && pnpm test && pnpm build`
      pasa limpio.
