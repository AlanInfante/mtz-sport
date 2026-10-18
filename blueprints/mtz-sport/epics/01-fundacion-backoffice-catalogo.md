# Epic 01: Fundación, Backoffice y Catálogo Público

> Al terminar este epic existe: el proyecto scaffoldeado y verificado contra el sandbox de Mercado
> Pago, el esquema completo de base de datos sembrado, la autenticación de administrador, el CRUD
> admin de catálogo/stock, el catálogo público server-rendered con SEO/JSON-LD desde el día uno, y un
> carrito server-authoritative.

| | |
|---|---|
| **Epic id** | `01-fundacion-backoffice-catalogo` |
| **Tasks** | `E1-T1` … `E1-T14` |
| **Depends on** | nothing — start here |
| **Unlocks** | `02-comercio-contenido-lanzamiento` |
| **Parallel with** | nothing — este epic es la base secuencial del proyecto |

No necesitás ningún otro archivo para completar este epic. Todo lo de abajo está repetido a propósito.

---

## Stack

Next.js 16.4.1 (App Router, Turbopack) · TypeScript 5.9.3 exacto · Tailwind CSS v4 (CSS-first,
`@theme`) · shadcn (copy-in, `--base radix`) · PostgreSQL vía Supabase · Drizzle ORM 0.45.4 exacto +
`postgres` (postgres.js) 3.4.9 · Supabase Auth (`@supabase/supabase-js` + `@supabase/ssr`) solo para
sesión de admin · Vercel.
Gestor de paquetes: `pnpm`. Runtime pinneado en `.nvmrc`. Las versiones exactas de cada dependencia
viven en el lockfile — leerlo, nunca adivinar una versión.

| Tarea | Comando |
|---|---|
| Dev | `pnpm dev` |
| Typecheck | `pnpm typecheck` |
| Lint | `pnpm lint` |
| Test (un archivo) | `pnpm test {ruta}` |
| Migrar | `pnpm db:migrate` |
| Generar migración | `pnpm db:generate` |
| Sembrar | `pnpm db:seed` |
| Levantar Postgres de test | `pnpm test:db:up` |
| Bajar Postgres de test | `pnpm test:db:down` |

**Gate:** `pnpm typecheck && pnpm lint && pnpm test` pasa antes de marcar cualquier tarea de este
epic como terminada.

Si alguna tarea de abajo verifica contra un servicio real, levantarlo primero con el comando de
arriba. El archivo que lo define (`docker-compose.yml`) ya llegó bajo `workspace/` y ya está en la
raíz del proyecto — no lo creás, y nunca sustituyas un fake por el servicio real que la aceptación
nombra.

## Directory subtree

Solo las partes que este epic toca:

```
src/
  db/
    schema.ts         # Drizzle — NUEVO en E1-T3, las 18 tablas de §4 del blueprint
    client.ts          # NUEVO en E1-T3
    seed.ts             # NUEVO en E1-T4
  lib/
    env.ts              # NUEVO en E1-T2 — único punto de lectura de process.env en código de app
    seo.ts               # NUEVO en E1-T11
  server/
    auth/
      session.ts        # NUEVO en E1-T5
      guard.ts           # NUEVO en E1-T5
    catalog/
      queries.ts         # NUEVO en E1-T10
      mutations.ts        # NUEVO en E1-T7, editado en E1-T8 y E1-T9
    audit/
      log.ts              # NUEVO en E1-T9
    cart/
      cart.ts              # NUEVO en E1-T13
app/
  api/
    health/route.ts       # NUEVO en E1-T2
  (admin)/admin/
    login/page.tsx          # NUEVO en E1-T6
    layout.tsx                # NUEVO en E1-T6
    categorias/page.tsx        # NUEVO en E1-T7
    productos/page.tsx          # NUEVO en E1-T8
    productos/[id]/page.tsx      # NUEVO en E1-T8
  (storefront)/
    productos/page.tsx            # NUEVO en E1-T10
    productos/[categorySlug]/page.tsx  # NUEVO en E1-T10
    combos/page.tsx                      # NUEVO en E1-T10
    producto/[slug]/page.tsx              # NUEVO en E1-T11
    combo/[slug]/page.tsx                   # NUEVO en E1-T11
    carrito/page.tsx                         # NUEVO en E1-T14
  proxy.ts                                     # NUEVO en E1-T6
scripts/
  check-mp-sandbox.ts       # NUEVO en E1-T2
tests/
  unit/                       # NUEVO en este epic según haga falta
  integration/schema-constraints.test.ts   # NUEVO en E1-T4
  integration/auth-guard.test.ts             # NUEVO en E1-T5
  integration/admin-*.test.ts                  # NUEVO en E1-T7, E1-T8, E1-T9
  integration/plp-ssr.test.ts                     # NUEVO en E1-T10
  integration/pdp-structured-data.test.ts           # NUEVO en E1-T11
  integration/cart-server-authoritative.test.ts       # NUEVO en E1-T13
  e2e/admin-login.spec.ts                               # NUEVO en E1-T6
  e2e/catalog-seo.spec.ts                                 # NUEVO en E1-T12
  e2e/cart-drawer.spec.ts                                   # NUEVO en E1-T14
```

Cualquier cosa fuera de este subárbol está fuera de alcance. Si una tarea pareciera requerir editar un
archivo no listado acá, detenete y reportá — significa que la frontera del epic está mal.

## Data model touched here

| Entidad | Campos que este epic agrega o lee | Notas |
|---|---|---|
| `category`, `product`, `variant` | todos los campos de §4 del blueprint | esquema completo en E1-T3, CRUD en E1-T7/E1-T8 |
| `combo`, `combo_item` | todos los campos de §4 | solo esquema aquí (E1-T3); el CRUD vive en el Epic 02 |
| `admin_user` | todos los campos de §4 | esquema en E1-T3, fila espejo creada fuera de banda y leída en E1-T5 |
| `cart`, `cart_line` | todos los campos de §4 | esquema en E1-T3, lógica server-authoritative en E1-T13/E1-T14 |
| `audit_log` | `actor_id`, `action`, `target_type`, `target_id`, `metadata`, `created_at` | escrito en E1-T9 |

## Contracts

**Consumed** — nada todavía existe antes de este epic; es el primero.

**Produced** — epics posteriores dependen exactamente de estas firmas:

| Export | Signature | Usado por |
|---|---|---|
| `src/server/auth/guard.ts` → `requireAdmin()` | `() => Promise<{ id: string; email: string }>`, lanza error tipado si no hay sesión admin | `02-comercio-contenido-lanzamiento` (todas las mutaciones admin) |
| `src/server/audit/log.ts` → `writeAuditLog(entry)` | `(entry: { actorId: string; action: string; targetType: string; targetId: string; metadata?: unknown }) => Promise<void>` | `02-comercio-contenido-lanzamiento` |
| `src/server/cart/cart.ts` → `getCartTotals(cartId)` | `(cartId: string) => Promise<{ totalCents: number; currency: string; lines: CartLineView[] }>` | `02-comercio-contenido-lanzamiento` (checkout) |
| `src/db/client.ts` → `db` | cliente Drizzle exportado, pooled | todos los epics siguientes |
| `src/db/schema.ts` → cada tabla exportada | tipos Drizzle inferidos | todos los epics siguientes |

## Conventions that bite in this area

- Drizzle es la única autoridad de esquema — nunca editar el dashboard de Supabase para cambiar una
  columna. Ver `.claude/rules/database.md`.
- `src/lib/env.ts` valida con `zod` solo las variables cuyo paso ya corresponde (tabla de §10 del
  blueprint) — no exigir `CRON_SECRET` en este epic, todavía no hace falta.
- Todo Server Action de catálogo empieza con `await requireAdmin()` antes de tocar la base — nunca
  después.

Reglas completas del proyecto: `CLAUDE.md`. Reglas por área: `.claude/rules/{name}.md`. Ambos están
en la raíz del proyecto — llegaron ahí con la copia del `workspace/` del bundle antes de la tarea uno.

---

## Tasks

Listadas en el mismo orden que `tasks.json`. Ese orden es el orden de construcción — trabajar de
arriba hacia abajo, sin reordenar por prioridad.

### `E1-T1` — Scaffold Next.js project and pin toolchain

**Depends on:** nothing · **Priority:** p0

Correr el scaffold de §10 Bootstrap del blueprint literalmente (`pnpm create next-app@latest . --ts
--app --tailwind --biome --src-dir --use-pnpm`), resolver `ERR_PNPM_IGNORED_BUILDS` con
`pnpm approve-builds --all`, y sobreescribir los pines del scaffold a los exactos de este blueprint
(`typescript@5.9.3`, `@biomejs/biome@2.5.15`). Activar `css.parser.tailwindDirectives: true` en
`biome.json` **antes** del primer `pnpm lint` — si se olvida, el lint falla sobre el `globals.css` que
el propio scaffold generó.

**Files**
- `package.json` — editado por el scaffold y por `pnpm pkg set`, nunca re-emitido
- `tsconfig.json` — editado: `module: "nodenext"`, `allowImportingTsExtensions`, `rewriteRelativeImportExtensions`
- `biome.json` — editado: `css.parser.tailwindDirectives: true`
- `.nvmrc` — nuevo, contenido `24`
- `pnpm-workspace.yaml` — editado: `allowBuilds.sharp: true` (booleano real, no la oración que deja el scaffold)

**Acceptance**

1. **WHEN** `pnpm install --frozen-lockfile` runs on the scaffolded project **THE SYSTEM SHALL** exit
   0 without modifying the lockfile.
2. **WHEN** `pnpm typecheck` runs **THE SYSTEM SHALL** exit 0 with TypeScript pinned to exactly
   5.9.3.
3. **WHEN** `pnpm lint` runs against the scaffold-generated `src/app/globals.css` **THE SYSTEM
   SHALL** exit 0 (requires `css.parser.tailwindDirectives: true` set before this first run).

**Verify**

```bash
pnpm install --frozen-lockfile
pnpm typecheck
pnpm lint
```

**Checkpoint**

```bash
git add -A && git commit -m "E1-T1: scaffold Next.js project and pin toolchain"
git tag step-01a-scaffold-toolchain
```

### `E1-T2` — Add health endpoint and Mercado Pago sandbox smoke test

**Depends on:** `E1-T1` · **Priority:** p0

Crear `app/api/health/route.ts` haciendo un `select 1` real contra la base (no solo "el proceso está
vivo"). Crear `scripts/check-mp-sandbox.ts`: crea una Preference de $1 en modo sandbox con el SDK
oficial `mercadopago`, la lee de vuelta por id, y sale 0. Este es el primer artefacto servible del
proyecto — su propia verificación lo **corre**, no solo lo compila.

**Files**
- `app/api/health/route.ts` — nuevo
- `scripts/check-mp-sandbox.ts` — nuevo
- `src/lib/env.ts` — nuevo, valida `MERCADOPAGO_ACCESS_TOKEN` desde este paso
- `.github/workflows/ci.yml` — nuevo

**Acceptance**

1. **WHEN** `pnpm build` completes and the server starts **THEN** a request to `GET /api/health`
   **THE SYSTEM SHALL** respond 200 with `{ "ok": true }`, having executed a real `select 1` against
   the database.
2. **WHEN** `scripts/check-mp-sandbox.ts` runs with a valid sandbox `MERCADOPAGO_ACCESS_TOKEN` **THE
   SYSTEM SHALL** create a $1 test Preference, read it back by id, and exit 0.
3. **WHEN** `MERCADOPAGO_ACCESS_TOKEN` is unset at boot **THE SYSTEM SHALL** fail startup naming that
   variable, never serve traffic with payments silently broken.

**Verify**

```bash
pnpm build
pnpm exec tsx --env-file=.env scripts/check-mp-sandbox.ts
```

**Checkpoint**

```bash
git add -A && git commit -m "E1-T2: health endpoint and MP sandbox smoke test"
git tag step-01-scaffold
```

### `E1-T3` — Write Drizzle schema and generate first migration

**Depends on:** `E1-T2` · **Priority:** p0

Escribir `src/db/schema.ts` exactamente como en §4 del blueprint (18 tablas, con cada `check` y
`unique` constraint). `drizzle.config.ts` llama `process.loadEnvFile()` antes de leer `DIRECT_URL` —
es un CLI standalone, no hereda el loader de Next. Generar con `pnpm db:generate` (el nombre del
archivo de migración lo decide la herramienta, nunca se nombra a mano) y aplicar con `pnpm db:migrate`.

**Files**
- `src/db/schema.ts` — nuevo
- `drizzle.config.ts` — nuevo
- `src/db/client.ts` — nuevo

**Acceptance**

1. **WHEN** `pnpm db:generate` runs against `src/db/schema.ts` **THE SYSTEM SHALL** emit a migration
   file under `drizzle/` covering all 18 tables (category, product, variant, combo, combo_item,
   customer, cart, cart_line, order, order_line, payment, payment_event, reservation, admin_user,
   banner, testimonial, blog_post, audit_log).
2. **WHEN** `pnpm db:migrate` runs against an empty database **THE SYSTEM SHALL** create all 18
   tables and exit 0.
3. **WHEN** `pnpm db:migrate` runs a second time on the same database **THE SYSTEM SHALL** exit 0 and
   apply no additional changes.

**Verify**

```bash
pnpm test:db:up
pnpm db:generate
pnpm db:migrate
pnpm db:migrate
```

**Checkpoint**

```bash
git add -A && git commit -m "E1-T3: Drizzle schema and first migration"
git tag step-02a-schema-migration
```

### `E1-T4` — Write seed script and schema-constraints integration test

**Depends on:** `E1-T3` · **Priority:** p0

`src/db/seed.ts` también llama `process.loadEnvFile()` al tope. Sembrar los mínimos de §4 del
blueprint. Escribir el test de constraints que prueba que los `check` del esquema realmente rechazan
filas inválidas — no basta con que existan en el SQL, hay que probar que la base los hace cumplir.

**Files**
- `src/db/seed.ts` — nuevo
- `tests/integration/schema-constraints.test.ts` — nuevo

**Acceptance**

1. **WHEN** `pnpm db:seed` runs **THE SYSTEM SHALL** insert at least 12 products with at least one
   variant each, at least 2 combos with their combo_item rows, at least 1 banner, at least 1 published
   testimonial, and at least 1 published blog post.
2. **WHEN** a `cart_line` is inserted with both `variant_id` and `combo_id` null (or both non-null)
   **THE SYSTEM SHALL** reject the write via `chk_cart_line_exactly_one_item`.
3. **WHEN** `stock_reserved` is set above `stock_quantity` on a `variant` row **THE SYSTEM SHALL**
   reject the write via `chk_variant_reserved_lte_stock`.

**Verify**

```bash
pnpm db:seed
pnpm test tests/integration/schema-constraints.test.ts
```

**Checkpoint**

```bash
git add -A && git commit -m "E1-T4: seed script and schema constraints test"
git tag step-02-db-schema
```

### `E1-T5` — Wire Supabase Auth session accessor

**Depends on:** `E1-T4` · **Priority:** p0

`getAdminSession()` lee la cookie de sesión de Supabase y, si existe, busca la fila correspondiente en
`admin_user`. Nunca asumir admin por el solo hecho de tener una sesión de Supabase válida — el rol
vive en la fila espejo, no en el proveedor. `requireAdmin()` envuelve esto y lanza un error tipado
cuando no hay sesión o no hay fila.

**Files**
- `src/server/auth/session.ts` — nuevo
- `src/server/auth/guard.ts` — nuevo

**Acceptance**

1. **WHEN** `getAdminSession()` is called with a valid Supabase cookie session and a matching
   `admin_user` row **THE SYSTEM SHALL** return the actor's id and email.
2. **WHEN** `getAdminSession()` is called with a valid Supabase session but no matching `admin_user`
   row **THE SYSTEM SHALL** return null, never assume admin from session alone.
3. **WHEN** `requireAdmin()` is called with no session **THE SYSTEM SHALL** throw a typed error
   `{ ok: false, error: { code: 'unauthorized' } }`.

**Verify**

```bash
pnpm test tests/integration/auth-guard.test.ts
```

**Checkpoint**

```bash
git add -A && git commit -m "E1-T5: Supabase Auth session accessor"
git tag step-03a-auth-wiring
```

### `E1-T6` — Add admin login page, route guard layout and proxy redirect

**Depends on:** `E1-T5` · **Priority:** p0

`app/(admin)/admin/layout.tsx` hace el primer chequeo de guard (Server Component). `src/proxy.ts`
(Next 16 — reemplaza `middleware.ts`) hace una redirección liviana de conveniencia para `/admin/*` sin
cookie; nunca es el único guard — el layout y cada Server Action vuelven a chequear.

**Files**
- `app/(admin)/admin/login/page.tsx` — nuevo
- `app/(admin)/admin/layout.tsx` — nuevo
- `src/proxy.ts` — nuevo
- `tests/e2e/admin-login.spec.ts` — nuevo

**Acceptance**

1. **WHEN** an anonymous request hits any `/admin/*` route except `/admin/login` **THE SYSTEM SHALL**
   redirect to `/admin/login?next=<original route>`.
2. **WHEN** valid credentials are submitted at `/admin/login` **THE SYSTEM SHALL** create a session
   and redirect to the `next` route.
3. **WHEN** invalid credentials are submitted **THE SYSTEM SHALL** show an error without revealing
   whether the email exists.

**Verify**

```bash
pnpm test:e2e tests/e2e/admin-login.spec.ts
pnpm typecheck
pnpm lint
```

**Checkpoint**

```bash
git add -A && git commit -m "E1-T6: admin login, layout guard, proxy redirect"
git tag step-03-admin-auth
```

### `E1-T7` — Admin CRUD for categories

**Depends on:** `E1-T6` · **Priority:** p1

El formulario de categoría más simple del panel — sirve también como plantilla de estilo para los
CRUD admin que siguen (Server Action + `react-hook-form` + `zod`).

**Files**
- `app/(admin)/admin/categorias/page.tsx` — nuevo
- `src/server/catalog/mutations.ts` — nuevo
- `tests/integration/admin-categories.test.ts` — nuevo

**Acceptance**

1. **WHEN** the operator submits the category form with a valid name and slug **THE SYSTEM SHALL**
   create the category and show it in the list without a manual page reload.
2. **WHEN** the category mutation is called without an admin session **THE SYSTEM SHALL** return
   `{ ok: false, error: { code: 'unauthorized' } }` and write no row.

**Verify**

```bash
pnpm test tests/integration/admin-categories.test.ts
```

**Checkpoint**

```bash
git add -A && git commit -m "E1-T7: admin category CRUD"
git tag step-04a-categories
```

### `E1-T8` — Admin CRUD for products and variants

**Depends on:** `E1-T7` · **Priority:** p0

Publicar un producto sin variantes se rechaza explícitamente — es el criterio literal más importante
de este epic para el operador no técnico. Publicar invalida el tag de caché de catálogo.

**Files**
- `app/(admin)/admin/productos/page.tsx` — nuevo
- `app/(admin)/admin/productos/[id]/page.tsx` — nuevo
- `src/server/catalog/mutations.ts` — editado
- `tests/integration/admin-products-variants.test.ts` — nuevo

**Acceptance**

1. **WHEN** the operator publishes a product with zero variants **THE SYSTEM SHALL** reject
   publication with a clear message naming the missing variant.
2. **WHEN** the operator publishes a product with at least one variant **THE SYSTEM SHALL** mark it
   published and invalidate the catalog cache via `revalidateTag("catalog")`.
3. **WHEN** the operator creates a variant with a duplicate SKU **THE SYSTEM SHALL** reject the write
   at the database unique constraint, surfaced as a typed error.

**Verify**

```bash
pnpm test tests/integration/admin-products-variants.test.ts
```

**Checkpoint**

```bash
git add -A && git commit -m "E1-T8: admin product and variant CRUD"
git tag step-04b-products-variants
```

### `E1-T9` — Admin stock adjustment with audit logging

**Depends on:** `E1-T8` · **Priority:** p1

Cada ajuste de stock escribe en `audit_log` con el valor anterior y nuevo — es la base de confianza
que el operador no técnico necesita para auditar qué pasó.

**Files**
- `src/server/audit/log.ts` — nuevo
- `src/server/catalog/mutations.ts` — editado
- `tests/integration/admin-stock-audit.test.ts` — nuevo

**Acceptance**

1. **WHEN** the operator adjusts a variant's stock quantity **THE SYSTEM SHALL** write an `audit_log`
   row with `action = 'variant.stock_adjusted'`, the real `actor_id`, and the old and new values in
   `metadata`.
2. **WHEN** the stock adjustment would make `stock_reserved` exceed `stock_quantity` **THE SYSTEM
   SHALL** reject the adjustment with a typed error naming the conflict.

**Verify**

```bash
pnpm test tests/integration/admin-stock-audit.test.ts
pnpm typecheck
```

**Checkpoint**

```bash
git add -A && git commit -m "E1-T9: admin stock adjustment with audit logging"
git tag step-04-admin-catalog
```

### `E1-T10` — Server-rendered PLP (products and combos listing)

**Depends on:** `E1-T4` · **Priority:** p0

Esta tarea no depende del CRUD admin (E1-T9) — depende solo de que el esquema y el seed existan
(E1-T4), porque la PLP lee datos ya sembrados mientras el CRUD admin se construye en paralelo
narrativo. `src/server/catalog/queries.ts` es la única capa de lectura pública del catálogo.

**Files**
- `app/(storefront)/productos/page.tsx` — nuevo
- `app/(storefront)/productos/[categorySlug]/page.tsx` — nuevo
- `app/(storefront)/combos/page.tsx` — nuevo
- `src/server/catalog/queries.ts` — nuevo

**Acceptance**

1. **WHEN** `GET /productos` is requested with JavaScript disabled **THE SYSTEM SHALL** render the
   published product list with real prices in the server HTML.
2. **WHEN** a category has no published products **THE SYSTEM SHALL** render an empty state with a
   WhatsApp inquiry link, never a blank table.
3. **WHEN** `GET /productos/[categorySlug]` is requested for a non-existent slug **THE SYSTEM SHALL**
   respond 404.

**Verify**

```bash
pnpm build
pnpm test tests/integration/plp-ssr.test.ts
```

**Checkpoint**

```bash
git add -A && git commit -m "E1-T10: server-rendered PLP"
git tag step-05a-plp
```

### `E1-T11` — Server-rendered PDP with JSON-LD Product/Offer

**Depends on:** `E1-T10` · **Priority:** p0

El JSON-LD se construye en el mismo paso que la página, no después — SEO es la prioridad #1 del
negocio. `offers.availability` debe reflejar el stock real, no un valor fijo.

**Files**
- `app/(storefront)/producto/[slug]/page.tsx` — nuevo
- `app/(storefront)/combo/[slug]/page.tsx` — nuevo
- `src/lib/seo.ts` — nuevo
- `tests/integration/pdp-structured-data.test.ts` — nuevo

**Acceptance**

1. **WHEN** `GET /producto/[slug]` is requested with JavaScript disabled **THE SYSTEM SHALL** render
   the real price and availability in the server HTML.
2. **WHEN** the `<script type="application/ld+json">` block of a published PDP is parsed **THE
   SYSTEM SHALL** contain a `Product` object with `offers.price`, `offers.priceCurrency = "ARS"`, and
   `offers.availability` consistent with real stock.
3. **WHEN** a PDP is requested for a slug that does not exist **THE SYSTEM SHALL** respond 404, never
   an unhandled exception.

**Verify**

```bash
pnpm test tests/integration/pdp-structured-data.test.ts
```

**Checkpoint**

```bash
git add -A && git commit -m "E1-T11: PDP with JSON-LD Product/Offer"
git tag step-05b-pdp-jsonld
```

### `E1-T12` — Core Web Vitals budget and image optimization pass on catalog pages

**Depends on:** `E1-T11` · **Priority:** p1

El rendimiento móvil es la puerta real de adopción (Risk Register del blueprint) — este pase vive
aquí, no en un paso de "pulido" al final.

**Files**
- `tests/e2e/catalog-seo.spec.ts` — nuevo
- `src/components/storefront/ProductCard.tsx` — nuevo

**Acceptance**

1. **WHEN** Lighthouse CI runs against a seeded PDP on a simulated mobile profile **THE SYSTEM
   SHALL** report LCP under 2.5 seconds.
2. **WHEN** a catalog image is rendered **THE SYSTEM SHALL** use `next/image` with explicit
   responsive sizes, never a bare `<img>` tag.

**Verify**

```bash
pnpm test:e2e tests/e2e/catalog-seo.spec.ts
```

**Checkpoint**

```bash
git add -A && git commit -m "E1-T12: Core Web Vitals budget and image optimization"
git tag step-05-catalog-seo
```

### `E1-T13` — Server-authoritative cart actions

**Depends on:** `E1-T12` · **Priority:** p0

El total nunca se confía del cliente — se recalcula desde la base en cada lectura.

**Files**
- `src/server/cart/cart.ts` — nuevo

**Acceptance**

1. **WHEN** a valid add-to-cart request is submitted **THE SYSTEM SHALL** create or update the
   cart_line and return a total recalculated from the database.
2. **WHEN** a tampered request supplies a different unit price than the real variant/combo price
   **THE SYSTEM SHALL** ignore it and return the real total.
3. **WHEN** the `mtz_cart` cookie is missing or its cart has expired **THE SYSTEM SHALL** create a
   new cart rather than failing.

**Verify**

```bash
pnpm test tests/integration/cart-server-authoritative.test.ts
```

**Checkpoint**

```bash
git add -A && git commit -m "E1-T13: server-authoritative cart actions"
git tag step-06a-cart-actions
```

### `E1-T14` — Cart page and drawer UI

**Depends on:** `E1-T13` · **Priority:** p1

Último task del epic — cierra el primer slice vertical completo del storefront público.

**Files**
- `app/(storefront)/carrito/page.tsx` — nuevo
- `src/components/storefront/CartDrawer.tsx` — nuevo
- `tests/e2e/cart-drawer.spec.ts` — nuevo

**Acceptance**

1. **WHEN** the last line is removed from the cart **THE SYSTEM SHALL** show the empty state with a
   "View catalog" button.
2. **WHEN** the cart drawer opens **THE SYSTEM SHALL** list every current line with its real
   recalculated total, never a cached client-side price.

**Verify**

```bash
pnpm typecheck
pnpm lint
pnpm test:e2e tests/e2e/cart-drawer.spec.ts
```

**Checkpoint**

```bash
git add -A && git commit -m "E1-T14: cart page and drawer UI"
git tag step-06-cart
```

---

## Epic acceptance

El epic está terminado cuando cada tarea está `done` **y además**:

1. **WHEN** un visitante navega de `/productos` a una PDP y agrega una variante al carrito **THE
   SYSTEM SHALL** completar el recorrido sin JavaScript roto y con el total del carrito calculado
   server-side.
2. **WHEN** el operador crea una categoría, publica un producto con una variante, y ajusta su stock,
   todo desde `/admin` **THE SYSTEM SHALL** completar las tres acciones sin que el operador edite
   código ni redeployé.

```bash
pnpm typecheck && pnpm lint && pnpm test
pnpm test:e2e tests/e2e/cart-drawer.spec.ts tests/e2e/catalog-seo.spec.ts tests/e2e/admin-login.spec.ts
```

Corridos desde la raíz del proyecto. Ambos criterios son decidibles por estos comandos.

## Pitfalls

- **Confundir el guard de `proxy.ts` con el único chequeo de auth.** `proxy.ts` es una capa de
  conveniencia; cada Server Action admin debe llamar `requireAdmin()` por su cuenta.
- **Olvidar `process.loadEnvFile()` en scripts standalone.** `drizzle.config.ts` y `src/db/seed.ts`
  no heredan el loader de env de Next — sin la llamada explícita, el primer comando que los usa falla
  nombrando una variable "faltante" que en realidad sí existe en `.env`.
- **Publicar un producto sin variante.** El constraint de negocio ("no hay nada que vender") se
  valida en la capa de servicio, no solo en la UI.

## Before moving on

- [ ] Cada tarea de este epic está `done` en `tasks.json` — ninguna quedó `in_progress`.
- [ ] Cada comando `verify` de cada tarea de este epic pasó, no solo el primero.
- [ ] Ningún `verify` fue editado, y ninguno se saltó porque un archivo que nombra no existía.
- [ ] **Cada tarea de este epic tiene su tag de checkpoint en control de versiones** —
      `git tag -l 'step-0[1-6]*'` lista 14 tags, uno por tarea.
- [ ] El comando de gate pasa limpio, corrido desde la raíz del proyecto.
- [ ] Cada contrato "Produced" de arriba existe con la firma indicada.
- [ ] Ningún archivo fuera del subárbol fue modificado.
- [ ] `.env.example` actualizado si este epic agregó una variable — sí: `MERCADOPAGO_ACCESS_TOKEN`,
      `DATABASE_URL`, `DIRECT_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`,
      `SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_SITE_URL`, `TEST_DATABASE_URL` ya estaban en
      `.env.example` desde el bundle.
- [ ] Un commit por tarea, cada uno prefijado con su id de tarea, cada uno seguido de su tag de
      checkpoint.
