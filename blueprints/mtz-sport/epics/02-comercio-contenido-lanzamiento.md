# Epic 02: Comercio, Contenido y Lanzamiento

> Al terminar este epic existe: checkout completo con reserva de stock, Mercado Pago (Preference,
> webhook firmado e idempotente, refetch-on-webhook) y el camino de efectivo; el flujo de
> cumplimiento de pedidos con comprobante interno; combos y merchandising de home; blog/FAQ con
> sitemap/robots/GSC/GA4; el botón de WhatsApp y los testimonios; y observabilidad + reconciliación
> + el checklist de lanzamiento. MTZ Sport queda listo para vender de verdad.

| | |
|---|---|
| **Epic id** | `02-comercio-contenido-lanzamiento` |
| **Tasks** | `E2-T1` … `E2-T17` |
| **Depends on** | `01-fundacion-backoffice-catalogo` |
| **Unlocks** | nada — es el último epic |
| **Parallel with** | nada — depende enteramente del epic anterior |

No necesitás ningún otro archivo para completar este epic. Todo lo de abajo está repetido a propósito.

---

## Stack

Igual que el Epic 01, con el agregado del SDK oficial `mercadopago` 3.6.1 para Checkout Pro y Sentry
para error tracking. Package manager: `pnpm`. Versiones exactas en el lockfile.

| Tarea | Comando |
|---|---|
| Dev | `pnpm dev` |
| Typecheck | `pnpm typecheck` |
| Lint | `pnpm lint` |
| Test (un archivo) | `pnpm test {ruta}` |
| E2E | `pnpm test:e2e` |
| Reconciliar pagos a mano | `pnpm reconcile:payments` |
| Levantar/bajar Postgres de test | `pnpm test:db:up` / `pnpm test:db:down` |

**Gate:** `pnpm typecheck && pnpm lint && pnpm test` pasa antes de marcar cualquier tarea de este
epic como terminada.

Las tareas de checkout y reconciliación verifican contra el Postgres local de `docker-compose.yml`
(ya en la raíz del proyecto desde el Epic 01) y contra las credenciales **sandbox** de Mercado Pago —
nunca contra producción durante el build.

## Directory subtree

```
src/
  server/
    checkout/
      reservation.ts       # NUEVO en E2-T1
      mercadopago.ts         # NUEVO en E2-T2
      order.ts                 # NUEVO en E2-T2, editado en E2-T4
    orders/
      fulfillment.ts            # NUEVO en E2-T5
      receipt.ts                  # NUEVO en E2-T6
    combos/mutations.ts           # NUEVO en E2-T7
    banners/mutations.ts            # NUEVO en E2-T8
    blog/mutations.ts                 # NUEVO en E2-T10
    observability/
      logger.ts                        # NUEVO en E2-T15
      reconciliation.ts                  # NUEVO en E2-T16
  lib/whatsapp.ts                          # NUEVO en E2-T13
  components/storefront/
    FloatingWhatsAppButton.tsx               # NUEVO en E2-T13
    TestimonialSection.tsx                      # NUEVO en E2-T14
    Carousel.tsx                                  # NUEVO en E2-T9
app/
  api/
    webhooks/mercadopago/route.ts                  # NUEVO en E2-T3
    cron/release-reservations/route.ts                # NUEVO en E2-T1
    cron/reconcile-payments/route.ts                    # NUEVO en E2-T16
  (storefront)/
    checkout/page.tsx                                     # NUEVO en E2-T4
    checkout/exito/page.tsx                                 # NUEVO en E2-T4
    page.tsx                                                  # editado en E2-T9 (home merchandising)
    blog/page.tsx                                               # NUEVO en E2-T11
    blog/[slug]/page.tsx                                          # NUEVO en E2-T11
    sitemap.ts                                                      # NUEVO en E2-T11
    robots.ts                                                         # NUEVO en E2-T11
  (admin)/admin/
    pedidos/page.tsx                                                     # NUEVO en E2-T5
    pedidos/[id]/page.tsx                                                  # NUEVO en E2-T5
    combos/page.tsx                                                         # NUEVO en E2-T7
    combos/[id]/page.tsx                                                      # NUEVO en E2-T7
    banners/page.tsx                                                           # NUEVO en E2-T8
    blog/page.tsx                                                               # NUEVO en E2-T10
    blog/[id]/page.tsx                                                           # NUEVO en E2-T10
    testimonios/page.tsx                                                          # NUEVO en E2-T14
  layout.tsx                                                                        # editado en E2-T12
vercel.json                                                                           # NUEVO en E2-T16
tests/
  integration/reservation-concurrency.test.ts, mercadopago-preference.test.ts,
  mercadopago-webhook.test.ts, cash-checkout.test.ts, order-fulfillment.test.ts,
  receipt-generation.test.ts, admin-combos.test.ts, admin-banners.test.ts,
  admin-blog.test.ts, blog-and-sitemap.test.ts, gsc-ga4-head.test.ts,
  structured-logging.test.ts, reconciliation.test.ts
  e2e/checkout-cash-flow.spec.ts, homepage-merchandising.spec.ts,
  whatsapp-and-testimonials.spec.ts
  unit/whatsapp-link.test.ts
  fixtures/mercadopago-webhook-payment-approved.json
```

Cualquier cosa fuera de este subárbol está fuera de alcance.

## Data model touched here

| Entidad | Campos que este epic agrega o lee | Notas |
|---|---|---|
| `reservation` | todos los campos de §4 | reserva atómica (E2-T1), liberación (cron), confirmación (webhook y camino efectivo) |
| `order`, `order_line` | todos los campos de §4 | creación, snapshot, transición de estado |
| `payment`, `payment_event` | todos los campos de §4 | refetch-on-webhook, ledger de idempotencia |
| `combo`, `combo_item` | todos los campos de §4 (CRUD completo aquí) | stock propio, nunca derivado |
| `banner`, `testimonial`, `blog_post` | todos los campos de §4 | CRUD completo aquí |
| `audit_log` | lectura/escritura adicional: `order.status_changed`, `order.marked_paid_cash` | |

## Contracts

**Consumed** — ya existe, no se reconstruye:

| De | Interfaz | Garantía |
|---|---|---|
| `01-fundacion-backoffice-catalogo` | `requireAdmin()` | lanza error tipado si no hay sesión admin válida |
| `01-fundacion-backoffice-catalogo` | `writeAuditLog(entry)` | escribe una fila en `audit_log` dentro de la misma transacción lógica que la mutación |
| `01-fundacion-backoffice-catalogo` | `getCartTotals(cartId)` | totales siempre recalculados desde la base |
| `01-fundacion-backoffice-catalogo` | `db` (cliente Drizzle) | único camino de acceso a datos |

**Produced** — nada más depende de este epic; es el último.

## Conventions that bite in this area

- El webhook de Mercado Pago **nunca** confía en el `status` del payload — siempre refetchea el pago
  real por id antes de escribir. Ver `.claude/rules/payments.md`.
- La reserva de stock usa un `UPDATE ... WHERE stock_quantity - stock_reserved >= $qty` atómico — no
  un `SELECT` seguido de un `UPDATE` separado, que sería una condición de carrera.
- El descuento por pago en efectivo **nunca** se calcula en código — es una decisión de negocio
  explícita, no un olvido.

Reglas completas del proyecto: `CLAUDE.md`. Reglas por área: `.claude/rules/{name}.md`.

---

## Tasks

### `E2-T1` — Atomic stock reservation with TTL

**Depends on:** `E1-T9`, `E1-T14` · **Priority:** p0

El mecanismo central que evita la sobreventa: un único `UPDATE` condicional que chequea disponibilidad
y reserva en la misma instrucción SQL, sin mantener una transacción abierta durante la espera de
Mercado Pago.

**Files**
- `src/server/checkout/reservation.ts` — nuevo
- `app/api/cron/release-reservations/route.ts` — nuevo
- `tests/integration/reservation-concurrency.test.ts` — nuevo

**Acceptance**

1. **WHEN** two concurrent checkouts compete for the last available unit of a variant **THE SYSTEM
   SHALL** grant exactly one success and one out-of-stock result.
2. **WHEN** a reservation is created **THE SYSTEM SHALL** set `expires_at` 15 minutes ahead and
   increment `stock_reserved` atomically in the same statement that checks availability.
3. **WHEN** `GET /api/cron/release-reservations` runs and finds an expired, uncommitted reservation
   **THE SYSTEM SHALL** release it, decrement `stock_reserved`, and return 200 with the count
   released.
4. **WHEN** the same cron endpoint is called without a valid `CRON_SECRET` bearer token **THE SYSTEM
   SHALL** respond 401 and perform no work.

**Verify**

```bash
pnpm test tests/integration/reservation-concurrency.test.ts
test "$(curl -s -o /dev/null -w '%{http_code}' localhost:3000/api/cron/release-reservations)" = 401
```

**Checkpoint**

```bash
git add -A && git commit -m "E2-T1: atomic stock reservation with TTL"
git tag step-07a-reservation
```

### `E2-T2` — Mercado Pago Preference creation and checkout redirect

**Depends on:** `E2-T1` · **Priority:** p0

`items`, `back_urls`, `notification_url` en la Preference; redirección al `init_point` devuelto.

**Files**
- `src/server/checkout/mercadopago.ts` — nuevo
- `src/server/checkout/order.ts` — nuevo
- `tests/integration/mercadopago-preference.test.ts` — nuevo

**Acceptance**

1. **WHEN** the checkout Server Action runs for an order with `payment_method = 'mercadopago'` **THE
   SYSTEM SHALL** create a Preference with `items`, `back_urls`, and `notification_url`, and return
   its `init_point` URL.
2. **WHEN** the Preference creation call fails **THE SYSTEM SHALL** return a typed error that the
   checkout UI renders as "could not reach Mercado Pago, try again or pay cash".

**Verify**

```bash
pnpm test tests/integration/mercadopago-preference.test.ts
```

**Checkpoint**

```bash
git add -A && git commit -m "E2-T2: Mercado Pago Preference creation"
git tag step-07b-mp-preference
```

### `E2-T3` — Mercado Pago webhook: signature, idempotency, refetch-on-webhook

**Depends on:** `E2-T2` · **Priority:** p0

El fixture `tests/fixtures/mercadopago-webhook-payment-approved.json` es un **input** grabado para el
test, nunca algo contra lo que se diffea una salida — reproduce la forma real del payload para firmar
y enviar en el test, sin depender de la red de Mercado Pago en CI.

**Files**
- `app/api/webhooks/mercadopago/route.ts` — nuevo
- `tests/integration/mercadopago-webhook.test.ts` — nuevo
- `tests/fixtures/mercadopago-webhook-payment-approved.json` — nuevo

**Acceptance**

1. **WHEN** `POST /api/webhooks/mercadopago` receives a payload with an invalid `x-signature` **THE
   SYSTEM SHALL** respond 400 and write zero rows to `payment_event`.
2. **WHEN** the same `provider_event_id` is delivered twice **THE SYSTEM SHALL** respond 200 both
   times and leave exactly one `payment_event` row and the `payment` row count unchanged on the
   second delivery.
3. **WHEN** the webhook receives a notification for an approved payment **THE SYSTEM SHALL** fetch
   the real payment by id from the Mercado Pago API before writing `payment.status`, never trusting
   the webhook body's status field directly.
4. **WHEN** the refetched status is `approved` **THE SYSTEM SHALL** commit the associated
   reservation (set `committed_at`, decrement real `stock_quantity` and `stock_reserved`) and set
   `order.status = 'paid'`.

**Verify**

```bash
pnpm test tests/integration/mercadopago-webhook.test.ts
test "$(curl -s -o /dev/null -w '%{http_code}' -X POST localhost:3000/api/webhooks/mercadopago -H 'x-signature: ts=0,v1=deadbeef' -d '{}')" = 400
```

**Checkpoint**

```bash
git add -A && git commit -m "E2-T3: Mercado Pago webhook signature, idempotency, refetch"
git tag step-07c-mp-webhook
```

### `E2-T4` — Cash payment path and checkout UI

**Depends on:** `E2-T3` · **Priority:** p0

Cierra el paso 7 del blueprint — el tag de esta tarea es el tag oficial del paso.

**Files**
- `app/(storefront)/checkout/page.tsx` — nuevo
- `app/(storefront)/checkout/exito/page.tsx` — nuevo
- `tests/integration/cash-checkout.test.ts` — nuevo
- `tests/e2e/checkout-cash-flow.spec.ts` — nuevo

**Acceptance**

1. **WHEN** the "cash" payment flag is chosen at checkout **THE SYSTEM SHALL** create the order in
   `pending_payment` at full list price with `payment_method = 'cash'`, applying no automatic
   discount.
2. **WHEN** an order is created via the cash path **THE SYSTEM SHALL** commit its reservation
   immediately (there is no online payment moment to anchor it to), decrementing real stock.
3. **WHEN** checkout completes by either path **THE SYSTEM SHALL** redirect to `/checkout/exito`
   showing the order's `public_token` link.

**Verify**

```bash
pnpm test tests/integration/cash-checkout.test.ts
pnpm test:e2e tests/e2e/checkout-cash-flow.spec.ts
```

**Checkpoint**

```bash
git add -A && git commit -m "E2-T4: cash payment path and checkout UI"
git tag step-07-checkout-payments
```

### `E2-T5` — Admin order list and detail with status transitions

**Depends on:** `E2-T4` · **Priority:** p0

La máquina de estado solo permite transiciones adyacentes
(`pending_payment → paid → preparing → ready/out_for_delivery → delivered`, más `cancelled`).

**Files**
- `app/(admin)/admin/pedidos/page.tsx` — nuevo
- `app/(admin)/admin/pedidos/[id]/page.tsx` — nuevo
- `src/server/orders/fulfillment.ts` — nuevo
- `tests/integration/order-fulfillment.test.ts` — nuevo

**Acceptance**

1. **WHEN** the operator attempts to move an order directly from `pending_payment` to `delivered`
   **THE SYSTEM SHALL** reject the transition.
2. **WHEN** an order moves to `cancelled` from any state before `delivered` **THE SYSTEM SHALL**
   release any uncommitted reservation tied to it.
3. **WHEN** the admin order list is requested **THE SYSTEM SHALL** paginate by offset with a
   documented page size, filterable by status.

**Verify**

```bash
pnpm test tests/integration/order-fulfillment.test.ts
```

**Checkpoint**

```bash
git add -A && git commit -m "E2-T5: admin order list/detail and status transitions"
git tag step-08a-order-admin-ui
```

### `E2-T6` — Mark cash order paid and generate internal receipt

**Depends on:** `E2-T5` · **Priority:** p1

El comprobante usa el snapshot de `order_line`, nunca el precio actual del catálogo.

**Files**
- `src/server/orders/receipt.ts` — nuevo
- `tests/integration/receipt-generation.test.ts` — nuevo

**Acceptance**

1. **WHEN** the operator marks a cash order as paid **THE SYSTEM SHALL** set its status to `paid`,
   write an `audit_log` row with `action = 'order.marked_paid_cash'`, and enable the receipt button.
2. **WHEN** a receipt is generated for an order **THE SYSTEM SHALL** use the frozen `order_line`
   name and price snapshot, never the current catalog price.

**Verify**

```bash
pnpm test tests/integration/receipt-generation.test.ts
pnpm typecheck
```

**Checkpoint**

```bash
git add -A && git commit -m "E2-T6: mark cash paid and internal receipt"
git tag step-08-fulfillment
```

### `E2-T7` — Admin CRUD for combos and combo_item

**Depends on:** `E1-T9` · **Priority:** p1

El stock del combo es propio y manual — nunca derivado del stock de sus `variant` componentes
(Decisión #8 del blueprint).

**Files**
- `app/(admin)/admin/combos/page.tsx` — nuevo
- `app/(admin)/admin/combos/[id]/page.tsx` — nuevo
- `src/server/combos/mutations.ts` — nuevo
- `tests/integration/admin-combos.test.ts` — nuevo

**Acceptance**

1. **WHEN** the operator creates a combo with two combo_item rows pointing at existing variants **THE
   SYSTEM SHALL** show "includes: {quantity_label}" on the combo PDP without touching those
   variants' stock.
2. **WHEN** a combo's own `stock_quantity` reaches 0 **THE SYSTEM SHALL** hide its buy button and
   show "out of stock", leaving component variant stock untouched.

**Verify**

```bash
pnpm test tests/integration/admin-combos.test.ts
```

**Checkpoint**

```bash
git add -A && git commit -m "E2-T7: admin combo CRUD"
git tag step-09a-combos-admin
```

### `E2-T8` — Admin CRUD for banners

**Depends on:** `E2-T7` · **Priority:** p1

**Files**
- `app/(admin)/admin/banners/page.tsx` — nuevo
- `src/server/banners/mutations.ts` — nuevo
- `tests/integration/admin-banners.test.ts` — nuevo

**Acceptance**

1. **WHEN** a banner's `active_to` timestamp is in the past **THE SYSTEM SHALL** stop showing it in
   the homepage carousel without the operator manually deactivating it.
2. **WHEN** the operator creates a banner with sort_order 0 **THE SYSTEM SHALL** place it first in
   the carousel.

**Verify**

```bash
pnpm test tests/integration/admin-banners.test.ts
```

**Checkpoint**

```bash
git add -A && git commit -m "E2-T8: admin banner CRUD"
git tag step-09b-banners-admin
```

### `E2-T9` — Homepage merchandising sections

**Depends on:** `E2-T8` · **Priority:** p1

Si no hay ningún combo destacado, la sección correspondiente no se renderiza vacía.

**Files**
- `app/(storefront)/page.tsx` — editado
- `src/components/storefront/Carousel.tsx` — nuevo
- `tests/e2e/homepage-merchandising.spec.ts` — nuevo

**Acceptance**

1. **WHEN** at least one combo has `is_featured = true` **THE SYSTEM SHALL** render the "Combos más
   vendidos" homepage section; when none do, the section **SHALL NOT** render an empty placeholder.
2. **WHEN** at least one product has `is_new = true` **THE SYSTEM SHALL** render it in the "Nuevos"
   homepage section with the badge visible.

**Verify**

```bash
pnpm test:e2e tests/e2e/homepage-merchandising.spec.ts
```

**Checkpoint**

```bash
git add -A && git commit -m "E2-T9: homepage merchandising sections"
git tag step-09-combos-merchandising
```

### `E2-T10` — Admin CRUD for blog posts (Markdown + preview)

**Depends on:** `E1-T12` · **Priority:** p1

Textarea de Markdown con vista previa en vivo — decisión explícita de no usar un editor WYSIWYG
pesado (Decisión #12 del blueprint).

**Files**
- `app/(admin)/admin/blog/page.tsx` — nuevo
- `app/(admin)/admin/blog/[id]/page.tsx` — nuevo
- `src/server/blog/mutations.ts` — nuevo
- `tests/integration/admin-blog.test.ts` — nuevo

**Acceptance**

1. **WHEN** the operator saves a post with `published_at` set **THE SYSTEM SHALL** show it in the
   public `/blog` listing; a draft (`published_at` null) **SHALL NOT** appear there.
2. **WHEN** the operator types Markdown in the body textarea **THE SYSTEM SHALL** render a live
   preview without requiring a page reload.

**Verify**

```bash
pnpm test tests/integration/admin-blog.test.ts
```

**Checkpoint**

```bash
git add -A && git commit -m "E2-T10: admin blog CRUD"
git tag step-10a-blog-admin
```

### `E2-T11` — Public blog routes, sitemap.xml and robots.txt

**Depends on:** `E2-T10` · **Priority:** p1

**Files**
- `app/(storefront)/blog/page.tsx` — nuevo
- `app/(storefront)/blog/[slug]/page.tsx` — nuevo
- `app/(storefront)/sitemap.ts` — nuevo
- `app/(storefront)/robots.ts` — nuevo
- `tests/integration/blog-and-sitemap.test.ts` — nuevo

**Acceptance**

1. **WHEN** `GET /sitemap.xml` is requested **THE SYSTEM SHALL** list every published product, combo,
   and blog post with an absolute canonical URL built from `NEXT_PUBLIC_SITE_URL`.
2. **WHEN** `GET /robots.txt` is requested **THE SYSTEM SHALL** allow crawling of the public
   storefront and disallow `/admin/` and `/api/`.

**Verify**

```bash
pnpm build
pnpm test tests/integration/blog-and-sitemap.test.ts
```

**Checkpoint**

```bash
git add -A && git commit -m "E2-T11: public blog, sitemap, robots"
git tag step-10b-sitemap-robots
```

### `E2-T12` — Google Search Console verification and GA4 wiring

**Depends on:** `E2-T11` · **Priority:** p1

Cierra el paso 10 del blueprint.

**Files**
- `src/app/layout.tsx` — editado
- `tests/integration/gsc-ga4-head.test.ts` — nuevo

**Acceptance**

1. **WHEN** the `<head>` of any public page is inspected **THE SYSTEM SHALL** contain the Google
   Search Console verification meta tag built from `GOOGLE_SITE_VERIFICATION`.
2. **WHEN** the `<head>` of any public page is inspected **THE SYSTEM SHALL** contain the GA4 script
   built from `NEXT_PUBLIC_GA_MEASUREMENT_ID`, loaded without blocking initial render.

**Verify**

```bash
pnpm test tests/integration/gsc-ga4-head.test.ts
```

**Checkpoint**

```bash
git add -A && git commit -m "E2-T12: GSC verification and GA4 wiring"
git tag step-10-content-seo
```

### `E2-T13` — WhatsApp floating button and per-item deep link

**Depends on:** `E1-T12`, `E2-T9` · **Priority:** p1

**Files**
- `src/lib/whatsapp.ts` — nuevo
- `src/components/storefront/FloatingWhatsAppButton.tsx` — nuevo
- `tests/unit/whatsapp-link.test.ts` — nuevo

**Acceptance**

1. **WHEN** the floating WhatsApp button is clicked from any public page **THE SYSTEM SHALL** open a
   `wa.me/<NEXT_PUBLIC_WHATSAPP_NUMBER>` link with a generic greeting message.
2. **WHEN** "Consultar por WhatsApp" is clicked from a product PDP **THE SYSTEM SHALL** open a
   `wa.me` link whose prefilled message includes that product's real name.
3. **WHEN** the same button is clicked from a combo PDP **THE SYSTEM SHALL** include the combo's
   real name, not generic text.

**Verify**

```bash
pnpm test tests/unit/whatsapp-link.test.ts
```

**Checkpoint**

```bash
git add -A && git commit -m "E2-T13: WhatsApp floating button and deep link"
git tag step-11a-whatsapp
```

### `E2-T14` — Admin CRUD for testimonials and homepage trust section

**Depends on:** `E2-T13` · **Priority:** p2

Curado por el admin, sin cola de moderación — no hay submisión pública (Decisión del blueprint §1).

**Files**
- `app/(admin)/admin/testimonios/page.tsx` — nuevo
- `src/components/storefront/TestimonialSection.tsx` — nuevo
- `tests/e2e/whatsapp-and-testimonials.spec.ts` — nuevo

**Acceptance**

1. **WHEN** the operator publishes a testimonial **THE SYSTEM SHALL** show it in the homepage trust
   section ordered by `sort_order`.
2. **WHEN** a testimonial is not published **THE SYSTEM SHALL NOT** appear in the public homepage.

**Verify**

```bash
pnpm test:e2e tests/e2e/whatsapp-and-testimonials.spec.ts
```

**Checkpoint**

```bash
git add -A && git commit -m "E2-T14: testimonials CRUD and trust section"
git tag step-11-whatsapp-testimonials
```

### `E2-T15` — Structured logging and Sentry error tracking

**Depends on:** `E2-T4`, `E2-T6` · **Priority:** p1

**Files**
- `src/server/observability/logger.ts` — nuevo
- `tests/integration/structured-logging.test.ts` — nuevo

**Acceptance**

1. **WHEN** a request passes through any Server Action or Route Handler **THE SYSTEM SHALL** log a
   JSON object containing `request_id`, `event`, and `duration_ms` — never a free-text sentence.
2. **WHEN** a deliberate exception is thrown in a release-configured build **THE SYSTEM SHALL**
   capture it in Sentry with `release` equal to the build SHA, verified by reading the event back
   from Sentry's API by event id.

**Verify**

```bash
pnpm test tests/integration/structured-logging.test.ts
```

**Checkpoint**

```bash
git add -A && git commit -m "E2-T15: structured logging and Sentry"
git tag step-12a-logging-errors
```

### `E2-T16` — Nightly payment reconciliation cron

**Depends on:** `E2-T15` · **Priority:** p1

**Files**
- `src/server/observability/reconciliation.ts` — nuevo
- `app/api/cron/reconcile-payments/route.ts` — nuevo
- `vercel.json` — nuevo
- `tests/integration/reconciliation.test.ts` — nuevo

**Acceptance**

1. **WHEN** `GET /api/cron/reconcile-payments` runs over seeded data with no discrepancies **THE
   SYSTEM SHALL** report zero mismatches.
2. **WHEN** a seeded paid order's `payment` row is deleted and the cron runs again **THE SYSTEM
   SHALL** report exactly one mismatch for that order.
3. **WHEN** the endpoint is called without a valid `CRON_SECRET` bearer token **THE SYSTEM SHALL**
   respond 401 and perform no work.

**Verify**

```bash
pnpm test tests/integration/reconciliation.test.ts
test "$(curl -s -o /dev/null -w '%{http_code}' localhost:3000/api/cron/reconcile-payments)" = 401
```

**Checkpoint**

```bash
git add -A && git commit -m "E2-T16: nightly payment reconciliation cron"
git tag step-12b-reconciliation-cron
```

### `E2-T17` — Pre-launch checklist documented in CLAUDE.md

**Depends on:** `E2-T16` · **Priority:** p2

Última tarea del build. Cierra el paso 12 del blueprint y, con él, el proyecto entero.

**Files**
- `CLAUDE.md` — editado

**Acceptance**

1. **WHEN** `workspace/CLAUDE.md` is read **THE SYSTEM SHALL** contain a pre-launch checklist naming:
   GSC/GA4 verified from their own dashboards, Mercado Pago credentials switched from sandbox to
   production, and every production environment variable set in Vercel.
2. **WHEN** the full test and build gate runs **THE SYSTEM SHALL** exit 0 end to end
   (`pnpm install --frozen-lockfile && pnpm typecheck && pnpm lint && pnpm test && pnpm build`).

**Verify**

```bash
grep -q 'Antes de lanzar' CLAUDE.md
pnpm install --frozen-lockfile && pnpm typecheck && pnpm lint && pnpm test && pnpm build
```

**Checkpoint**

```bash
git add -A && git commit -m "E2-T17: pre-launch checklist"
git tag step-12-observability-launch
```

---

## Epic acceptance

El epic está terminado cuando cada tarea está `done` **y además**:

1. **WHEN** un comprador completa un pedido en efectivo de principio a fin (catálogo → carrito →
   checkout → `/pedido/[token]`) **THE SYSTEM SHALL** dejar una orden consistente, con stock
   comprometido y sin descuento automático aplicado.
2. **WHEN** se fuerza un webhook de Mercado Pago duplicado o con firma inválida **THE SYSTEM SHALL**
   degradarse exactamente como describe §7 del blueprint — nunca una doble escritura, nunca un pago
   confiado sin refetch.

```bash
pnpm typecheck && pnpm lint && pnpm test
pnpm test:e2e tests/e2e/checkout-cash-flow.spec.ts tests/e2e/homepage-merchandising.spec.ts tests/e2e/whatsapp-and-testimonials.spec.ts
```

Corridos desde la raíz del proyecto.

## Pitfalls

- **Confiar en el `status` del payload del webhook.** Siempre refetchear por id antes de escribir
  verdad local.
- **Decrementar stock al pago exitoso en vez de reservar al inicio del checkout.** Garantiza
  sobreventa bajo concurrencia — la reserva (E2-T1) existe exactamente para evitar esto.
- **Agregar lógica de descuento automático por efectivo "ya que estamos".** Es un no-objetivo
  explícito — cualquier paso que lo necesite es un defecto del blueprint, reportar, no construir.

## Before moving on

- [ ] Cada tarea de este epic está `done` en `tasks.json` — ninguna quedó `in_progress`.
- [ ] Cada comando `verify` de cada tarea de este epic pasó, no solo el primero.
- [ ] Ningún `verify` fue editado, y ninguno se saltó porque un archivo que nombra no existía.
- [ ] **Cada tarea de este epic tiene su tag de checkpoint en control de versiones** —
      `git tag -l 'step-0[7-9]*' 'step-1*'` lista 17 tags, uno por tarea.
- [ ] El comando de gate pasa limpio, corrido desde la raíz del proyecto.
- [ ] Ningún archivo fuera del subárbol fue modificado.
- [ ] `.env.example` ya tenía `MERCADOPAGO_WEBHOOK_SECRET`, `CRON_SECRET`,
      `NEXT_PUBLIC_WHATSAPP_NUMBER`, `NEXT_PUBLIC_GA_MEASUREMENT_ID`, `GOOGLE_SITE_VERIFICATION` desde
      el bundle.
- [ ] Un commit por tarea, cada uno prefijado con su id de tarea, cada uno seguido de su tag de
      checkpoint.
- [ ] §20.1 del blueprint (el acceptance gate global) pasa de punta a punta.
