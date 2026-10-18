# MTZ Sport — Blueprint

> Generado por The Architect el 2026-10-15
> Shape: ecommerce-storefront · `knowledge/shapes/ecommerce-storefront.md`
> Runtime track: ts-node (TypeScript/Node, Next.js full-stack) · `knowledge/runtime-tracks/ts-node.md`
> Emission mode: bundle
> Blueprint version: 1
> Versions last verified: 2026-10-15 — ver §11 para la procedencia de cada paquete

---

## 1. Project Overview & Non-Goals

### Vision

MTZ Sport es una tienda online B2C de suplementos deportivos (creatina, proteína/whey, pre-entrenos,
aminoácidos/beta-alanina, vitaminas, accesorios, snacks proteicos y combos) con entrega local en
Castelar, Zona Oeste (Buenos Aires, Argentina) y retiro en el local — sin envíos al resto del país en
v1. Nace de la experiencia de un deportista y busca una experiencia de compra premium, rápida y de
confianza para gente que entrena CrossFit, gimnasio u otras disciplinas. El objetivo de negocio
central es posicionamiento SEO (palabras clave de alta intención de compra — "creatina", "proteína
whey", "pre-entreno" — combinadas con la zona de entrega) y una conversión de visita a compra lo más
corta posible, con WhatsApp como canal de cercanía y asesoramiento.

Quien administra el día a día del catálogo, el stock, los combos, los banners y el blog **no tiene
perfil técnico**. Esa restricción no es un detalle de UX: determina qué construye cada paso del plan
de obra (§9) y qué entra en el panel de administración.

### Users

| Persona | Qué viene a hacer | Frecuencia |
|---|---|---|
| Comprador final | Buscar y comprar suplementos desde el celular, pagar con Mercado Pago o efectivo, coordinar retiro/envío local | Semanal a mensual |
| Operador del negocio (dueño/equipo) | Cargar productos, combos, banners, posts de blog/FAQ, revisar y marcar pedidos, sin tocar código | Diaria |

### Goals — v1 scope

1. El catálogo público (categorías, productos con variantes, combos) es indexable y renderizado en el
   servidor desde el primer commit, con datos estructurados `Product`/`Offer` en cada PDP.
2. El checkout es "guest-first": cualquiera compra sin crear cuenta, con Mercado Pago Checkout Pro o
   pago en efectivo coordinado por WhatsApp.
3. El panel de administración permite operar el negocio completo (catálogo, stock, combos, banners,
   blog, testimonios, pedidos) sin editar código ni redeployar.
4. El cumplimiento de pedidos es simple y local: retiro en el local o envío dentro de la zona, con un
   estado de pedido claro de principio a fin.
5. El sitio es rápido en celulares de gama media y mantiene SEO como prioridad arquitectónica, no como
   un paso final de pulido.

### Non-Goals — explicitamente fuera de alcance para v1

| No se construye | Por qué no ahora | Revisar cuando |
|---|---|---|
| Facturación electrónica AFIP/ARCA | El sistema emite solo un comprobante interno simple; la facturación fiscal real ocurre fuera del sistema (contador o herramienta aparte) | El negocio necesite automatizar la facturación fiscal |
| Envíos por correo/courier a todo el país | La propuesta de valor v1 es entrega local en Castelar/Zona Oeste; un courier nacional agrega tarifas, zonas, seguimiento y devoluciones | El negocio decida expandir la entrega más allá de Castelar/Zona Oeste |
| Aplicación móvil nativa | El sitio es responsive/mobile-first; no hay presencia planificada en App Store/Play Store | Un canal nativo (push, wallet) se vuelva una necesidad de negocio concreta |
| Multi-depósito / multi-sucursal | Hay un solo local; modelar varias ubicaciones hoy es complejidad sin beneficio | Abra una segunda sucursal |
| Marketplace / vendedores externos | MTZ Sport es siempre el único vendedor | Nunca planificado — este shape pasaría a ser un marketplace, un rediseño completo |
| Reseñas públicas abiertas sin moderación | No hay capacidad de moderación hoy; los testimonios son curados por el admin | Exista capacidad de moderación real |
| Descuento automático por pago en efectivo | Decisión explícita: el descuento en efectivo se coordina manualmente por WhatsApp entre el operador y el cliente, nunca lo calcula el sistema | Nunca planificado salvo pedido explícito futuro del negocio |
| Precios negociados por cliente | Lista de precios única para todos los compradores | El negocio introduzca cuentas mayoristas/B2B |
| Cuentas de cliente con self-service (alta/login para compradores) | El historial de pedido de invitado se resuelve con el enlace/token de `/pedido/[token]` enviado tras la compra; no hay presión de negocio para un login de comprador en v1 | La tasa de recompra justifique un login de comprador con historial multi-pedido |
| Toggle manual de modo oscuro | Ambos sets de tokens (claro/oscuro) existen desde el día uno, pero el cambio sigue la preferencia del sistema operativo (`prefers-color-scheme`) sin botón explícito, para no gastar presupuesto de construcción en persistencia de preferencia | El analytics muestre uso significativo de modo oscuro o un usuario lo pida explícitamente |

**El builder no debe implementar nada de esta tabla**, aunque parezca un agregado menor mientras
trabaja en un paso adyacente. Si un paso del plan de obra pareciera requerir un no-objetivo, eso es un
defecto del blueprint — hay que detenerse y reportarlo, no expandir el alcance.

### Success metrics

| Métrica | Objetivo | Cómo se mide |
|---|---|---|
| Core Web Vitals (LCP) en PDP, 4G simulado | < 2.5s en el percentil 75 | Lighthouse CI en el pipeline, cada PR que toca `(storefront)/` |
| Páginas indexadas en Google Search Console | Crecimiento sostenido mes a mes desde el lanzamiento | GSC, revisión mensual manual (no es un gate de build) |
| Tasa de conversión visita → compra | Medible desde el lanzamiento; mejora trimestral | GA4, evento `purchase` sobre `session_start` |
| Pedidos resueltos sin intervención manual del operador fuera del panel | 100% de los pedidos quedan registrados y gestionables desde `/admin/pedidos` | Auditoría manual mensual contra WhatsApp/efectivo |

---

## 2. Tech Stack

**Runtime track: ts-node (TypeScript/Node.js, Next.js full-stack).** Esta tabla nombra *decisiones*,
no versiones — cada versión vive únicamente en §11.

Los pines vienen de la verificación en vivo realizada en esta sesión el 2026-10-15 (equivalente a un
reporte de `stack-researcher`), que es la autoridad. `knowledge/runtime-tracks/ts-node.md` (última
verificación 2026-07-27) actúa solo como respaldo para lo que esa verificación no hubiera resuelto —
ningún paquete de este stack cayó en ese caso: los 17 paquetes de runtime/desarrollo fueron
verificados explícitamente hoy.

| Capa | Elección | Por qué esta, sobre qué alternativa |
|---|---|---|
| Lenguaje / runtime | TypeScript 5.9.3 sobre Node.js 24.22.0 LTS | TypeScript 7.0.2 (Go-native) todavía no tiene API de compilador programático estable y Next.js solo lo soporta detrás de una flag experimental — ver Decisión #1 en §20.3 |
| Framework | Next.js 16.4.1, App Router, Turbopack | SSR/ISR por ruta, route handlers para el webhook, un solo deploy — exactamente lo que pide un storefront SEO-crítico |
| Estilos | Tailwind CSS v4 (CSS-first, `@theme`) | Sin naming, sin CSS muerto, el token system vive en CSS nativo y es portable |
| Capa de componentes | shadcn CLI (copy-in), restyleado a los tokens de MTZ Sport | Control total del código, sin treadmill de upgrade; **nunca** `shadcn-ui` (paquete deprecado) — ver Decisión #3 |
| Base de datos | PostgreSQL gestionado por Supabase | Un solo proveedor cubre DB + Auth + Storage; usamos Supabase solo para Auth/Storage, nunca como segundo camino de consulta — ver "Arquitectura de acceso a datos" abajo |
| ORM / acceso a datos | Drizzle ORM 0.45.4 + `postgres` (postgres.js) 3.4.9, contra la cadena de conexión de Supabase Postgres | Drizzle es la única autoridad de esquema; el editor de esquema del dashboard de Supabase es de solo lectura desde el día uno — ver Decisión #2 (drizzle v1 es release candidate, rechazado) |
| Auth | Supabase Auth (`@supabase/supabase-js` + `@supabase/ssr`), rol único `admin` | Solo hay una identidad administrativa (dueño/staff); el checkout es guest-first, así que no hace falta un proveedor de auth de alto costo para compradores |
| Trabajo en segundo plano | Vercel Cron (2 rutas `GET` idempotentes) | Volumen bajo, sin necesidad de una cola dedicada — ver `knowledge/capabilities/deployment.md` |
| Pagos | Mercado Pago (SDK oficial `mercadopago` 3.6.1) — Checkout Pro + webhook firmado | Único método de pago online relevante para Argentina; el flag "efectivo" cubre el pago presencial coordinado por WhatsApp |
| Almacenamiento de archivos | Supabase Storage | Fotos de producto, banners, imágenes de blog/testimonios — mismo proveedor que Auth, sin servicio adicional |
| Email / notificaciones | Ninguno en v1 (NOT APPLICABLE) | El canal de cercanía es WhatsApp (`wa.me`), no email transaccional; revisar si el negocio pide confirmaciones por correo |
| Hosting | Vercel | Framework-nativo para Next.js, preview deploys por PR, cero configuración adicional |
| Gestor de paquetes | pnpm 12.11.2 | Del runtime track; `node_modules` estricto evita dependencias fantasma |

### Arquitectura de acceso a datos (decisión explícita, no implícita)

**Drizzle + `postgres` (postgres.js) es el único camino de lectura/escritura para TODOS los datos de
la aplicación** — catálogo, carrito, pedidos, combos, blog, banners, testimonios, auditoría — contra
la cadena de conexión de Supabase Postgres: una **pooled** para el runtime de la app y una **directa**
(`DIRECT_URL`) reservada para migraciones. `@supabase/supabase-js` + `@supabase/ssr` se usan
**únicamente** para sesión/autenticación del admin y Storage (fotos de producto, banners) — **nunca**
como un segundo camino de consulta hacia las mismas tablas que administra Drizzle. Nunca correr dos
sistemas de migración contra una base: el editor de esquema del dashboard de Supabase es de solo
lectura desde el día uno — esto se repite literalmente en `workspace/CLAUDE.md`.

### Compatibility check

Verificado contra `knowledge/stack-compatibility.md` — ninguna de las combinaciones conocidas como
problemáticas de esa tabla aplica a este stack. El único riesgo nombrado ahí que SÍ aplica a este
track — el linter que no puede parsear las reglas `@theme` de Tailwind v4 hasta activar
`css.parser.tailwindDirectives` en Biome — está resuelto en §10 Bootstrap y en el `biome.json` emitido
en §19.6, en el mismo paso que instala Biome, antes del primer `lint`.

---

## 3. Directory Structure

```
mtz-sport/
  src/
    app/
      (storefront)/                      # grupo de rutas público — SSR/ISR, cacheable
        page.tsx                         # home: hero carousel, destacados, combos, nuevos, testimonios
        productos/
          page.tsx                       # PLP general
          [categorySlug]/page.tsx        # PLP por categoría
        producto/[slug]/page.tsx         # PDP — JSON-LD Product/Offer, SSR
        combos/page.tsx                  # PLP de combos
        combo/[slug]/page.tsx            # PDP de combo
        carrito/page.tsx                 # dinámico, no-store
        checkout/page.tsx                # dinámico, no-store
        checkout/exito/page.tsx          # post-pago / post-orden
        checkout/error/page.tsx
        pedido/[token]/page.tsx          # estado de pedido visible para invitados
        blog/page.tsx
        blog/[slug]/page.tsx
        sitemap.ts                       # Next.js sitemap generator
        robots.ts                        # Next.js robots generator
      (admin)/
        admin/
          layout.tsx                     # shell admin + guard de sesión server-side
          login/page.tsx
          page.tsx                       # dashboard simple
          categorias/page.tsx
          productos/page.tsx
          productos/[id]/page.tsx
          combos/page.tsx
          combos/[id]/page.tsx
          banners/page.tsx
          testimonios/page.tsx
          blog/page.tsx
          blog/[id]/page.tsx
          pedidos/page.tsx
          pedidos/[id]/page.tsx
      api/
        health/route.ts                  # health check profundo (DB)
        webhooks/mercadopago/route.ts    # firmado, idempotente — único Route Handler de dinero
        cron/release-reservations/route.ts  # GET, guardado por CRON_SECRET
        cron/reconcile-payments/route.ts    # GET, guardado por CRON_SECRET
      layout.tsx
      globals.css                        # @theme de Tailwind v4 — tokens primitivos y semánticos
    components/
      ui/                                 # primitivas shadcn copiadas — editar libremente
      storefront/                        # ProductCard, ComboCard, Carousel, WhatsAppButton, TestimonialCard...
      admin/                              # DataTable, formularios admin
    lib/
      env.ts                             # zod-parsed process.env — único punto de lectura de env
      money.ts                           # integer minor units, nunca floats
      whatsapp.ts                        # construcción de enlaces wa.me con mensaje prellenado
      seo.ts                             # helpers de JSON-LD y metadata
    server/
      auth/
        session.ts                      # getAdminSession() — único accesor de sesión
        guard.ts                         # requireAdmin()
      catalog/
        queries.ts                       # lecturas públicas de categoría/producto/variante
        mutations.ts                     # CRUD admin de categoría/producto/variante/stock
      combos/
        queries.ts
        mutations.ts
      cart/
        cart.ts                          # carrito server-authoritative: add/update/remove, totales
      checkout/
        reservation.ts                   # reserva atómica de stock con TTL
        mercadopago.ts                   # cliente MP, creación de Preference, verificación de firma
        order.ts                         # creación de orden desde webhook y desde el camino "efectivo"
      orders/
        fulfillment.ts                   # transiciones de estado
        receipt.ts                       # comprobante interno simple
      banners/mutations.ts
      testimonials/mutations.ts
      blog/
        queries.ts
        mutations.ts
      audit/log.ts                       # registro de acciones admin
      observability/
        logger.ts                       # logger JSON estructurado con request_id
        reconciliation.ts                # job de reconciliación nocturna MP ↔ local
    db/
      schema.ts                          # Drizzle — única fuente de verdad del esquema
      client.ts                          # cliente exportado (pooled)
      seed.ts                            # script de semillas — tsx --env-file=.env
    proxy.ts                             # Next 16 (reemplaza middleware.ts) — redirección liviana /admin/*
  drizzle/                               # migraciones SQL generadas — committed, nunca a mano
  tests/
    unit/                                # lógica pura: money, reservation, entitlements de rol
    integration/                         # Postgres real (docker-compose), server/* contra la DB
    e2e/                                 # Playwright — journeys críticos
    fixtures/                            # payloads de webhook MP de ejemplo, factories
    setup.ts                             # carga .env para vitest — `tests/setup.ts`
  scripts/
    check-mp-sandbox.ts                  # smoke test de credenciales MP sandbox (paso 1)
  public/
  docker-compose.yml                     # Postgres local para tests de integración — NUNCA para prod
  vercel.json                            # crons: release-reservations, reconcile-payments
  biome.json
  vitest.config.ts
  playwright.config.ts
  drizzle.config.ts
  tsconfig.json
  next.config.ts
  package.json                           # autor: el scaffold de §10, editado en el mismo paso
  .nvmrc
  .env.example
  .gitignore
  CLAUDE.md
  AGENTS.md
  .claude/
    settings.json
    skills/
      agregar-producto-o-combo/SKILL.md
      checklist-seo/SKILL.md
    rules/
      database.md
      payments.md
      styling-design-system.md
      seo-agent-readable.md
  blueprints/                           # ESTE bundle, vive dentro del repo del proyecto — ver §19.6
    mtz-sport/...
```

**Reglas de frontera**
- Nada en `src/app/**` importa directamente de `src/db/**`. Las rutas y componentes de servidor pasan
  siempre por `src/server/**`, que es la única capa que conoce Drizzle.
- `src/components/**` nunca importa de `src/server/**` ni de `src/db/**` — solo recibe props serializables.
- `src/server/auth/session.ts` es el único lugar que lee la sesión de Supabase; ningún handler ni
  Server Action lee la cookie directamente.
- `src/lib/env.ts` es el único punto de lectura de `process.env` en código de aplicación; los scripts
  standalone (`scripts/`, `src/db/seed.ts`, `drizzle.config.ts`) cargan el entorno ellos mismos con
  `process.loadEnvFile()` — ver §19.6, *Cada herramienta que lee variables de entorno necesita un
  cargador*.
- `drizzle/` nunca se edita a mano — el nombre de cada migración lo decide `drizzle-kit generate`
  (ver §9, regla sobre archivos generados); ningún paso de §9 nombra un archivo de migración literal.

**Convención de resolución de módulos.** Este proyecto usa la convención única del runtime track:
especificadores relativos `.ts`, con `allowImportingTsExtensions` y `rewriteRelativeImportExtensions`
activados en `tsconfig.json`. Está reconciliada contra cada contexto que carga módulos en §19.6,
*Resolution convention matrix* — no se repite ni se reabre en ningún otro punto del blueprint.

**Cada ruta de salida dibujada en este árbol es un valor que algún archivo emitido también declara**
— ver §19.6, *Cross-artifact value reconciliation*, donde está la tabla con la fuente única de cada
una (puerto, ruta del webhook, nombre del paquete, directorio de build).

**Origen de cada archivo de este árbol:** o lo crea un paso de §9 (aparece en su lista **Archivos** y
en el `files[]` de la tarea correspondiente en `tasks.json`), o se emite como archivo real bajo
`workspace/` en §19 y llega al proyecto con la copia única que corre antes del paso 1. Ningún archivo
de este árbol existe "porque sí" — ver §19.6 para los de la segunda categoría.

---

## 4. Data Model

### Entities

**`category`** — agrupador de navegación del catálogo público; también usado para la categoría
especial de combos.

| Campo | Tipo | Restricciones | Notas |
|---|---|---|---|
| `id` | uuid | PK, default `gen_random_uuid()` | |
| `name` | text | not null | |
| `slug` | text | not null, unique | URL de la PLP |
| `sort_order` | integer | not null, default 0 | orden manual en el menú |
| `is_combo_category` | boolean | not null, default false | combos se listan como su propia categoría |
| `created_at` | timestamptz | not null, default now() | |
| `updated_at` | timestamptz | not null, default now() | mantenido por trigger |

**`product`** — contenedor de marketing; no es vendible por sí mismo (lo vendible es `variant`).

| Campo | Tipo | Restricciones | Notas |
|---|---|---|---|
| `id` | uuid | PK | |
| `category_id` | uuid | FK → `category.id`, not null | |
| `name` | text | not null | |
| `slug` | text | not null, unique | |
| `description` | text | nullable | |
| `brand` | text | nullable | |
| `primary_image_url` | text | nullable | Supabase Storage |
| `gallery_urls` | text[] | not null, default `'{}'` | Supabase Storage |
| `seo_title` | text | nullable | |
| `seo_description` | text | nullable | |
| `is_published` | boolean | not null, default false | |
| `is_new` | boolean | not null, default false | badge "Nuevo" |
| `deleted_at` | timestamptz | nullable | soft delete |
| `created_at` / `updated_at` | timestamptz | not null | |

**`variant`** — la unidad vendible real bajo un `product`.

| Campo | Tipo | Restricciones | Notas |
|---|---|---|---|
| `id` | uuid | PK | |
| `product_id` | uuid | FK → `product.id`, not null | |
| `sku` | text | not null, unique | |
| `option_label` | text | not null | ej. "500g - Chocolate" |
| `price_cents` | integer | not null, check > 0 | unidad mínima de moneda |
| `currency` | text | not null, default `'ARS'` | |
| `stock_quantity` | integer | not null, default 0, check >= 0 | |
| `stock_reserved` | integer | not null, default 0, check >= 0 | |
| `is_active` | boolean | not null, default true | |
| `created_at` / `updated_at` | timestamptz | not null | |

Constraint adicional: `check (stock_reserved <= stock_quantity)`. Disponible = `stock_quantity -
stock_reserved`, nunca una columna almacenada — se calcula en cada lectura.

**`combo`** — entidad vendible propia, con precio y stock gestionados manualmente (Decisión §20.3 #8).

| Campo | Tipo | Restricciones | Notas |
|---|---|---|---|
| `id` | uuid | PK | |
| `name` | text | not null | |
| `slug` | text | not null, unique | |
| `price_cents` | integer | not null, check > 0 | |
| `currency` | text | not null, default `'ARS'` | |
| `stock_quantity` | integer | not null, default 0, check >= 0 | gestionado a mano por el admin, NO derivado de `variant` |
| `stock_reserved` | integer | not null, default 0, check >= 0 | |
| `savings_cents` | integer | not null, default 0 | "ahorrás $X" — calculado y guardado al editar el combo |
| `primary_image_url` | text | nullable | |
| `seo_title` / `seo_description` | text | nullable | |
| `is_published` | boolean | not null, default false | |
| `is_featured` | boolean | not null, default false | sección "combos más vendidos" |
| `deleted_at` | timestamptz | nullable | soft delete |
| `created_at` / `updated_at` | timestamptz | not null | |

Constraint: `check (stock_reserved <= stock_quantity)`.

**`combo_item`** — join de solo-display; nunca decrementa `variant.stock_quantity`.

| Campo | Tipo | Restricciones | Notas |
|---|---|---|---|
| `id` | uuid | PK | |
| `combo_id` | uuid | FK → `combo.id`, not null | |
| `variant_id` | uuid | FK → `variant.id`, not null | solo para mostrar "incluye: Creatina 300g" |
| `quantity_label` | text | not null | ej. "1x Creatina 300g" |
| `sort_order` | integer | not null, default 0 | |

**`cart`** — anónimo, atado a cookie, expirable.

| Campo | Tipo | Restricciones | Notas |
|---|---|---|---|
| `id` | uuid | PK | |
| `session_token` | text | not null, unique | valor de la cookie `mtz_cart` |
| `customer_id` | uuid | FK → `customer.id`, nullable | nunca requerido para comprar |
| `expires_at` | timestamptz | not null | |
| `created_at` / `updated_at` | timestamptz | not null | |

**`cart_line`**

| Campo | Tipo | Restricciones | Notas |
|---|---|---|---|
| `id` | uuid | PK | |
| `cart_id` | uuid | FK → `cart.id`, not null | |
| `variant_id` | uuid | FK → `variant.id`, nullable | |
| `combo_id` | uuid | FK → `combo.id`, nullable | |
| `quantity` | integer | not null, check > 0 | |
| `created_at` / `updated_at` | timestamptz | not null | |

Constraint: `check (num_nonnulls(variant_id, combo_id) = 1)` — exactamente uno de los dos.

**`order`** — snapshot inmutable al momento de compra.

| Campo | Tipo | Restricciones | Notas |
|---|---|---|---|
| `id` | uuid | PK | |
| `public_token` | text | not null, unique | para `/pedido/[token]`, distinto del `id` |
| `customer_id` | uuid | FK → `customer.id`, nullable | pedidos de invitado no tienen fila |
| `customer_name` | text | not null | |
| `phone` | text | not null | |
| `email` | text | nullable | |
| `fulfillment_mode` | text | not null, check in (`pickup`, `local_delivery`) | |
| `delivery_address` | text | nullable, requerido a nivel de aplicación si `fulfillment_mode = 'local_delivery'` | |
| `payment_method` | text | not null, check in (`mercadopago`, `cash`) | |
| `status` | text | not null, default `'pending_payment'`, check in (`pending_payment`,`paid`,`preparing`,`ready`,`out_for_delivery`,`delivered`,`cancelled`) | |
| `total_cents` | integer | not null, check >= 0 | |
| `currency` | text | not null, default `'ARS'` | |
| `notes` | text | nullable | |
| `created_at` / `updated_at` | timestamptz | not null | |

**`order_line`** — snapshot de nombre/precio, nunca join en vivo.

| Campo | Tipo | Restricciones | Notas |
|---|---|---|---|
| `id` | uuid | PK | |
| `order_id` | uuid | FK → `order.id`, not null | |
| `item_type` | text | not null, check in (`variant`,`combo`) | |
| `item_id` | uuid | not null, **sin FK** | referencia informativa, no vínculo vivo |
| `name_snapshot` | text | not null | |
| `unit_price_cents` | integer | not null | |
| `currency` | text | not null | |
| `quantity` | integer | not null, check > 0 | |
| `created_at` | timestamptz | not null | |

**`payment`**

| Campo | Tipo | Restricciones | Notas |
|---|---|---|---|
| `id` | uuid | PK | |
| `order_id` | uuid | FK → `order.id`, not null | |
| `provider` | text | not null, default `'mercadopago'` | |
| `provider_payment_id` | text | nullable | se completa tras el refetch |
| `provider_preference_id` | text | nullable | |
| `status` | text | not null | refleja el estado real del pago en MP |
| `amount_cents` | integer | not null | |
| `currency` | text | not null | |
| `created_at` / `updated_at` | timestamptz | not null | |

**`payment_event`** — el ledger de idempotencia.

| Campo | Tipo | Restricciones | Notas |
|---|---|---|---|
| `id` | uuid | PK | |
| `payment_id` | uuid | FK → `payment.id`, nullable | se vincula tras resolver el pago real |
| `provider` | text | not null, default `'mercadopago'` | |
| `provider_event_id` | text | not null | |
| `event_type` | text | nullable | |
| `raw_payload` | jsonb | not null | payload crudo del webhook, para auditoría |
| `processed_at` | timestamptz | nullable | |
| `created_at` | timestamptz | not null | |

Constraint: `unique (provider, provider_event_id)`.

**`reservation`** — mecanismo de reserva de stock con TTL (Decisión §20.3 #9).

| Campo | Tipo | Restricciones | Notas |
|---|---|---|---|
| `id` | uuid | PK | |
| `cart_id` | uuid | FK → `cart.id`, nullable | |
| `order_id` | uuid | FK → `order.id`, nullable | |
| `variant_id` | uuid | FK → `variant.id`, nullable | |
| `combo_id` | uuid | FK → `combo.id`, nullable | |
| `quantity` | integer | not null, check > 0 | |
| `expires_at` | timestamptz | not null | |
| `released_at` | timestamptz | nullable | liberada por expiración o pago fallido |
| `committed_at` | timestamptz | nullable | confirmada por pago aprobado u orden en efectivo |
| `created_at` | timestamptz | not null | |

Constraint: `check (num_nonnulls(variant_id, combo_id) = 1)`.

**`customer`** — cuenta opcional, espejo de Supabase Auth (JIT, sin flujo de alta propio en v1).

| Campo | Tipo | Restricciones | Notas |
|---|---|---|---|
| `id` | uuid | PK, = id de usuario de Supabase Auth | |
| `email` | text | not null, unique | |
| `name` | text | nullable | |
| `phone` | text | nullable | |
| `created_at` / `updated_at` | timestamptz | not null | |

**`admin_user`** — identidad administrativa separada del comprador (rol único `admin`).

| Campo | Tipo | Restricciones | Notas |
|---|---|---|---|
| `id` | uuid | PK, = id de usuario de Supabase Auth | |
| `email` | text | not null, unique | |
| `name` | text | nullable | |
| `role` | text | not null, default `'admin'`, check in (`admin`) | única fila posible hoy — ver §8 |
| `created_at` / `updated_at` | timestamptz | not null | |

**`banner`**

| Campo | Tipo | Restricciones | Notas |
|---|---|---|---|
| `id` | uuid | PK | |
| `image_url` | text | not null | |
| `headline` | text | not null | |
| `subtext` | text | nullable | |
| `cta_text` | text | nullable | |
| `cta_link` | text | nullable | |
| `sort_order` | integer | not null, default 0 | |
| `active_from` | timestamptz | nullable | |
| `active_to` | timestamptz | nullable | |
| `is_active` | boolean | not null, default true | |
| `created_at` / `updated_at` | timestamptz | not null | |

**`testimonial`**

| Campo | Tipo | Restricciones | Notas |
|---|---|---|---|
| `id` | uuid | PK | |
| `customer_name` | text | not null | |
| `photo_url` | text | nullable | |
| `quote` | text | not null | |
| `sort_order` | integer | not null, default 0 | |
| `is_published` | boolean | not null, default true | |
| `created_at` / `updated_at` | timestamptz | not null | |

**`blog_post`** — cuerpo en Markdown (decisión: textarea con vista previa en el admin, sin editor
WYSIWYG complejo — ver §20.3).

| Campo | Tipo | Restricciones | Notas |
|---|---|---|---|
| `id` | uuid | PK | |
| `title` | text | not null | |
| `slug` | text | not null, unique | |
| `body` | text | not null | Markdown |
| `seo_title` / `seo_description` | text | nullable | |
| `cover_image_url` | text | nullable | |
| `author_name` | text | not null, default `'MTZ Sport'` | |
| `published_at` | timestamptz | nullable | null = borrador |
| `created_at` / `updated_at` | timestamptz | not null | |

**`audit_log`** — append-only, acciones administrativas sobre pedidos y stock.

| Campo | Tipo | Restricciones | Notas |
|---|---|---|---|
| `id` | uuid | PK | |
| `actor_id` | uuid | FK → `admin_user.id`, not null | |
| `action` | text | not null | ej. `order.status_changed`, `variant.stock_adjusted` |
| `target_type` | text | not null | |
| `target_id` | uuid | not null | |
| `metadata` | jsonb | nullable | |
| `created_at` | timestamptz | not null | |

### Relationships

- `category` —(1:N)→ `product` · `ON DELETE RESTRICT` (no se borra una categoría con productos)
- `product` —(1:N)→ `variant` · `ON DELETE CASCADE` (borrar el producto borra sus variantes — pero en
  la práctica se usa `deleted_at`, nunca un DELETE real sobre productos publicados)
- `combo` —(1:N)→ `combo_item` · `ON DELETE CASCADE`
- `variant` —(1:N)→ `combo_item` · `ON DELETE RESTRICT` (no se borra una variante referenciada por un combo activo; el admin debe quitarla del combo primero)
- `cart` —(1:N)→ `cart_line` · `ON DELETE CASCADE`
- `order` —(1:N)→ `order_line` · `ON DELETE RESTRICT` (los pedidos nunca se borran)
- `order` —(1:N)→ `payment` · `ON DELETE RESTRICT`
- `payment` —(1:N)→ `payment_event` · `ON DELETE RESTRICT`
- `admin_user` —(1:N)→ `audit_log` · `ON DELETE RESTRICT`
- `customer` —(0:N)→ `order`/`cart` · `ON DELETE SET NULL` (un pedido de invitado sobrevive aunque la cuenta opcional se borre)

### Indexes

| Tabla | Índice | Por qué |
|---|---|---|
| `product` | `idx_product_category_id` sobre `category_id` | PLP por categoría |
| `product` | `idx_product_is_published_is_new` sobre `(is_published, is_new)` | home "Nuevos" |
| `variant` | `idx_variant_product_id` sobre `product_id` | PDP carga sus variantes |
| `combo_item` | `idx_combo_item_combo_id` sobre `combo_id` | display del combo |
| `cart_line` | `idx_cart_line_cart_id` sobre `cart_id` | lectura del carrito |
| `order` | `idx_order_status_created_at` sobre `(status, created_at)` | lista admin de pedidos, paginación offset |
| `order` | `uq_order_public_token` único sobre `public_token` | `/pedido/[token]` |
| `payment_event` | `uq_payment_event_provider_id` único sobre `(provider, provider_event_id)` | idempotencia del webhook |
| `reservation` | `idx_reservation_expires_at` sobre `expires_at` donde `released_at is null and committed_at is null` | sweep del cron de liberación |
| `blog_post` | `idx_blog_post_published_at` sobre `published_at` | listado público ordenado |
| `testimonial` | `idx_testimonial_published_sort` sobre `(is_published, sort_order)` | sección de confianza |

### Schema

```typescript
// src/db/schema.ts — Drizzle ORM 0.45.4, dialecto postgresql
import { sql } from "drizzle-orm";
import {
  pgTable,
  uuid,
  text,
  integer,
  boolean,
  timestamp,
  jsonb,
  check,
  unique,
  index,
} from "drizzle-orm/pg-core";

const timestamps = {
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
};

export const category = pgTable("category", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  sortOrder: integer("sort_order").notNull().default(0),
  isComboCategory: boolean("is_combo_category").notNull().default(false),
  ...timestamps,
});

export const product = pgTable("product", {
  id: uuid("id").primaryKey().defaultRandom(),
  categoryId: uuid("category_id").notNull().references(() => category.id, { onDelete: "restrict" }),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  description: text("description"),
  brand: text("brand"),
  primaryImageUrl: text("primary_image_url"),
  galleryUrls: text("gallery_urls").array().notNull().default(sql`'{}'::text[]`),
  seoTitle: text("seo_title"),
  seoDescription: text("seo_description"),
  isPublished: boolean("is_published").notNull().default(false),
  isNew: boolean("is_new").notNull().default(false),
  deletedAt: timestamp("deleted_at", { withTimezone: true }),
  ...timestamps,
}, (t) => ({
  categoryIdx: index("idx_product_category_id").on(t.categoryId),
  publishedNewIdx: index("idx_product_is_published_is_new").on(t.isPublished, t.isNew),
}));

export const variant = pgTable("variant", {
  id: uuid("id").primaryKey().defaultRandom(),
  productId: uuid("product_id").notNull().references(() => product.id, { onDelete: "cascade" }),
  sku: text("sku").notNull().unique(),
  optionLabel: text("option_label").notNull(),
  priceCents: integer("price_cents").notNull(),
  currency: text("currency").notNull().default("ARS"),
  stockQuantity: integer("stock_quantity").notNull().default(0),
  stockReserved: integer("stock_reserved").notNull().default(0),
  isActive: boolean("is_active").notNull().default(true),
  ...timestamps,
}, (t) => ({
  productIdx: index("idx_variant_product_id").on(t.productId),
  priceCheck: check("chk_variant_price_positive", sql`${t.priceCents} > 0`),
  stockCheck: check("chk_variant_stock_nonneg", sql`${t.stockQuantity} >= 0 AND ${t.stockReserved} >= 0`),
  reservedLteCheck: check("chk_variant_reserved_lte_stock", sql`${t.stockReserved} <= ${t.stockQuantity}`),
}));

export const combo = pgTable("combo", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  priceCents: integer("price_cents").notNull(),
  currency: text("currency").notNull().default("ARS"),
  stockQuantity: integer("stock_quantity").notNull().default(0),
  stockReserved: integer("stock_reserved").notNull().default(0),
  savingsCents: integer("savings_cents").notNull().default(0),
  primaryImageUrl: text("primary_image_url"),
  seoTitle: text("seo_title"),
  seoDescription: text("seo_description"),
  isPublished: boolean("is_published").notNull().default(false),
  isFeatured: boolean("is_featured").notNull().default(false),
  deletedAt: timestamp("deleted_at", { withTimezone: true }),
  ...timestamps,
}, (t) => ({
  priceCheck: check("chk_combo_price_positive", sql`${t.priceCents} > 0`),
  stockCheck: check("chk_combo_stock_nonneg", sql`${t.stockQuantity} >= 0 AND ${t.stockReserved} >= 0`),
  reservedLteCheck: check("chk_combo_reserved_lte_stock", sql`${t.stockReserved} <= ${t.stockQuantity}`),
}));

export const comboItem = pgTable("combo_item", {
  id: uuid("id").primaryKey().defaultRandom(),
  comboId: uuid("combo_id").notNull().references(() => combo.id, { onDelete: "cascade" }),
  variantId: uuid("variant_id").notNull().references(() => variant.id, { onDelete: "restrict" }),
  quantityLabel: text("quantity_label").notNull(),
  sortOrder: integer("sort_order").notNull().default(0),
}, (t) => ({
  comboIdx: index("idx_combo_item_combo_id").on(t.comboId),
}));

export const customer = pgTable("customer", {
  id: uuid("id").primaryKey(),
  email: text("email").notNull().unique(),
  name: text("name"),
  phone: text("phone"),
  ...timestamps,
});

export const cart = pgTable("cart", {
  id: uuid("id").primaryKey().defaultRandom(),
  sessionToken: text("session_token").notNull().unique(),
  customerId: uuid("customer_id").references(() => customer.id, { onDelete: "set null" }),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  ...timestamps,
});

export const cartLine = pgTable("cart_line", {
  id: uuid("id").primaryKey().defaultRandom(),
  cartId: uuid("cart_id").notNull().references(() => cart.id, { onDelete: "cascade" }),
  variantId: uuid("variant_id").references(() => variant.id),
  comboId: uuid("combo_id").references(() => combo.id),
  quantity: integer("quantity").notNull(),
  ...timestamps,
}, (t) => ({
  cartIdx: index("idx_cart_line_cart_id").on(t.cartId),
  qtyCheck: check("chk_cart_line_qty_positive", sql`${t.quantity} > 0`),
  exactlyOneCheck: check(
    "chk_cart_line_exactly_one_item",
    sql`num_nonnulls(${t.variantId}, ${t.comboId}) = 1`,
  ),
}));

export const order = pgTable("order", {
  id: uuid("id").primaryKey().defaultRandom(),
  publicToken: text("public_token").notNull().unique(),
  customerId: uuid("customer_id").references(() => customer.id, { onDelete: "set null" }),
  customerName: text("customer_name").notNull(),
  phone: text("phone").notNull(),
  email: text("email"),
  fulfillmentMode: text("fulfillment_mode").notNull(),
  deliveryAddress: text("delivery_address"),
  paymentMethod: text("payment_method").notNull(),
  status: text("status").notNull().default("pending_payment"),
  totalCents: integer("total_cents").notNull(),
  currency: text("currency").notNull().default("ARS"),
  notes: text("notes"),
  ...timestamps,
}, (t) => ({
  statusCreatedIdx: index("idx_order_status_created_at").on(t.status, t.createdAt),
  fulfillmentCheck: check(
    "chk_order_fulfillment_mode",
    sql`${t.fulfillmentMode} in ('pickup','local_delivery')`,
  ),
  paymentMethodCheck: check(
    "chk_order_payment_method",
    sql`${t.paymentMethod} in ('mercadopago','cash')`,
  ),
  statusCheck: check(
    "chk_order_status",
    sql`${t.status} in ('pending_payment','paid','preparing','ready','out_for_delivery','delivered','cancelled')`,
  ),
  totalCheck: check("chk_order_total_nonneg", sql`${t.totalCents} >= 0`),
}));

export const orderLine = pgTable("order_line", {
  id: uuid("id").primaryKey().defaultRandom(),
  orderId: uuid("order_id").notNull().references(() => order.id, { onDelete: "restrict" }),
  itemType: text("item_type").notNull(),
  itemId: uuid("item_id").notNull(),
  nameSnapshot: text("name_snapshot").notNull(),
  unitPriceCents: integer("unit_price_cents").notNull(),
  currency: text("currency").notNull(),
  quantity: integer("quantity").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  itemTypeCheck: check("chk_order_line_item_type", sql`${t.itemType} in ('variant','combo')`),
  qtyCheck: check("chk_order_line_qty_positive", sql`${t.quantity} > 0`),
}));

export const payment = pgTable("payment", {
  id: uuid("id").primaryKey().defaultRandom(),
  orderId: uuid("order_id").notNull().references(() => order.id, { onDelete: "restrict" }),
  provider: text("provider").notNull().default("mercadopago"),
  providerPaymentId: text("provider_payment_id"),
  providerPreferenceId: text("provider_preference_id"),
  status: text("status").notNull(),
  amountCents: integer("amount_cents").notNull(),
  currency: text("currency").notNull(),
  ...timestamps,
});

export const paymentEvent = pgTable("payment_event", {
  id: uuid("id").primaryKey().defaultRandom(),
  paymentId: uuid("payment_id").references(() => payment.id, { onDelete: "restrict" }),
  provider: text("provider").notNull().default("mercadopago"),
  providerEventId: text("provider_event_id").notNull(),
  eventType: text("event_type"),
  rawPayload: jsonb("raw_payload").notNull(),
  processedAt: timestamp("processed_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  providerEventUnique: unique("uq_payment_event_provider_id").on(t.provider, t.providerEventId),
}));

export const reservation = pgTable("reservation", {
  id: uuid("id").primaryKey().defaultRandom(),
  cartId: uuid("cart_id").references(() => cart.id, { onDelete: "cascade" }),
  orderId: uuid("order_id").references(() => order.id, { onDelete: "cascade" }),
  variantId: uuid("variant_id").references(() => variant.id),
  comboId: uuid("combo_id").references(() => combo.id),
  quantity: integer("quantity").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  releasedAt: timestamp("released_at", { withTimezone: true }),
  committedAt: timestamp("committed_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  expiresIdx: index("idx_reservation_expires_at").on(t.expiresAt),
  qtyCheck: check("chk_reservation_qty_positive", sql`${t.quantity} > 0`),
  exactlyOneCheck: check(
    "chk_reservation_exactly_one_item",
    sql`num_nonnulls(${t.variantId}, ${t.comboId}) = 1`,
  ),
}));

export const adminUser = pgTable("admin_user", {
  id: uuid("id").primaryKey(),
  email: text("email").notNull().unique(),
  name: text("name"),
  role: text("role").notNull().default("admin"),
  ...timestamps,
}, (t) => ({
  roleCheck: check("chk_admin_user_role", sql`${t.role} in ('admin')`),
}));

export const banner = pgTable("banner", {
  id: uuid("id").primaryKey().defaultRandom(),
  imageUrl: text("image_url").notNull(),
  headline: text("headline").notNull(),
  subtext: text("subtext"),
  ctaText: text("cta_text"),
  ctaLink: text("cta_link"),
  sortOrder: integer("sort_order").notNull().default(0),
  activeFrom: timestamp("active_from", { withTimezone: true }),
  activeTo: timestamp("active_to", { withTimezone: true }),
  isActive: boolean("is_active").notNull().default(true),
  ...timestamps,
});

export const testimonial = pgTable("testimonial", {
  id: uuid("id").primaryKey().defaultRandom(),
  customerName: text("customer_name").notNull(),
  photoUrl: text("photo_url"),
  quote: text("quote").notNull(),
  sortOrder: integer("sort_order").notNull().default(0),
  isPublished: boolean("is_published").notNull().default(true),
  ...timestamps,
}, (t) => ({
  publishedSortIdx: index("idx_testimonial_published_sort").on(t.isPublished, t.sortOrder),
}));

export const blogPost = pgTable("blog_post", {
  id: uuid("id").primaryKey().defaultRandom(),
  title: text("title").notNull(),
  slug: text("slug").notNull().unique(),
  body: text("body").notNull(),
  seoTitle: text("seo_title"),
  seoDescription: text("seo_description"),
  coverImageUrl: text("cover_image_url"),
  authorName: text("author_name").notNull().default("MTZ Sport"),
  publishedAt: timestamp("published_at", { withTimezone: true }),
  ...timestamps,
}, (t) => ({
  publishedIdx: index("idx_blog_post_published_at").on(t.publishedAt),
}));

export const auditLog = pgTable("audit_log", {
  id: uuid("id").primaryKey().defaultRandom(),
  actorId: uuid("actor_id").notNull().references(() => adminUser.id, { onDelete: "restrict" }),
  action: text("action").notNull(),
  targetType: text("target_type").notNull(),
  targetId: uuid("target_id").notNull(),
  metadata: jsonb("metadata"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
```

18 tablas en total: `category`, `product`, `variant`, `combo`, `combo_item`, `customer`, `cart`,
`cart_line`, `order`, `order_line`, `payment`, `payment_event`, `reservation`, `admin_user`,
`banner`, `testimonial`, `blog_post`, `audit_log` — contadas directamente de este bloque. Cualquier
verificación que cuente tablas en §9/§20.1 usa esta misma lista nombrada, nunca el número 18 como
magic number aislado (ver §9 regla 10).

### Migrations

Drizzle Kit 0.31.11 es la única autoridad de esquema. `pnpm db:generate` genera el SQL diffed en
`drizzle/` (nombre de archivo decidido por la herramienta — nunca se nombra a mano en este blueprint,
ver §9). `pnpm db:migrate` aplica contra `DIRECT_URL`. El dashboard de Supabase es de **solo lectura**
de esquema desde el día uno — esto se repite en `workspace/CLAUDE.md` y en
`workspace/.claude/rules/database.md`. Forward-only en producción: ningún paso de §9 revierte una
migración; una corrección es una migración nueva. Cambios destructivos siguen expand → backfill →
contract a través de despliegues separados — no aplica en v1 porque no hay esquema previo que migrar
(build greenfield, ver §9.1).

### Seed data

`pnpm db:seed` (`tsx --env-file=.env src/db/seed.ts`) produce: 4 categorías (creatina, proteínas,
pre-entrenos, accesorios) + 1 categoría de combos; al menos 12 productos con al menos una variante
cada uno repartidos entre esas categorías; 2 combos con sus `combo_item`; 1 banner activo; 1
testimonio publicado; 1 post de blog publicado; 1 fila de `admin_user` espejada desde una cuenta de
Supabase Auth creada manualmente en el paso 3 (el seed nunca crea credenciales de Auth, solo la fila
espejo si el id ya existe). Estos mínimos ("al menos 12", "2 combos", "1 banner", "1 testimonio", "1
post") son objetivos explícitos de este blueprint, no cifras derivadas — se verifican como umbrales
(`>=`), nunca como igualdades exactas, así que no están sujetos a la regla de "no inventar un número
derivado" de §9.

---

## 5. API Design

### Conventions

- **No hay una API REST pública versionada en v1.** Todas las mutaciones del storefront y del admin
  pasan por **Server Actions** de Next.js, colocadas junto a la ruta que las usa, detrás del guard de
  sesión cuando corresponde (`knowledge/capabilities/api-design.md`: "server actions for your own UI,
  REST for everyone else" — aquí no hay "everyone else" en v1).
- **Única excepción: el webhook de Mercado Pago**, que es un Route Handler real porque lo llama un
  tercero por HTTP crudo. También son Route Handlers el health check y los dos crons — ninguno de los
  tres es parte de una API pública versionada, son superficies internas/de infraestructura.
- **Capa de servicio primero.** Toda la lógica de negocio vive en `src/server/**` sin conocimiento de
  HTTP; un Server Action y un Route Handler son dos puertas al mismo cuarto.
- **Resultado tipado, nunca excepción cruda hacia el cliente:** `{ ok: true, data } | { ok: false,
  error: { code, message } }` — regla de `workspace/CLAUDE.md`.
- **Validación:** `zod` v4 en cada frontera — API top-level (`z.email()`, `z.uuid()`, nunca la forma
  v3). Los esquemas viven junto al Server Action que los usa, en `src/server/<feature>/mutations.ts`.
- **Paginación:** cursor-based para el listado de blog y de productos en el admin cuando crezca; la
  lista de pedidos admin usa paginación offset simple ("página 3 de 8") porque es una lista chica,
  interna, numerada — exactamente el caso que `knowledge/capabilities/database.md` reserva para
  offset.
- **Idempotencia:** el único mutador externo repetible es el webhook de Mercado Pago; su idempotencia
  es el `unique (provider, provider_event_id)` de `payment_event`, no un header `Idempotency-Key`
  (no hay un cliente externo que reintente Server Actions).
- **Rate limiting:** NOT APPLICABLE en v1 — no hay API pública ni volumen que lo justifique; si
  aparece abuso del formulario de checkout, se agrega un límite por IP sobre el Server Action de
  creación de orden (anotado en §20.4).

### Routes (superficies HTTP reales)

| Método | Path | Descripción | Auth | Rate limit |
|---|---|---|---|---|
| GET | `/api/health` | Health check profundo: verifica conexión a la base | público | ninguno |
| POST | `/api/webhooks/mercadopago` | Recibe notificaciones de pago, firma verificada, idempotente | firma HMAC `x-signature` | ninguno (MP reintenta) |
| GET | `/api/cron/release-reservations` | Libera reservas vencidas (TTL) | `Authorization: Bearer $CRON_SECRET` | n/a |
| GET | `/api/cron/reconcile-payments` | Reconciliación nocturna MP ↔ local | `Authorization: Bearer $CRON_SECRET` | n/a |
| GET | `/sitemap.xml` | Generado por `app/(storefront)/sitemap.ts` | público | n/a |
| GET | `/robots.txt` | Generado por `app/(storefront)/robots.ts` | público | n/a |

Todo lo demás (agregar al carrito, crear pedido, CRUD de catálogo/combos/banners/blog/testimonios,
cambiar estado de pedido) es un **Server Action**, no una ruta HTTP nombrada — se documenta como firma
de función en §6 y en cada epic, no en esta tabla.

### Critical endpoints — full detail

**`POST /api/webhooks/mercadopago`**

- Request: body crudo (JSON de Mercado Pago), headers `x-signature`, `x-request-id`.
- Paso 1: reconstruir el manifiesto (`id:{data.id};request-id:{x-request-id};ts:{ts};`) y verificar el
  HMAC contra `MERCADOPAGO_WEBHOOK_SECRET` **antes** de parsear el body como confiable. Firma inválida
  → `400`, no se escribe ninguna fila.
- Paso 2: insertar `payment_event (provider='mercadopago', provider_event_id=<id del evento>,
  raw_payload=<body>)` bajo el `unique (provider, provider_event_id)`. Si la inserción falla por
  duplicado (evento ya visto) → responder `200` de inmediato, no repetir el trabajo.
- Paso 3: **nunca confiar en el payload del webhook como verdad** — hacer `GET` a la API de Mercado
  Pago por el `payment id` recibido y escribir `payment.status`/`amount_cents` desde esa respuesta
  (refetch-on-webhook, igual que `knowledge/capabilities/payments-rails.md` describe para Stripe,
  adaptado a la forma de Mercado Pago).
- Paso 4: si el estado refetched es `approved`, confirmar la `reservation` asociada
  (`committed_at = now()`, decrementar `stock_quantity` y `stock_reserved` reales de la variante o
  combo) y pasar la `order.status` a `paid`. Si es `rejected`/`cancelled`, liberar la reserva
  (`released_at = now()`, devolver `stock_reserved`) y dejar la orden en `pending_payment` o marcarla
  `cancelled` según el motivo.
- Responder `2xx` rápido; nunca devolver `200` con un cuerpo que indique error interno.

**Server Action: `addToCart(input)`** (`src/server/cart/cart.ts`)

- Input: `{ cartToken: string | null, itemType: 'variant' | 'combo', itemId: string, quantity: number }`,
  validado con `zod`.
- Si `cartToken` es nulo o no existe, crea un `cart` nuevo y la cookie `mtz_cart` (httpOnly, Secure en
  producción, SameSite=lax, `expires_at` a 14 días).
- Vuelve a calcular el total del carrito **siempre desde la base** — nunca confía en un precio que
  venga del cliente.
- Error `insufficient_stock` si `quantity` solicitada excede el disponible real en ese instante
  (chequeo informativo; la reserva atómica real ocurre en checkout, no aquí).

---

## 6. Frontend Architecture

### Routes

| Ruta | Página | Fuente de datos | Auth |
|---|---|---|---|
| `/` | Home | Server Component — banners, destacados, combos, nuevos, testimonios | público |
| `/productos`, `/productos/[categorySlug]` | PLP | Server Component, ISR (revalidate 300s) | público |
| `/producto/[slug]` | PDP | Server Component, ISR (revalidate 300s), JSON-LD | público |
| `/combos`, `/combo/[slug]` | PLP/PDP de combos | Server Component, ISR | público |
| `/carrito` | Carrito | Server Component, `no-store` | público |
| `/checkout` | Checkout | Server Component, `no-store` | público |
| `/checkout/exito`, `/checkout/error` | Resultado | Server Component, `no-store` | público |
| `/pedido/[token]` | Estado de pedido invitado | Server Component, `no-store` | público (por token opaco) |
| `/blog`, `/blog/[slug]` | Blog | Server Component, ISR (revalidate 3600s) | público |
| `/admin/*` | Panel admin | Server Component, `no-store`, sesión Supabase | `admin` |

### Rendering strategy

- **Estático/ISR** para `/productos*`, `/producto/[slug]`, `/combos*`, `/combo/[slug]`, `/blog*`:
  `revalidate: 300` en catálogo (cambia con frecuencia por stock/precio), `revalidate: 3600` en blog.
  Con `cacheComponents: true` (Next 16) estas rutas usan `"use cache"` en la función de datos del
  catálogo y se revalidan por tag (`revalidateTag("catalog")`) desde cada mutación admin — así un
  cambio de precio en el panel invalida la página sin esperar el ciclo completo.
- **Server-rendered por request, `no-store`**: `/carrito`, `/checkout`, `/checkout/*`,
  `/pedido/[token]`, todo `/admin/*`. Nunca cacheadas — son datos por sesión o por pedido.
- **Cliente, solo en la hoja:** el drawer del carrito (Sheet de shadcn), el carousel del hero y el
  selector de variante usan `"use client"` en el componente más chico posible; la página que los
  envuelve sigue siendo Server Component.

### Component hierarchy

```
app/(storefront)/producto/[slug]/page.tsx   [Server]
  <ProductGallery />                        [Client — carousel de imágenes]
  <ProductInfo>                             [Server]
    <VariantSelector />                     [Client — estado local de selección]
    <AddToCartButton />                     [Client — llama al Server Action]
    <WhatsAppProductButton />               [Client — enlace wa.me prellenado]
  <JsonLd data={productJsonLd} />           [Server — <script type="application/ld+json">]
```

### State management

- **Estado de servidor:** todo lo que persiste (catálogo, carrito, pedidos) vive en Postgres y se lee
  con Server Components o se muta con Server Actions seguidas de `revalidatePath`/`revalidateTag`.
  No se usa `@tanstack/react-query` para el carrito ni el catálogo — sería un segundo caché de algo
  que el servidor ya cachea con `"use cache"`.
- **`@tanstack/react-query`** se reserva para el panel admin (listas con filtros/paginación donde el
  operador interactúa rápido sin recargar la página — ej. la tabla de pedidos).
- **Estado de formulario:** `react-hook-form` + `zod` en cada formulario admin y en el checkout.
- **Estado local puro:** el selector de variante, el carousel, el estado abierto/cerrado del drawer.

### Loading, empty, and error states

- PLP vacía (categoría sin productos publicados): mensaje "Todavía no hay productos en esta
  categoría" con enlace a WhatsApp para consultar — nunca una tabla vacía sin acción.
- Carrito vacío: mensaje con botón "Ver catálogo".
- Error de red en checkout: estado explícito "No pudimos conectar con Mercado Pago, probá de nuevo o
  pagá en efectivo" con el flag de efectivo visible — nunca un spinner infinito.
- Admin: toda tabla tiene skeleton de filas (no spinner centrado) y un estado vacío con el botón
  "Agregar" visible.

---

## 7. Design System

Producido como respaldo documentado de `knowledge/capabilities/styling.md` porque `ui-ux-pro-max` y
`emil-design-eng` **no están instalados en este entorno** — se declara aquí en una línea, tal como
pide esa skill cuando no está disponible. Todos los valores de abajo son literales reales, decididos y
confirmados con el usuario.

### Colors

| Token | Light | Dark | Uso |
|---|---|---|---|
| `--primary` | `#D6FF3F` (lime-400) | `#D6FF3F` | botones primarios, foco, acentos de energía |
| `--primary-fg` | `#15151B` (charcoal-950) | `#15151B` | texto sobre fondo primario |
| `--background` | `#F7F7F3` (offwhite-50) | `#15151B` (charcoal-950) | fondo de página |
| `--surface` | `#FFFFFF` | `#22222B` (charcoal-800 — más claro que el fondo, nunca más oscuro) | cards, paneles, modales |
| `--border` | `#E5E5E0` | `#33333D` | separadores, bordes de input |
| `--fg` | `#15151B` | `#EDEDE8` (nunca blanco puro) | texto de cuerpo |
| `--fg-muted` | `#4B4B57` (slate-600) | `#9A9AA5` | texto secundario |
| `--destructive` | `#C8242F` | `#FF6B6B` | errores, cancelar pedido |
| `--success` | `#15803D` | `#4ADE80` | confirmaciones, pedido pagado |

**Contraste (calculado con la fórmula de luminancia relativa WCAG, las tres parejas de mayor
riesgo):**
- `--primary-fg` (#15151B) sobre `--primary` (#D6FF3F): **15.8:1** — muy por encima del mínimo de
  texto grande (3:1), seguro incluso como texto de botón pequeño.
- `--fg` sobre `--background`, modo claro: **16.9:1**. Modo oscuro (#EDEDE8 sobre #15151B): **15.5:1**.
- `--destructive` sobre `--background`: **5.2:1** (claro), **6.6:1** (oscuro) — ambos superan 4.5:1.
- `--fg-muted` sobre `--background`: **8.0:1** (claro), **6.5:1** (oscuro).
- `--success` sobre `--background`: **4.7:1** (claro), **10.3:1** (oscuro).

Ningún par cae por debajo de los objetivos de `knowledge/capabilities/accessibility.md` (4.5:1 texto
normal, 3:1 texto grande/límites de componente) — no hace falta ajustar ningún hex.

### Typography

| Rol | Familia | Tamaño / interlineado | Peso | Tracking |
|---|---|---|---|---|
| Display | Inter | 3rem / 1.1 | 800 | -0.01em |
| h1 | Inter | 2.25rem / 1.2 | 800 | -0.01em |
| h2 | Inter | 1.875rem / 1.3 | 600 | normal |
| h3 | Inter | 1.5rem / 1.4 | 600 | normal |
| Body | Inter | 1rem / 1.6 | 400 | normal |
| Small | Inter | 0.875rem / 1.5 | 400 | normal |
| Caption | Inter | 0.75rem / 1.4 | 500 | 0.02em |

Una sola familia variable (Inter), auto-hospedada vía `next/font/google` con subset latino, evitando
el costo de licencia/performance de una segunda tipografía de display. `font-display: swap` en las
caras reales de Inter (no en las de fallback generadas por `next/font`, que no aceptan la opción — ver
el gotcha documentado en §10). Pesos 800/900 reservados para Display/h1/h2 (impacto "deportivo"),
600 para h3/labels, 400 para cuerpo.

### Spacing, radius, elevation

- Escala de espaciado: base 4px — `4, 8, 12, 16, 24, 32, 48, 64`. Ningún valor arbitrario fuera de la
  escala.
- Radio: `8px` inputs y botones, `16px` cards, `full` avatares/badges.
- Sombras: `--shadow-sm: 0 1px 2px rgb(0 0 0 / 0.05)`, `--shadow-md: 0 4px 12px rgb(0 0 0 / 0.08)` —
  planas en el resto, bordes hacen el trabajo visual.
- Ancho máximo de contenido: `1280px`. Breakpoints estándar: `sm 640 / md 768 / lg 1024 / xl 1280 /
  2xl 1536`.

### Motion

Duraciones cortas (150–200ms), easing `cubic-bezier(0.4, 0, 0.2, 1)` para hover/foco; 250ms para el
drawer del carrito y los modales. Todo respeta `prefers-reduced-motion: reduce` — el carousel del hero
desactiva el autoplay y las transiciones de entrada se recortan a un fade de 1 frame.

### Component style

Estética "deportivo premium, oscuro-primero visualmente pero legible en claro": tipografía bold de
alto impacto para títulos, acento lima eléctrico usado con moderación (CTAs, badges "Nuevo", focus
ring) sobre superficies neutras cálidas. Nunca negro puro ni blanco puro. Un componente nuevo
pertenece al sistema si usa exclusivamente los tokens semánticos de esta tabla y reutiliza la escala
de espaciado — un componente que define su propio gris o su propio radio no pertenece.

**Modo oscuro — decisión explícita:** ambos sets de tokens existen desde el día uno (tabla de arriba),
pero v1 **no** envía un toggle manual: el tema sigue `prefers-color-scheme` vía media query CSS pura,
sin script de prevención de flash ni cookie de preferencia, porque no hay una elección explícita que
honrar. Esto reduce alcance de construcción (sin componente de toggle, sin persistencia) en línea con
"no sobre-construir" de las restricciones no funcionales. Revisar si el negocio pide un toggle
explícito — ver Non-Goals y §20.3 Decisión #7.

---

## 8. Authentication & Authorization

### Provider and rationale

**Supabase Auth** (`@supabase/supabase-js` + `@supabase/ssr`), por `knowledge/capabilities/auth.md`:
"Supabase Auth para cualquier proyecto ya en Supabase". Se usa **únicamente** para la identidad
administrativa (`admin_user`) — el comprador final nunca inicia sesión en v1 (checkout guest-first,
Decisión §20.3 #4). Sesión por **cookie** (nunca token en `localStorage`), httpOnly + Secure + SameSite
`lax`, gestionada por `@supabase/ssr`.

### Flows

- **Alta de administrador:** fuera de banda — el dueño crea la cuenta de Supabase Auth manualmente
  desde el dashboard de Supabase (o con el CLI) y corre un comando de "promover a admin" que inserta
  la fila espejo en `admin_user` con ese `id`. No hay formulario de alta pública de administradores en
  v1 — sería una superficie de ataque sin ningún beneficio (un solo negocio, un dueño/equipo chico).
- **Inicio de sesión:** `/admin/login`, email + contraseña vía `supabase.auth.signInWithPassword`.
- **Cierre de sesión:** botón en el shell admin, invalida la sesión de Supabase y redirige a
  `/admin/login`.
- **Recuperación de contraseña:** flujo nativo de Supabase Auth (link de recuperación por email).
- **Expiración de sesión:** manejada por el refresh automático de `@supabase/ssr`; al expirar sin
  refresh válido, el guard redirige a `/admin/login?next=<ruta original>`.

### Route protection

| Superficie | Regla | Dónde se aplica |
|---|---|---|
| `/admin/*` excepto `/admin/login` | sesión Supabase válida + fila `admin_user` existente | `src/app/(admin)/admin/layout.tsx` (Server Component, primer chequeo) y `src/server/auth/guard.ts` (`requireAdmin()`, segundo chequeo en cada Server Action admin) |
| Todo Server Action bajo `src/server/catalog/mutations.ts`, `combos/mutations.ts`, `banners/mutations.ts`, `testimonials/mutations.ts`, `blog/mutations.ts`, `orders/fulfillment.ts` | `requireAdmin()` al inicio de la función | mismos archivos |
| `src/proxy.ts` | redirección liviana de `/admin/*` sin cookie de sesión → `/admin/login` | capa de conveniencia, **nunca el único guard** — el layout y cada Server Action vuelven a chequear, por la regla de `auth.md`: "middleware as the only guard" es una trampa |

**Regla de enforcement:** la autorización se verifica server-side en cada request y en cada Server
Action, nunca solo en el cliente. Un botón oculto no es un permiso.

### Roles and permissions

| Rol | Puede | No puede |
|---|---|---|
| `admin` | CRUD de catálogo/combos/banners/blog/testimonios, ver y cambiar estado de cualquier pedido, marcar pedidos en efectivo como pagados | Nada está restringido dentro del rol — es el único rol de staff en v1 (Decisión §20.3 #6: columna de rol como el escalón más simple de `auth.md`, sin mapa de permisos porque no hay complejidad de tenant/cliente que lo justifique) |
| Comprador (sin cuenta) | Navegar, armar carrito, comprar como invitado, ver su pedido por `/pedido/[token]` | Acceder a `/admin/*`, ver pedidos de otros |

### Sessions

Cookie de sesión de Supabase (httpOnly, Secure en producción, SameSite `lax`), refresh automático por
`@supabase/ssr`. Sin JWT de larga vida gestionado a mano. CSRF: Server Actions de Next.js incluyen su
propia protección de origen; el webhook de Mercado Pago no usa cookies, se autentica por firma HMAC.

### Multi-tenancy / row-level isolation

NOT APPLICABLE — MTZ Sport es un único vendedor, sin tenants. No existe ninguna columna de scope de
tenant en el esquema (§4) porque no hay una frontera de aislamiento que modelar.

---

## 9. BUILD ORDER

**Estructura de esta sección — decisión explícita de alcance, documentada para que quede claro que no
es un descuido.** Los 12 pasos de abajo son la columna vertebral narrativa del build, tal como la
fijó la persona que encargó este blueprint: cada paso es deliberadamente una unidad de trabajo amplia
("epic-level"), y cuando un paso excede las 5 archivos / 6 criterios de aceptación que
`templates/blueprint-template.md` exige por *tarea*, ese paso se descompone en varias tareas de
`tasks.json` (2 a 4 por paso) — cada una de esas tareas sí respeta el límite de 5 archivos / 6
criterios. Esta es una desviación deliberada de la regla por defecto "un paso de §9 = una tarea de
`tasks.json` = un bloque de tarea de epic" y queda registrada en §20.3, Decisión #11. Los 12 pasos se
agrupan en exactamente **2 epics de 6 pasos cada uno** — el split que la tabla de conteo de
`blueprint-template.md` nombra textualmente para un build de 10–14 pasos.

Cada paso lleva sus cuatro campos. El **Checkpoint** de un paso compuesto por varias tareas de
`tasks.json` se escribe como `git tag` sobre el HEAD ya dejado por la última tarea de ese paso —
usando `git commit --allow-empty` para que el comando sea seguro de repetir incluso si no quedó nada
sin commitear (evita que un `git commit` sin cambios pendientes salga con código distinto de 0).

### Step map

| # | Paso | Depende de | Toca (resumen) | Gate |
|---|---|---|---|---|
| 1 | Scaffold, toolchain, CI, sandbox de Mercado Pago | — | `package.json`, config, `scripts/check-mp-sandbox.ts`, `app/api/health/route.ts` | `pnpm build && pnpm exec tsx scripts/check-mp-sandbox.ts` |
| 2 | Esquema de base de datos + migración + seed | 1 | `src/db/schema.ts`, `drizzle.config.ts`, `src/db/seed.ts` | `pnpm db:migrate && pnpm db:seed` |
| 3 | Auth de admin | 2 | `src/server/auth/*`, `app/(admin)/admin/login/page.tsx` | test de integración de sesión |
| 4 | CRUD admin de catálogo/stock | 3 | `app/(admin)/admin/{categorias,productos}/*`, `src/server/catalog/mutations.ts` | tests de integración CRUD |
| 5 | Catálogo público SSR + SEO/JSON-LD | 2 | `app/(storefront)/{productos,producto,combos,combo}/*` | fetch con JS deshabilitado, validador de datos estructurados |
| 6 | Carrito server-authoritative | 5 | `src/server/cart/cart.ts`, `app/(storefront)/carrito/page.tsx` | test de precio manipulado |
| 7 | Checkout + reserva + Mercado Pago + efectivo | 4, 6 | `src/server/checkout/*`, `app/api/webhooks/mercadopago/route.ts` | test de concurrencia + webhook idempotente |
| 8 | Flujo de cumplimiento + comprobante | 7 | `app/(admin)/admin/pedidos/*`, `src/server/orders/*` | test de transición de estado |
| 9 | Combos + merchandising de home | 4 | `app/(admin)/admin/{combos,banners}/*`, `app/(storefront)/page.tsx` | tests de integración |
| 10 | Blog/FAQ + sitemap/robots/GSC/GA4 | 5 | `app/(admin)/admin/blog/*`, `app/(storefront)/{sitemap.ts,robots.ts}` | fetch de `/sitemap.xml`, `/robots.txt` |
| 11 | WhatsApp + testimonios | 5, 9 | `src/lib/whatsapp.ts`, `app/(admin)/admin/testimonios/*` | test de enlace `wa.me` |
| 12 | Observabilidad + reconciliación + checklist de lanzamiento | 7, 8 | `src/server/observability/*`, `app/api/cron/*` | reconciliación en datos sembrados |

Heurística de orden: scaffold → datos → auth → el primer slice vertical (catálogo público) → carrito
→ el corazón del negocio (checkout + pagos) → cumplimiento → el resto de merchandising/contenido →
observabilidad y checklist de salida. El health check (`/api/health`, paso 1) es el primer endpoint
servido del proyecto y su propio `Verify` lo **ejecuta**, no solo lo compila — satisface la regla de
"fail fast" sobre el primer artefacto servible del build.

---

#### Step 1 — Scaffold, toolchain, CI y verificación del sandbox de Mercado Pago

**Do**
Crear el proyecto Next.js 16.4.1 con TypeScript 5.9.3 exacto, Tailwind v4, Biome, pnpm, siguiendo
literalmente el bloque de §10 Bootstrap (que ya resuelve los gotchas de `ERR_PNPM_IGNORED_BUILDS`,
`biome init` no sobrescribiendo, `css.parser.tailwindDirectives`, `shadcn init --base radix
--no-monorepo`, y el `corepack enable --install-directory`). Configurar CI (GitHub Actions o
equivalente) con los comandos de §10. Crear `app/api/health/route.ts` (chequeo profundo: hace un
`select 1` contra la base) y `scripts/check-mp-sandbox.ts`, que crea y luego cancela una `Preference`
de valor cero contra la API de Mercado Pago en modo sandbox usando `MERCADOPAGO_ACCESS_TOKEN` —
exactamente el patrón del build-order del shape adaptado de Stripe a Mercado Pago.

**Files:** `package.json` (editado, no emitido en `workspace/` — ver §19.6), `tsconfig.json`,
`biome.json`, `.nvmrc`, `app/api/health/route.ts`, `scripts/check-mp-sandbox.ts`, workflow de CI.

**Done when**
- [ ] WHEN `pnpm install --frozen-lockfile` corre sobre el checkout del scaffold THE SYSTEM SHALL
      salir con código 0 sin modificar el lockfile.
- [ ] WHEN `pnpm typecheck` corre THE SYSTEM SHALL salir con código 0.
- [ ] WHEN `pnpm lint` corre sobre `src/app/globals.css` (generado por el scaffold) THE SYSTEM SHALL
      salir con código 0 — prueba que `css.parser.tailwindDirectives` quedó activado antes del primer
      lint.
- [ ] WHEN `pnpm build` termina y el servidor arranca, THE SYSTEM SHALL responder `200` con
      `{ "ok": true }` en `GET /api/health`.
- [ ] WHEN `scripts/check-mp-sandbox.ts` corre con `MERCADOPAGO_ACCESS_TOKEN` de sandbox válido THE
      SYSTEM SHALL crear una Preference de monto $1 (el mínimo que acepta la API), leerla de vuelta
      por su id, y salir con código 0.
- [ ] WHEN `MERCADOPAGO_ACCESS_TOKEN` no está definido al arrancar THE SYSTEM SHALL fallar el arranque
      nombrando la variable faltante (validado por `src/lib/env.ts`), no servir tráfico con un pago
      silenciosamente roto.

**Verify**
```bash
pnpm install --frozen-lockfile                      # expect: exit 0
pnpm typecheck                                        # expect: exit 0
pnpm lint                                             # expect: exit 0 (incluye globals.css)
pnpm build                                            # expect: exit 0
( pnpm start & ) ; sleep 3
test "$(curl -s -o /dev/null -w '%{http_code}' localhost:3000/api/health)" = 200
                                                       # expect: exit 0 — el health check REAL responde
pnpm exec tsx --env-file=.env scripts/check-mp-sandbox.ts
                                                       # expect: exit 0 — crea y lee una Preference real
```

**Checkpoint**
```bash
git add -A && git commit --allow-empty -m "step 1: scaffold, toolchain, CI, MP sandbox check"
git tag step-01-scaffold
# rollback: git reset --hard step-01-scaffold
```

---

#### Step 2 — Esquema de base de datos + migración + seed

**Do**
Escribir `src/db/schema.ts` exactamente como en §4 (18 tablas), `drizzle.config.ts` con
`process.loadEnvFile()` al tope (ver §19.6), generar la primera migración con `pnpm db:generate`
(nombre de archivo decidido por la herramienta, nunca a mano) y aplicarla con `pnpm db:migrate` contra
`DIRECT_URL`. Escribir `src/db/seed.ts` con los mínimos de §4 "Seed data". Levantar el Postgres local
de pruebas (`docker-compose.yml`, §19.6) para que los tests de integración de pasos posteriores tengan
dónde correr, separado de la base real de Supabase.

**Files:** `src/db/schema.ts`, `drizzle.config.ts`, `src/db/seed.ts`, `src/db/client.ts`.

**Done when**
- [ ] WHEN `pnpm db:migrate` corre contra una base vacía THE SYSTEM SHALL crear las 18 tablas
      nombradas en §4 — verificado nombrando cada una, no contando un número.
- [ ] WHEN `pnpm db:migrate` corre una segunda vez sobre la misma base THE SYSTEM SHALL salir con
      código 0 sin aplicar cambios adicionales (la migración es un no-op idempotente para Drizzle).
- [ ] WHEN `pnpm db:seed` corre THE SYSTEM SHALL insertar al menos 12 productos con al menos una
      variante cada uno, al menos 2 combos con sus `combo_item`, al menos 1 banner, al menos 1
      testimonio publicado y al menos 1 post de blog publicado.
- [ ] WHEN se intenta insertar un `cart_line` con `variant_id` y `combo_id` ambos no nulos (o ambos
      nulos) THE SYSTEM SHALL rechazar la escritura por el constraint `chk_cart_line_exactly_one_item`.
- [ ] WHEN se intenta poner `stock_reserved` por encima de `stock_quantity` en `variant` THE SYSTEM
      SHALL rechazar la escritura por `chk_variant_reserved_lte_stock`.

**Verify**
```bash
pnpm test:db:up                                       # expect: exit 0, Postgres local healthy
pnpm db:migrate                                        # expect: exit 0
pnpm db:migrate                                        # expect: exit 0 — idempotente, segunda corrida
for t in category product variant combo combo_item customer cart cart_line order order_line \
         payment payment_event reservation admin_user banner testimonial blog_post audit_log; do
  psql "$DATABASE_URL" -c "\d $t" >/dev/null || exit 1
done                                                    # expect: exit 0 — las 18 tablas existen
pnpm db:seed                                            # expect: exit 0
psql "$DATABASE_URL" -c "select count(*) >= 12 as ok from product;" | grep -q ' t'
                                                        # expect: exit 0 — al menos 12 productos
psql "$DATABASE_URL" -c "select count(*) >= 2 as ok from combo;" | grep -q ' t'
                                                        # expect: exit 0 — al menos 2 combos
pnpm test tests/integration/schema-constraints.test.ts  # expect: exit 0
```

**Checkpoint**
```bash
git add -A && git commit --allow-empty -m "step 2: database schema, migration, seed"
git tag step-02-db-schema
```

---

#### Step 3 — Auth de admin

**Do**
Configurar `@supabase/supabase-js` + `@supabase/ssr` para sesión de cookie. Escribir
`src/server/auth/session.ts` (`getAdminSession()`) y `src/server/auth/guard.ts`
(`requireAdmin()`), `app/(admin)/admin/login/page.tsx`, `app/(admin)/admin/layout.tsx` con el primer
chequeo de guard, y `src/proxy.ts` con la redirección liviana de conveniencia. Documentar en
`workspace/CLAUDE.md` el procedimiento fuera de banda para crear el primer admin (Supabase dashboard
+ script de promoción).

**Files:** `src/server/auth/session.ts`, `src/server/auth/guard.ts`,
`app/(admin)/admin/login/page.tsx`, `app/(admin)/admin/layout.tsx`, `src/proxy.ts`.

**Done when**
- [ ] WHEN una request anónima llega a `/admin` (o cualquier subruta excepto `/admin/login`) THE
      SYSTEM SHALL redirigir a `/admin/login?next=<ruta original>`.
- [ ] WHEN se envían credenciales válidas en `/admin/login` THE SYSTEM SHALL crear una sesión y
      redirigir a la ruta original pedida en `next`.
- [ ] WHEN se envían credenciales inválidas THE SYSTEM SHALL mostrar un error sin revelar si el email
      existe.
- [ ] WHEN una sesión válida existe pero no hay fila correspondiente en `admin_user` THE SYSTEM SHALL
      denegar el acceso a `/admin/*` con 403, no asumir admin por el solo hecho de tener sesión de
      Supabase.
- [ ] WHEN se llama a `requireAdmin()` desde un Server Action sin sesión THE SYSTEM SHALL lanzar un
      error tipado `{ ok: false, error: { code: 'unauthorized' } }`, nunca ejecutar la mutación.

**Verify**
```bash
pnpm test tests/integration/auth-guard.test.ts          # expect: exit 0
pnpm typecheck && pnpm lint                              # expect: exit 0, exit 0
```

**Checkpoint**
```bash
git add -A && git commit --allow-empty -m "step 3: admin auth and route guard"
git tag step-03-admin-auth
```

---

#### Step 4 — CRUD admin de catálogo, variantes y stock

**Do**
Construir las páginas y Server Actions de `categoria`, `producto`+`variante`, y ajuste de stock con
registro en `audit_log`, todas detrás de `requireAdmin()`. El operador no técnico debe poder crear una
categoría, publicar un producto con al menos una variante, y ajustar stock, todo desde la UI sin tocar
código — este es el criterio literal, no una aspiración.

**Files (resumen; detalle por tarea en `tasks.json`):** `app/(admin)/admin/categorias/page.tsx`,
`app/(admin)/admin/productos/{page,[id]/page}.tsx`, `src/server/catalog/mutations.ts`,
`src/server/audit/log.ts`.

**Done when**
- [ ] WHEN el operador completa el formulario de categoría y lo envía THE SYSTEM SHALL crear la
      categoría y mostrarla en la lista sin recargar manualmente la página.
- [ ] WHEN el operador publica un producto sin ninguna variante THE SYSTEM SHALL rechazar la
      publicación con un mensaje claro ("agregá al menos una variante antes de publicar").
- [ ] WHEN el operador ajusta el stock de una variante THE SYSTEM SHALL escribir una fila en
      `audit_log` con `action = 'variant.stock_adjusted'`, el `actor_id` real, y el valor anterior y
      nuevo en `metadata`.
- [ ] WHEN un Server Action de catálogo se llama sin sesión de admin THE SYSTEM SHALL devolver
      `{ ok: false, error: { code: 'unauthorized' } }` y no escribir ninguna fila.
- [ ] WHEN se publica un producto, THE SYSTEM SHALL invalidar el caché de catálogo
      (`revalidateTag("catalog")`) de modo que la PLP pública refleje el cambio sin esperar el ciclo
      de revalidación de 300s.

**Verify**
```bash
pnpm test tests/integration/admin-catalog-crud.test.ts   # expect: exit 0
pnpm typecheck && pnpm lint                                # expect: exit 0, exit 0
```

**Checkpoint**
```bash
git add -A && git commit --allow-empty -m "step 4: admin catalog, variant and stock CRUD"
git tag step-04-admin-catalog
```

---

#### Step 5 — Catálogo público SSR con SEO/JSON-LD desde el día uno

**Do**
Construir PLP (`/productos`, `/productos/[categorySlug]`, `/combos`) y PDP (`/producto/[slug]`,
`/combo/[slug]`) como Server Components cacheados (ISR, `revalidate: 300`). Cada PDP emite JSON-LD
`Product`/`Offer` (precio, moneda, disponibilidad, política de entrega local) en el mismo paso en que
se construye la página — **no diferido a un paso posterior**, por ser la prioridad #1 del negocio.
Cada página exporta `generateMetadata` con `seo_title`/`seo_description` del producto/combo, URL
canónica estable (`NEXT_PUBLIC_SITE_URL` + ruta, nunca con parámetros de sesión). Usar `next/image`
para toda imagen de catálogo; el hero/carousel de combos se sirve en tamaños responsivos.

**Files (resumen):** `app/(storefront)/productos/*`, `app/(storefront)/producto/[slug]/page.tsx`,
`app/(storefront)/combos/*`, `src/lib/seo.ts`, `src/server/catalog/queries.ts`.

**Done when**
- [ ] WHEN se pide `GET /producto/[slug]` con JavaScript deshabilitado THE SYSTEM SHALL renderizar el
      precio y la disponibilidad reales en el HTML del servidor.
- [ ] WHEN se extrae el bloque `<script type="application/ld+json">` de una PDP publicada THE SYSTEM
      SHALL contener un objeto `Product` con `offers.price`, `offers.priceCurrency = "ARS"` y
      `offers.availability` coherente con el stock real.
- [ ] WHEN el precio de una variante cambia desde el admin THE SYSTEM SHALL reflejar el nuevo precio
      en la PDP dentro del ciclo de revalidación (300s) o inmediatamente vía `revalidateTag`.
- [ ] WHEN Lighthouse corre contra una PDP con perfil móvil simulado THE SYSTEM SHALL reportar LCP
      bajo 2.5s en el percentil estimado — ver §16 para el detalle del presupuesto.
- [ ] WHEN se pide una PDP de un slug que no existe THE SYSTEM SHALL responder `404`, nunca lanzar una
      excepción no manejada.

**Verify**
```bash
pnpm build && pnpm start &
sleep 3
curl -s --header 'X-Disable-JS: 1' localhost:3000/producto/creatina-monohidratada-300g \
  | grep -q 'application/ld+json'                        # expect: exit 0 — JSON-LD presente en el HTML crudo
pnpm test tests/integration/pdp-structured-data.test.ts   # expect: exit 0
pnpm test:e2e tests/e2e/catalog-seo.spec.ts                # expect: exit 0
```

**Checkpoint**
```bash
git add -A && git commit --allow-empty -m "step 5: public catalog SSR with SEO and JSON-LD"
git tag step-05-catalog-seo
```

---

#### Step 6 — Carrito server-authoritative

**Do**
Construir `src/server/cart/cart.ts` (`addToCart`, `updateCartLine`, `removeCartLine`,
`getCartTotals`) y la página `/carrito` con el drawer de shadcn (`Sheet`). Todos los totales se
recalculan desde la base en cada lectura; el precio nunca llega confiado desde el cliente.

**Files:** `src/server/cart/cart.ts`, `app/(storefront)/carrito/page.tsx`,
`src/components/storefront/CartDrawer.tsx`.

**Done when**
- [ ] WHEN se agrega una variante al carrito con una cantidad válida THE SYSTEM SHALL crear o
      actualizar la `cart_line` correspondiente y devolver el total recalculado desde la base.
- [ ] WHEN una request manipulada envía un `unitPrice` distinto al real de la variante THE SYSTEM
      SHALL ignorarlo — el total devuelto es siempre el precio real de `variant`/`combo` en ese
      instante, nunca el del request.
- [ ] WHEN se elimina la última línea del carrito THE SYSTEM SHALL mostrar el estado vacío con el
      botón "Ver catálogo".
- [ ] WHEN la cookie `mtz_cart` no existe o el carrito referenciado expiró THE SYSTEM SHALL crear un
      carrito nuevo en lugar de fallar.

**Verify**
```bash
pnpm test tests/integration/cart-server-authoritative.test.ts   # expect: exit 0
pnpm typecheck && pnpm lint                                        # expect: exit 0, exit 0
```

**Checkpoint**
```bash
git add -A && git commit --allow-empty -m "step 6: server-authoritative cart"
git tag step-06-cart
```

---

#### Step 7 — Checkout, reserva de stock, Mercado Pago y efectivo

**Do**
Implementar la reserva atómica de stock (`UPDATE variant SET stock_reserved = stock_reserved + $qty
WHERE id = $id AND stock_quantity - stock_reserved >= $qty RETURNING id` — y el equivalente sobre
`combo`), con TTL de 15 minutos registrado en `reservation`. Crear
`src/server/checkout/mercadopago.ts` (cliente MP, creación de `Preference` con `items`, `back_urls`,
`notification_url`), el Server Action que redirige al comprador al `init_point` devuelto, y
`app/api/webhooks/mercadopago/route.ts` exactamente como se detalla en §5. Implementar el camino
"efectivo": la orden se crea de inmediato en `pending_payment` con `payment_method = 'cash'` y la
reserva se **confirma** en el mismo paso (no hay momento de pago online al que anclarla — Decisión §4
Reservation / §20.3 #9). Agregar `app/api/cron/release-reservations/route.ts`, `GET` idempotente
guardado por `CRON_SECRET`, que libera reservas vencidas no comprometidas.

**Files (resumen):** `src/server/checkout/reservation.ts`, `src/server/checkout/mercadopago.ts`,
`src/server/checkout/order.ts`, `app/api/webhooks/mercadopago/route.ts`,
`app/api/cron/release-reservations/route.ts`.

**Done when**
- [ ] WHEN dos checkouts concurrentes compiten por la última unidad disponible de una variante THE
      SYSTEM SHALL dar exactamente un éxito y un "sin stock" — probado con un test de concurrencia que
      lanza ambas reservas en paralelo contra la misma fila.
- [ ] WHEN `POST /api/webhooks/mercadopago` recibe un payload con `x-signature` inválida THE SYSTEM
      SHALL responder `400` y no escribir ninguna fila en `payment_event`.
- [ ] WHEN el mismo `provider_event_id` llega dos veces THE SYSTEM SHALL responder `200` ambas veces
      y dejar exactamente una fila en `payment_event` y el conteo de `payment` sin cambios en la
      segunda entrega.
- [ ] WHEN el webhook recibe un pago `approved`, THE SYSTEM SHALL **refetchear** el pago real por id
      contra la API de Mercado Pago antes de escribir el estado — nunca confiar en el campo `status`
      del payload del webhook directamente.
- [ ] WHEN se elige el método "efectivo" en el checkout THE SYSTEM SHALL crear la orden en
      `pending_payment` al precio de lista completo, sin aplicar ningún descuento automático.
- [ ] WHEN `GET /api/cron/release-reservations` corre y encuentra una reserva vencida y no
      comprometida THE SYSTEM SHALL liberarla (`released_at`, devolver `stock_reserved`) y devolver
      `200` con el conteo de reservas liberadas.

**Verify**
```bash
pnpm test tests/integration/reservation-concurrency.test.ts   # expect: exit 0 (incluye el test de concurrencia)
pnpm test tests/integration/mercadopago-webhook.test.ts        # expect: exit 0 (firma, idempotencia, refetch)
pnpm test tests/integration/cash-checkout.test.ts               # expect: exit 0
test "$(curl -s -o /dev/null -w '%{http_code}' -X POST localhost:3000/api/webhooks/mercadopago \
  -H 'x-signature: ts=0,v1=deadbeef' -d '{}')" = 400              # expect: exit 0 — firma inválida rechazada
```

**Checkpoint**
```bash
git add -A && git commit --allow-empty -m "step 7: checkout, reservation, mercado pago, cash path"
git tag step-07-checkout-payments
```

---

#### Step 8 — Flujo de cumplimiento y comprobante interno

**Do**
Construir `/admin/pedidos` (lista con paginación offset, filtros por estado) y
`/admin/pedidos/[id]` (detalle, cambio de estado, botón "Marcar pagado" solo visible para pedidos en
efectivo). Implementar `src/server/orders/fulfillment.ts` con la máquina de transición de estado
explícita (`pending_payment → paid → preparing → ready/out_for_delivery → delivered`, más
`cancelled` desde cualquier estado anterior a `delivered`). Implementar `src/server/orders/receipt.ts`
que genera un comprobante interno simple (no fiscal) como texto/HTML imprimible.

**Files:** `app/(admin)/admin/pedidos/{page,[id]/page}.tsx`, `src/server/orders/fulfillment.ts`,
`src/server/orders/receipt.ts`.

**Done when**
- [ ] WHEN el operador intenta pasar un pedido de `pending_payment` directamente a `delivered` THE
      SYSTEM SHALL rechazar la transición — solo las transiciones adyacentes de la máquina de estado
      son válidas.
- [ ] WHEN el operador marca un pedido en efectivo como pagado THE SYSTEM SHALL pasar su estado a
      `paid`, escribir una fila en `audit_log` con `action = 'order.marked_paid_cash'`, y habilitar el
      botón de comprobante.
- [ ] WHEN se genera el comprobante de un pedido THE SYSTEM SHALL incluir cada línea con su nombre,
      cantidad y precio tal como quedaron en `order_line` al momento de la compra — nunca el precio
      actual del catálogo.
- [ ] WHEN un pedido pasa a `cancelled` desde cualquier estado anterior a `delivered` THE SYSTEM SHALL
      liberar cualquier reserva de stock asociada que aún no esté comprometida.

**Verify**
```bash
pnpm test tests/integration/order-fulfillment.test.ts   # expect: exit 0
pnpm typecheck && pnpm lint                                # expect: exit 0, exit 0
```

**Checkpoint**
```bash
git add -A && git commit --allow-empty -m "step 8: order fulfillment flow and internal receipt"
git tag step-08-fulfillment
```

---

#### Step 9 — Combos y merchandising de home

**Do**
Construir `/admin/combos` (CRUD de combo + `combo_item` de display) con su propio contador de stock
manual (nunca derivado de `variant`, Decisión §20.3 #8), `/admin/banners` (CRUD de banner con
`active_from`/`active_to`), y las secciones de home: carousel de banners, "combos más bendidos"
(`is_featured`), "nuevos" (`is_new`).

**Files (resumen):** `app/(admin)/admin/combos/*`, `app/(admin)/admin/banners/*`,
`app/(storefront)/page.tsx`, `src/components/storefront/Carousel.tsx`.

**Done when**
- [ ] WHEN el operador crea un combo con dos `combo_item` apuntando a variantes existentes THE SYSTEM
      SHALL mostrar "incluye: {quantity_label}" en la PDP del combo sin afectar el stock de esas
      variantes.
- [ ] WHEN el stock de un combo llega a 0 THE SYSTEM SHALL ocultar el botón de compra y mostrar "Sin
      stock" — sin tocar el stock de los componentes.
- [ ] WHEN un banner tiene `active_to` en el pasado THE SYSTEM SHALL dejar de mostrarlo en el carousel
      del home sin que el operador tenga que desactivarlo a mano.
- [ ] WHEN hay al menos un combo con `is_featured = true` THE SYSTEM SHALL mostrar la sección "Combos
      más vendidos" en el home; si no hay ninguno, la sección no se renderiza (sin un hueco vacío).

**Verify**
```bash
pnpm test tests/integration/admin-combos-banners.test.ts   # expect: exit 0
pnpm test:e2e tests/e2e/homepage-merchandising.spec.ts       # expect: exit 0
```

**Checkpoint**
```bash
git add -A && git commit --allow-empty -m "step 9: combos admin and homepage merchandising"
git tag step-09-combos-merchandising
```

---

#### Step 10 — Blog/FAQ + sitemap.xml + robots.txt + GSC + GA4

**Do**
Construir `/admin/blog` (CRUD con textarea Markdown + vista previa) y las rutas públicas `/blog`,
`/blog/[slug]`. Implementar `app/(storefront)/sitemap.ts` (incluye cada producto/combo/post
publicado) y `app/(storefront)/robots.ts`. Agregar la verificación de Google Search Console (meta tag
con `GOOGLE_SITE_VERIFICATION`) y el script de GA4 (`NEXT_PUBLIC_GA_MEASUREMENT_ID`), cargado de forma
que no bloquee el render inicial.

**Files (resumen):** `app/(admin)/admin/blog/*`, `app/(storefront)/blog/*`,
`app/(storefront)/sitemap.ts`, `app/(storefront)/robots.ts`, `src/app/layout.tsx` (GA4 + meta GSC).

**Done when**
- [ ] WHEN se publica un post (`published_at` no nulo) THE SYSTEM SHALL mostrarlo en `/blog` y hacerlo
      indexable; un post en borrador no aparece en el listado público ni en el sitemap.
- [ ] WHEN se pide `GET /sitemap.xml` THE SYSTEM SHALL listar cada producto, combo y post publicado
      con una URL canónica absoluta basada en `NEXT_PUBLIC_SITE_URL`.
- [ ] WHEN se pide `GET /robots.txt` THE SYSTEM SHALL permitir el rastreo del storefront público y
      excluir `/admin/` y `/api/`.
- [ ] WHEN se inspecciona el `<head>` de cualquier página pública THE SYSTEM SHALL contener la meta
      tag de verificación de Google Search Console y el script de GA4.

**Verify**
```bash
pnpm build && pnpm start &
sleep 3
test "$(curl -s -o /dev/null -w '%{http_code}' localhost:3000/sitemap.xml)" = 200
curl -s localhost:3000/sitemap.xml | grep -q '<urlset'          # expect: exit 0
test "$(curl -s -o /dev/null -w '%{http_code}' localhost:3000/robots.txt)" = 200
curl -s localhost:3000/robots.txt | grep -q 'Disallow: /admin/'   # expect: exit 0
pnpm test tests/integration/blog-and-sitemap.test.ts              # expect: exit 0
```

**Checkpoint**
```bash
git add -A && git commit --allow-empty -m "step 10: blog, sitemap, robots, GSC, GA4"
git tag step-10-content-seo
```

---

#### Step 11 — WhatsApp y testimonios

**Do**
Construir `src/lib/whatsapp.ts` (`buildWhatsAppLink(message)`), el botón flotante global
(`FloatingWhatsAppButton`, visible en todas las páginas públicas vía el layout raíz) y el botón
"Consultar por WhatsApp" por producto/combo con mensaje prellenado con el nombre real. Construir
`/admin/testimonios` (CRUD curado, sin cola de moderación porque no hay submisión pública — Decisión
§20.3 #12) y la sección de confianza en el home.

**Files:** `src/lib/whatsapp.ts`, `src/components/storefront/FloatingWhatsAppButton.tsx`,
`app/(admin)/admin/testimonios/*`, `src/components/storefront/TestimonialSection.tsx`.

**Done when**
- [ ] WHEN se hace clic en el botón flotante de WhatsApp desde cualquier página pública THE SYSTEM
      SHALL abrir un enlace `wa.me/<NEXT_PUBLIC_WHATSAPP_NUMBER>` con un mensaje genérico de saludo.
- [ ] WHEN se hace clic en "Consultar por WhatsApp" desde una PDP de producto THE SYSTEM SHALL abrir
      un enlace `wa.me` con el mensaje prellenado que incluye el nombre real de ese producto.
- [ ] WHEN se hace clic en el mismo botón desde una PDP de combo THE SYSTEM SHALL prellenar el nombre
      real de ese combo, no un texto genérico.
- [ ] WHEN el operador publica un testimonio THE SYSTEM SHALL mostrarlo en la sección de confianza del
      home en el orden de `sort_order`; uno no publicado no aparece.

**Verify**
```bash
pnpm test tests/unit/whatsapp-link.test.ts            # expect: exit 0
pnpm test:e2e tests/e2e/whatsapp-and-testimonials.spec.ts   # expect: exit 0
```

**Checkpoint**
```bash
git add -A && git commit --allow-empty -m "step 11: whatsapp button and testimonials"
git tag step-11-whatsapp-testimonials
```

---

#### Step 12 — Observabilidad, reconciliación y checklist de lanzamiento

**Do**
Implementar el logger JSON estructurado con `request_id` (`src/server/observability/logger.ts`),
integrar Sentry (captura de errores con release + contexto, source maps subidos en build), y
`app/api/cron/reconcile-payments/route.ts`: compara los pagos de Mercado Pago modificados desde la
última corrida contra el estado local de `payment`/`order` y alerta en caso de discrepancia
(`src/server/observability/reconciliation.ts`). Escribir el checklist de pre-lanzamiento en
`workspace/CLAUDE.md` §"Antes de lanzar" (GSC/GA4 verificados de verdad, credenciales de Mercado Pago
cambiadas de sandbox a producción, variables de entorno de producción puestas en Vercel).

**Files:** `src/server/observability/logger.ts`, `src/server/observability/reconciliation.ts`,
`app/api/cron/reconcile-payments/route.ts`, `vercel.json` (crons).

**Done when**
- [ ] WHEN una request pasa por cualquier Server Action o Route Handler THE SYSTEM SHALL loguear un
      objeto JSON con `request_id`, `event`, y `duration_ms` — nunca una sentencia de texto libre.
  **ACLARACIÓN DE MEDIO:** esta condición se verifica leyendo la salida de logs de un comando de
  prueba (medio: inspección de `stdout` capturado por el test), no desde un dashboard externo de
  terceros (eso vive en el checklist de post-lanzamiento, no aquí).
- [ ] WHEN se fuerza una excepción en una build con release configurado THE SYSTEM SHALL capturarla en
      Sentry con el `release` igual al SHA del build — verificado leyendo la respuesta de la API de
      Sentry por id de evento, nunca por inspección visual del dashboard.
- [ ] WHEN `GET /api/cron/reconcile-payments` corre sobre datos sembrados sin discrepancias THE SYSTEM
      SHALL reportar cero mismatches.
- [ ] WHEN se borra a mano la fila `payment` de una orden pagada sembrada y se vuelve a correr el cron
      de reconciliación THE SYSTEM SHALL reportar exactamente un mismatch para esa orden.
- [ ] WHEN `GET /api/cron/reconcile-payments` o `/api/cron/release-reservations` se llama sin el
      header `Authorization: Bearer $CRON_SECRET` correcto THE SYSTEM SHALL responder `401` y no
      ejecutar ningún trabajo.

**Verify**
```bash
pnpm test tests/integration/reconciliation.test.ts    # expect: exit 0 (caso limpio + caso con mismatch forzado)
test "$(curl -s -o /dev/null -w '%{http_code}' localhost:3000/api/cron/reconcile-payments)" = 401
                                                        # expect: exit 0 — sin CRON_SECRET, 401
pnpm test tests/integration/structured-logging.test.ts  # expect: exit 0
```

**Checkpoint**
```bash
git add -A && git commit --allow-empty -m "step 12: observability, reconciliation, launch checklist"
git tag step-12-observability-launch
```

---

### 9.1 Parity and cutover

NOT APPLICABLE — build greenfield, no se está reemplazando ningún sistema existente. MTZ Sport no
tiene una tienda previa cuyo comportamiento haya que preservar.

---

## 10. Environment Setup

### Prerequisites

| Herramienta | Versión | Chequeo |
|---|---|---|
| Node.js | 24.22.0 LTS "Krypton" | `node -v` |
| pnpm | 12.11.2 | `pnpm -v` |
| Docker (para Postgres local de tests) | cualquiera reciente | `docker -v` |
| Cuenta de Mercado Pago Developers (sandbox) | — | credenciales de prueba |
| Cuenta de Supabase | — | proyecto creado |
| Cuenta de Vercel | — | proyecto vinculado al repo |

### Accounts to create first

- **Supabase** (https://supabase.com) — crear el proyecto antes del paso 2; provee `DATABASE_URL`,
  `DIRECT_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`,
  `SUPABASE_SERVICE_ROLE_KEY`.
- **Mercado Pago Developers** (https://www.mercadopago.com.ar/developers) — crear la aplicación y
  obtener credenciales de **prueba** antes del paso 1; las credenciales de producción se cambian en el
  checklist del paso 12, nunca antes del lanzamiento real.
- **Google Search Console** — antes del paso 10, para obtener `GOOGLE_SITE_VERIFICATION`.
- **Google Analytics 4** — antes del paso 10, para obtener `NEXT_PUBLIC_GA_MEASUREMENT_ID`.
- **Vercel** — antes del paso 1, para que el primer deploy del esqueleto tenga dónde ir (recomendado,
  no bloqueante para correr el build localmente).

### Environment variables

| Variable | Propósito | Dónde obtenerla | Requerida desde el paso | ¿Secreta? |
|---|---|---|---|---|
| `DATABASE_URL` | Conexión pooled, runtime de la app | Dashboard de Supabase → Database → Connection pooling | 1 | sí |
| `DIRECT_URL` | Conexión directa, solo migraciones/scripts | Dashboard de Supabase → Database → Connection string | 2 | sí |
| `NEXT_PUBLIC_SUPABASE_URL` | URL del proyecto Supabase | Dashboard de Supabase → Settings → API | 3 | no (pública) |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Clave anónima del cliente Supabase | Dashboard de Supabase → Settings → API | 3 | no (pública) |
| `SUPABASE_SERVICE_ROLE_KEY` | Operaciones admin (Storage), solo servidor | Dashboard de Supabase → Settings → API | 3 | sí |
| `MERCADOPAGO_ACCESS_TOKEN` | Autenticación contra la API de Mercado Pago | Mercado Pago Developers → Credenciales | 1 | sí |
| `MERCADOPAGO_WEBHOOK_SECRET` | Verificación HMAC de `x-signature` | Mercado Pago Developers → Webhooks | 7 | sí |
| `NEXT_PUBLIC_SITE_URL` | URL canónica para SEO/JSON-LD/sitemap | definida por el equipo (dominio de producción o `http://localhost:3000` en dev) | 5 | no (pública) |
| `NEXT_PUBLIC_WHATSAPP_NUMBER` | Número para los enlaces `wa.me` | definida por el negocio | 11 | no (pública) |
| `NEXT_PUBLIC_GA_MEASUREMENT_ID` | Medición GA4 | Google Analytics 4 → Admin → Data Streams | 10 | no (pública) |
| `GOOGLE_SITE_VERIFICATION` | Meta tag de verificación de GSC | Google Search Console → Settings → Ownership verification | 10 | no (pública, pero sin uso fuera de esto) |
| `CRON_SECRET` | Autentica los dos endpoints `GET /api/cron/*` | generado por el equipo (string aleatorio) | 7 | sí |
| `TEST_DATABASE_URL` | Postgres local para tests de integración (§19.6) | `docker-compose.yml` — valor fijo de desarrollo, nunca producción | 2 | no (valor local fijo) |

`.env.example` se commitea con las 13 claves presentes y valores de ejemplo obviamente falsos. `.env`
y `.env.*.local` están en `.gitignore`. `src/lib/env.ts` valida con `zod` cada variable al arrancar la
app y falla ruidosamente ante una faltante — nunca cae a un default silencioso para un secreto. Las
variables server-only arriba marcadas "sí" en ¿Secreta? **nunca** llevan el prefijo `NEXT_PUBLIC_` —
cualquier variable con ese prefijo se trata como pública desde el momento en que se define.

**"Requerida desde el paso" es un contrato con §9, no una nota.** `src/lib/env.ts` valida solo las
variables cuyo paso ya se alcanzó en el checkout actual del build — así ningún paso temprano (por
ejemplo, el paso 1) falla por la ausencia de `CRON_SECRET`, que recién hace falta desde el paso 7.

### Files that must be committed

| Archivo | Por qué se commitea | Línea de excepción en el ignore file |
|---|---|---|
| `.env.example` | Documenta cada variable sin exponer secretos reales | `!.env.example` después del patrón `.env*` |
| `drizzle/**` | Migraciones generadas — historial de esquema, nunca editadas a mano | sin patrón que las excluya (no se toca `drizzle` en el ignore) |
| `.claude/**` | Configuración del agente de build (skills, rules, settings) | `!.claude/**` si el scaffold llegara a ignorar `.claude/` (se verifica abajo) |
| `biome.json`, `vitest.config.ts`, `playwright.config.ts`, `drizzle.config.ts`, `tsconfig.json`, `next.config.ts`, `docker-compose.yml`, `vercel.json` | Configs verify-críticas emitidas en §19.6 | ninguno de estos nombres cae bajo un patrón genérico del `.gitignore` de Next.js |
| `.nvmrc` | Fija la versión de Node | ninguno |

### Bootstrap

```bash
# order matters: ignore file + excepciones → init del repo → primer commit → install → servicios → migrate → seed

# 1) Toolchain
corepack enable --install-directory "$HOME/.local/bin"   # EACCES en bin global no escribible — usar dir explícito
corepack prepare pnpm@12.11.2 --activate
node -v   # expect v24.x

# 2) Scaffold — AUTOR de package.json. El scaffold genera el archivo; lo editamos en este mismo
#    bloque, antes del paso 1, nunca lo volvemos a emitir bajo workspace/.
pnpm create next-app@latest . --ts --app --tailwind --biome --src-dir --use-pnpm
pnpm approve-builds --all          # fix de ERR_PNPM_IGNORED_BUILDS (pnpm 11+/12) — ver ts-node.md Gotchas
pnpm install --frozen-lockfile     # el gate real: exit 0 solo después de approve-builds

# pnpm-workspace.yaml deja un stub de ORACIÓN, no de booleano — corregirlo a un valor real:
cat > pnpm-workspace.yaml <<'EOF'
allowBuilds:
  sharp: true
EOF

# 3) Pines exactos de este blueprint — el scaffold trae versiones más viejas, las sobreescribimos:
pnpm add -D typescript@5.9.3 @biomejs/biome@2.5.15 vitest@5.0.5 @playwright/test@1.64.1 tsx@4.23.15
pnpm add zod@4.6.7 @tanstack/react-query@5.104.3 react-hook-form@7.90.0 \
  drizzle-orm@0.45.4 postgres@3.4.9 @supabase/supabase-js@2.118.0 @supabase/ssr@0.12.7 \
  mercadopago@3.6.1
pnpm add -D drizzle-kit@0.31.11

# 4) package.json: nombre, engines, packageManager y scripts — edición, no re-emisión
pnpm pkg set name="mtz-sport"
pnpm pkg set engines.node=">=24"
pnpm pkg set packageManager="pnpm@12.11.2"
pnpm pkg set scripts.typecheck="tsc --noEmit"
pnpm pkg set scripts.lint="biome check ."
pnpm pkg set scripts.lint:fix="biome check --write ."
pnpm pkg set scripts.test="vitest run"
pnpm pkg set scripts.test:watch="vitest"
pnpm pkg set scripts.test:e2e="playwright test"
pnpm pkg set scripts.db:generate="drizzle-kit generate"
pnpm pkg set scripts.db:migrate="drizzle-kit migrate"
pnpm pkg set scripts.db:studio="drizzle-kit studio"
pnpm pkg set scripts.db:seed="tsx --env-file=.env src/db/seed.ts"
pnpm pkg set scripts.test:db:up="docker compose up -d --wait"
pnpm pkg set scripts.test:db:down="docker compose down"
pnpm pkg set scripts.test:db:reset="docker compose down -v && pnpm test:db:up"
pnpm pkg set scripts.check:mp-sandbox="tsx --env-file=.env scripts/check-mp-sandbox.ts"
pnpm pkg set scripts.reconcile:payments="tsx --env-file=.env src/server/observability/reconciliation.ts"

# 5) Copia NO destructiva del workspace del bundle — jamás pisa un archivo que el build ya cambió.
#    rsync --ignore-existing exits 0 tanto si copia como si todo ya existía (a diferencia de
#    `cp -Rn`, que sale 1 al saltar un archivo en BSD/macOS — ver §19).
rsync -a --ignore-existing blueprints/mtz-sport/workspace/ ./
# Nunca se sobrescriben con esta copia: package.json, pnpm-lock.yaml — una vez instalado, cualquier
# cambio a esos dos archivos es manual, no por esta copia.

# 6) Repo de git — Bootstrap crea lo que los Checkpoints de §9 necesitan. Idempotente.
git rev-parse --git-dir >/dev/null 2>&1 || git init -b main
# El .gitignore ya llegó con la copia del paso 5, ANTES de este commit — ver tabla de arriba.
git add -A && git commit -m "chore: scaffold" --allow-empty

# 7) shadcn — init explícito, nunca interactivo
pnpm dlx shadcn@4.21.5 init --base radix --no-monorepo
pnpm dlx shadcn@4.21.5 add button input label select dialog dropdown-menu card table toast form badge carousel sheet

# 8) Biome: css.parser.tailwindDirectives YA viene en el biome.json emitido en §19.6 (copiado en el
#    paso 5), ANTES de este primer lint:
pnpm exec biome check --write .

# 9) Playwright necesita los binarios de navegador — sin esto, todo test E2E falla duro:
pnpm exec playwright install --with-deps

# 10) Servicio local de Postgres para integración (nunca producción) + migraciones + seed
pnpm test:db:up
pnpm db:generate
pnpm db:migrate
pnpm db:seed

echo "Bootstrap completo. Verificar con: pnpm install --frozen-lockfile && pnpm typecheck && pnpm lint"
```

Re-correr este bloque completo sobre un árbol ya bootstrapeado es seguro: `approve-builds`,
`pnpm pkg set`, `pnpm dlx shadcn init`, `git init`/`commit --allow-empty`, y la copia `rsync
--ignore-existing` son todos no-destructivos y salen con código 0 la segunda vez.

---

## 11. Dependencies

Cada pin de abajo viene de la verificación en vivo realizada en esta sesión el **2026-10-15**
(equivalente al reporte de un `stack-researcher`), que es la autoridad para este blueprint.
`knowledge/runtime-tracks/ts-node.md` (verificado 2026-07-27) no aportó ningún pin aquí porque los 17
paquetes de runtime/desarrollo fueron re-verificados explícitamente hoy — se cita solo como referencia
de las convenciones del track (resolución de módulos, gotchas de scaffold), no como fuente de versión.

### Runtime

| Paquete | Versión | Fuente | Verificado | Instalado por | Propósito |
|---|---|---|---|---|---|
| next | 16.4.1 | https://registry.npmjs.org/next | 2026-10-15 | §10 Bootstrap (scaffold) | framework full-stack |
| react / react-dom | 19.3.1 / 19.3.1 | https://registry.npmjs.org/react | 2026-10-15 | §10 Bootstrap (scaffold) | UI |
| typescript | 5.9.3 (exacto) | https://registry.npmjs.org/typescript | 2026-10-15 | §10 Bootstrap (override del scaffold) | lenguaje — 7.0.2 rechazado, ver Decisión #1 |
| tailwindcss | ^4.3.3 | https://registry.npmjs.org/tailwindcss | 2026-10-15 | §10 Bootstrap (scaffold) | estilos CSS-first |
| @tailwindcss/postcss | ^4.3.3 | https://registry.npmjs.org/@tailwindcss/postcss | 2026-10-15 | §10 Bootstrap (scaffold) | integración Next/PostCSS |
| drizzle-orm | 0.45.4 (exacto) | https://registry.npmjs.org/drizzle-orm | 2026-10-15 | §10 Bootstrap | ORM — v1 es release candidate, rechazado (Decisión #2) |
| postgres | ^3.4.9 | https://registry.npmjs.org/postgres | 2026-10-15 | §10 Bootstrap | driver Postgres (postgres.js) para todo acceso de datos de la app |
| @supabase/supabase-js | ^2.118.0 | https://registry.npmjs.org/@supabase/supabase-js | 2026-10-15 | §10 Bootstrap | Auth + Storage únicamente |
| @supabase/ssr | ^0.12.7 | https://registry.npmjs.org/@supabase/ssr | 2026-10-15 | §10 Bootstrap | sesión de cookie server-side |
| @tanstack/react-query | ^5.104.3 | https://registry.npmjs.org/@tanstack/react-query | 2026-10-15 | §10 Bootstrap | estado de servidor en el panel admin |
| zod | ^4.6.7 | https://registry.npmjs.org/zod | 2026-10-15 | §10 Bootstrap | validación — API v4, nunca forma v3 (Decisión #4) |
| react-hook-form | ^7.90.0 | https://registry.npmjs.org/react-hook-form | 2026-10-15 | §10 Bootstrap | formularios admin y checkout |
| mercadopago | ^3.6.1 | https://registry.npmjs.org/mercadopago | 2026-10-15 | §10 Bootstrap | SDK oficial de pagos |

### Development

| Paquete | Versión | Fuente | Verificado | Instalado por | Propósito |
|---|---|---|---|---|---|
| @biomejs/biome | ^2.5.15 | https://registry.npmjs.org/@biomejs/biome | 2026-10-15 | §10 Bootstrap (override del scaffold) | lint + format, clave `includes` |
| vitest | ^5.0.5 | https://registry.npmjs.org/vitest | 2026-10-15 | §10 Bootstrap | unit + integration |
| @playwright/test | ^1.64.1 | https://registry.npmjs.org/@playwright/test | 2026-10-15 | §10 Bootstrap | E2E |
| tsx | ^4.23.15 | https://registry.npmjs.org/tsx | 2026-10-15 | §10 Bootstrap | runner de scripts TS (seed, sandbox check, reconciliación) |
| drizzle-kit | 0.31.11 (exacto) | https://registry.npmjs.org/drizzle-kit | 2026-10-15 | §10 Bootstrap | CLI de migraciones |
| shadcn (CLI) | ^4.21.5 | https://registry.npmjs.org/shadcn | 2026-10-15 | §10 Bootstrap (`pnpm dlx`, no es dependencia instalada) | copia componentes — nunca `shadcn-ui`, deprecado (Decisión #3) |
| @axe-core/playwright | sin pin — **UNVERIFIED, verificar antes de instalar** | no verificado en esta sesión | — | paso de accesibilidad (§15), a instalar cuando se confirme versión | chequeo automatizado de axe sobre rutas reales |
| postgres (imagen Docker) | `postgres:17-alpine` — familia verificada, patch no re-confirmado hoy | hub.docker.com/_/postgres | 2026-10-15 (familia, no el patch exacto) | `workspace/docker-compose.yml` (§19.6) | Postgres local solo para tests de integración, nunca producción |

### Deliberately not used

| Rechazado | En su lugar | Por qué |
|---|---|---|
| TypeScript 7.0.2 | TypeScript 5.9.3 exacto | Sin API de compilador programático estable; Next.js solo la soporta detrás de `experimental.useTypeScriptCli` |
| drizzle-orm@1.0.0-rc.x | drizzle-orm@0.45.4 exacto | Release candidate, no la línea estable |
| `shadcn-ui` (paquete npm) | `shadcn` (CLI) | El paquete está deprecado; el nombre correcto desde hace versiones es `shadcn` |
| ESLint | Biome | Un solo linter+formatter, ya cubre todo lo que este proyecto necesita |
| Prisma | Drizzle | Esquema como código ligero, sin cliente generado pesado, migración por diff |
| Stripe | Mercado Pago | Mercado Pago es el método relevante y esperado en Argentina; Stripe no es un rail local |
| Un segundo query path vía `@supabase/supabase-js` hacia las tablas de negocio | Drizzle + `postgres` exclusivamente | Evita dos sistemas de verdad sobre el mismo dato — ver §2 |

---

## 12. Deployment Strategy

### Hosting

**Vercel**, plan que soporte Cron Jobs (Hobby los permite con límites; si la frecuencia de 5 minutos
del cron de liberación de reservas excede el límite del plan, se sube a Pro antes del lanzamiento —
anotado en el checklist del paso 12). Build command: `pnpm build`. Output: manejado por el adaptador
Next.js de Vercel (sin `output: "standalone"` salvo que se decida self-host más adelante). Runtime:
Node.js (no Edge) para las rutas que usan Drizzle/`postgres` y el SDK de Mercado Pago, porque ambos
necesitan sockets TCP que el runtime Edge no expone (ver `knowledge/stack-compatibility.md`, "Raw-TCP
database driver + a runtime without TCP sockets").

### Environments

| Entorno | Rama | URL | Base de datos | Modo de terceros |
|---|---|---|---|---|
| Local | — | `localhost:3000` | Supabase de desarrollo (proyecto separado) + Postgres Docker para tests | credenciales sandbox de Mercado Pago |
| Preview | cualquier PR | URL automática de Vercel | mismo proyecto Supabase de desarrollo | credenciales sandbox de Mercado Pago |
| Producción | `main` | dominio real de MTZ Sport | proyecto Supabase de producción | credenciales de producción de Mercado Pago |

### CI/CD

**Tier 1 (Standard)** — hay usuarios pagando desde el día uno de operación real:

```
PR abierto      → lint · typecheck · tests unitarios + integración (contra el Postgres de docker-compose) · deploy preview
merge a main    → mismo suite completo · migraciones · deploy a producción · smoke test contra la URL en vivo
nocturno        → suite E2E completa, incluido el chequeo del sandbox de Mercado Pago
```

Branch protection en `main`: checks verdes requeridos, sin push directo.

### Release and rollback

Deploy por `git push` a `main` (Vercel despliega automáticamente). Rollback: un click en "Promote to
Production" sobre el deploy anterior en el dashboard de Vercel, o `vercel rollback` — ambos restauran
la revisión previa en menos de un minuto. Migraciones: forward-only, corridas como paso explícito del
pipeline antes de que la revisión nueva reciba tráfico (nunca en el arranque de la app, para evitar
que instancias concurrentes corran la migración en paralelo).

### Domain, DNS, TLS

Dominio apex + `www`, uno canónico (se decide con el negocio, probablemente apex) y el otro con
redirect 301 permanente. TLS automático de Vercel — verificar que la renovación automática esté
activa en el dashboard, no asumirlo. SPF/DKIM/DMARC no aplican en v1 (no hay email transaccional).

---

## 13. Testing Strategy

| Capa | Framework | Qué cubre | Dónde | Corre |
|---|---|---|---|---|
| Unit | Vitest 5.0.5 | `src/lib/money.ts`, `src/lib/whatsapp.ts`, lógica de reserva pura | `tests/unit/` | cada commit |
| Integration | Vitest 5.0.5 + Postgres real (docker-compose) | auth guard, CRUD admin, carrito, checkout/reserva/webhook, fulfillment, reconciliación | `tests/integration/` | cada commit |
| E2E | Playwright 1.64.1 | journeys críticos de abajo | `tests/e2e/` | pre-deploy + nocturno |

### Critical flows to cover E2E

1. Buscar un producto → agregarlo al carrito → completar checkout con el flag "efectivo" → ver la
   orden en `/pedido/[token]`.
2. Admin: iniciar sesión → publicar un producto nuevo con una variante → verlo aparecer en la PLP
   pública.
3. Admin: marcar un pedido en efectivo como pagado → verificar que el estado cambia y el comprobante
   se genera.

El journey de pago online real con Mercado Pago **no** se ejecuta contra la red real en CI (dependería
de infraestructura ajena y de un login de CLI, violando D4 de `testing.md`) — se cubre con el
`webhook.test.ts` de integración que **reproduce** un payload firmado grabado, y el smoke test en vivo
contra el sandbox real (paso 1, `scripts/check-mp-sandbox.ts`) corre una vez por build, no por cada
commit.

### Test data

Postgres local vía `docker-compose.yml` (§19.6), levantado con `pnpm test:db:up`, migrado y sembrado
con las mismas `drizzle-kit`/`seed.ts` que el entorno real, apuntando a `TEST_DATABASE_URL`. Cada
archivo de test resetea su propio estado (transacción revertida o `truncate` entre tests) — ningún
test depende del orden de ejecución.

### What is deliberately not tested

El comportamiento interno del SDK de Mercado Pago o de Drizzle (se asume correcto; se testea el uso
que este proyecto hace de ellos, no su funcionamiento interno). La renderización pixel-perfect del
diseño (se verifica con el pase de accesibilidad y con revisión visual manual, no con regresión
visual — el presupuesto de este proyecto no justifica mantener baselines de snapshot visual).

---

## 14. Security & Secrets

| Concern | Control | Implementado en |
|---|---|---|
| Almacenamiento de secretos | Variables de entorno de Vercel (producción) / `.env` local no commiteado | §10 |
| Rotación de secretos | Procedimiento manual documentado en `workspace/CLAUDE.md`; rotar `MERCADOPAGO_ACCESS_TOKEN` y `SUPABASE_SERVICE_ROLE_KEY` si alguna vez aparecen en un log o commit | `workspace/CLAUDE.md` |
| Validación de entrada | `zod` v4 en cada Server Action y Route Handler, antes de tocar lógica de negocio | `src/server/**/mutations.ts` |
| Output encoding / XSS | React escapa por defecto; el cuerpo de blog en Markdown se sanitiza al renderizar, nunca `dangerouslySetInnerHTML` sobre HTML crudo | `src/lib/seo.ts` / componente de render de blog |
| SQL injection | Solo queries parametrizadas vía Drizzle — ninguna SQL armada por concatenación de string | `src/db/**`, `src/server/**` |
| AuthN / AuthZ | Ver §8 — chequeo server-side en cada request y cada Server Action | `src/server/auth/*` |
| CSRF | Protección nativa de Server Actions de Next.js | framework |
| Rate limiting / abuso | NOT APPLICABLE en v1 — sin volumen que lo justifique; revisar si aparece abuso del formulario de checkout | §20.4 |
| Verificación de webhook | Firma HMAC `x-signature` verificada antes de parsear el body como confiable | `app/api/webhooks/mercadopago/route.ts` |
| Auditoría de dependencias | `pnpm audit` en CI, nocturno | pipeline CI |
| Security headers | CSP, `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin` — configurados en `next.config.ts` | `next.config.ts` |
| Manejo de PII | Nombre, teléfono, email, dirección de entrega — nunca datos de tarjeta (Checkout Pro de Mercado Pago los mantiene fuera de este sistema por completo, ver §9 paso 7) | `order`, `customer` |
| Higiene de logs | El logger estructurado (§16) nunca escribe tokens, contraseñas, ni el payload crudo completo de un webhook con datos sensibles sin redactar | `src/server/observability/logger.ts` |

**Reglas duras**
- Ningún secreto se commitea, se imprime en un log, se envía a un error tracker, ni se embebe en el
  bundle del cliente. Cualquier variable con el prefijo `NEXT_PUBLIC_` es pública desde el día en que
  se define.
- Toda verificación de autorización server-side corre antes del trabajo, nunca después.
- El webhook de Mercado Pago se verifica por firma antes de que su body se trate como confiable.

Este proyecto no maneja datos regulados más allá del PII ordinario de e-commerce (nombre, teléfono,
dirección, email) y referencias de pago — nunca datos crudos de tarjeta. No aplica ningún régimen
especial (salud, menores, datos financieros regulados) más allá de la protección estándar de PII de
consumidor en Argentina.

---

## 15. Accessibility

**Objetivo: WCAG 2.2 nivel AA.** MTZ Sport es un storefront público — nombrado explícitamente bajo la
European Accessibility Act en `knowledge/capabilities/accessibility.md` como ejemplo de shape de alta
exposición legal; aunque el público primario es argentino, se construye al estándar AA desde el día
uno porque retrofittearlo después cuesta varias veces más.

### Baseline requirements

Igual a la tabla estándar de `knowledge/capabilities/accessibility.md`: HTML semántico, un `<h1>` por
página, navegación completa por teclado con foco visible (≥3:1), formularios con `<label>` real
(nunca solo placeholder), imágenes con `alt` significativo, `prefers-reduced-motion` respetado, zoom a
200%/320px sin scroll horizontal.

### Verification

```bash
pnpm test:e2e tests/e2e/a11y.spec.ts   # expect: exit 0, 0 violaciones serias/críticas de axe
```

El paquete `@axe-core/playwright` queda marcado **UNVERIFIED** en §11 — antes de instalarlo, correr
`stack-researcher` para fijar su versión real; hasta entonces este `Verify` queda documentado pero no
ejecutable en CI (anotado como gap en el resumen de entrega).

Los chequeos automatizados cubren aproximadamente un tercio de los problemas reales. El pase manual de
teclado y un pase con lector de pantalla sobre los tres flujos críticos del §13 van en el checklist de
lanzamiento de §20.1 — no son un gate de build automatizable.

---

## 16. Observability & Cost

### Instrumentation

| Señal | Herramienta | Qué captura | Quién lo mira |
|---|---|---|---|
| Errores | Sentry | Excepciones no manejadas con release + `request_id` + usuario (si hay) | Operador técnico que mantiene el sitio |
| Logs | Logs nativos de Vercel (JSON estructurado) | `request_id`, `event`, `duration_ms` por operación | mismo |
| Uptime | Chequeo externo (Better Stack o UptimeRobot) sobre `/api/health` | Disponibilidad del sitio y de la base | mismo |
| Costos | Alertas de presupuesto de Vercel + Supabase + Mercado Pago | Gasto mensual por servicio | dueño del negocio |

### The metrics that matter for this project

| Métrica | Objetivo | Alertar en |
|---|---|---|
| p95 de latencia en `/api/webhooks/mercadopago` | < 1s | > 3s sostenido 5 min |
| Tasa de error 5xx en checkout | 0% | > 1% en 5 min |
| Retraso del cron de reconciliación (última corrida exitosa) | < 25 horas | > 30 horas sin corrida exitosa |
| Mismatches reportados por la reconciliación nocturna | 0 | cualquier valor > 0 |

### Health check

`GET /api/health` verifica una conexión real a Postgres (`select 1`), no solo que el proceso esté
vivo. Chequeado desde afuera de la infraestructura de Vercel (uptime externo) cada 1 a 5 minutos.

### Cost model

| Servicio | Tier gratis | Costo a escala v1 (unas pocas centenas de SKUs, tráfico modesto) | Costo a 10× | Riesgo a vigilar |
|---|---|---|---|---|
| Vercel | Hobby/Pro según límite de Cron | USD 0–20/mes | USD 20–100/mes | invocaciones de función si el tráfico crece mucho más rápido que lo esperado |
| Supabase | Free/Pro | USD 0–25/mes | USD 25–100/mes | almacenamiento de imágenes de producto si la galería crece sin comprimir |
| Mercado Pago | Sin costo fijo, comisión por transacción | variable según ventas | variable | ninguno estructural — el costo escala con ingresos reales |

**Costo mensual estimado al lanzamiento: USD 0–45.** El ítem más grande es la comisión de Mercado Pago
(proporcional a ventas, no a infraestructura). La palanca más barata para recortar es mantener el tier
gratuito de Supabase mientras el catálogo sea chico — no usar Storage para archivos pesados sin
comprimir primero con `next/image`/un pipeline de optimización.

---

## 17. Model Routing

NOT APPLICABLE — este proyecto no llama a ningún LLM en runtime. No hay generación de texto, chat, ni
clasificación por modelo en el flujo de ninguna de sus 12 pasos.

---

## 18. Skills to Use During Build

| Skill | Pasos de build | Por qué | Instalación |
|---|---|---|---|
| `frontend-design` | 5, 6, 9, 11 | UI de producción para PDP/PLP, carrito, home, sección de confianza | `/plugin marketplace add anthropics/skills` luego `/plugin install example-skills@anthropic-agent-skills` |
| `playwright-cli` | 5, 7, 9, 11, 15 | Autoría y CI de los tests E2E de catálogo, checkout, merchandising y accesibilidad | `npm install -g @playwright/cli@latest` luego `playwright-cli install --skills` |
| `/claude-seo-ai:audit` `:geo` | 5, 10 | Auditoría SEO clásica y de visibilidad en motores de respuesta IA, corrida después de que la capa agent-readable (JSON-LD, sitemap) esté en pie | `/plugin marketplace add Hainrixz/claude-seo-ai` luego `/plugin install claude-seo-ai@claude-seo-ai` luego `/reload-plugins` |
| `/humanizalo` | 10 | Copy de blog/FAQ en español natural, no genérico de IA | `git clone https://github.com/Hainrixz/humanizalo.git ~/.claude/skills/humanizalo` |

Ninguna de estas skills es una dependencia dura: si no está instalada, el builder sigue la guía propia
de este blueprint (§5, §6, §7, §15) y anota la sustitución en una línea, tal como indica
`knowledge/skills-registry.md`. `ui-ux-pro-max` y `emil-design-eng` **no** aparecen en esta tabla
porque el sistema de diseño de §7 ya fue producido como su respaldo documentado — no hace falta
invocarlas durante el build, los valores ya son literales reales.

---

## 19. Agent Workspace

Todo lo de esta sección se emite como archivos reales bajo `workspace/` en el bundle — ver el árbol
completo en §3. La copia hacia la raíz del proyecto está en §10 Bootstrap, paso 5, en su forma
**no destructiva** (`rsync -a --ignore-existing`).

### 19.1 `CLAUDE.md`

Ver `workspace/CLAUDE.md` — contenido completo reproducido ahí (bajo 200 líneas, comandos primero,
incluye la sección en lenguaje llano para el operador no técnico).

### 19.2 `AGENTS.md`

Ver `workspace/AGENTS.md` — stub de ~20 líneas que apunta a `CLAUDE.md` como fuente canónica.

### 19.3 `.claude/settings.json`

Ver `workspace/.claude/settings.json` — permission allowlist que cubre cada comando `Verify` de §9 y
cada línea del gate de §20.1.

### 19.4 Project skills — `.claude/skills/<name>/SKILL.md`

| Skill | Dispara con | Qué automatiza |
|---|---|---|
| `agregar-producto-o-combo` | "agregar un producto", "cargar un combo nuevo", "publicar stock" | El procedimiento completo para que el operador (o un agente ayudándolo) cargue un producto/variante o un combo nuevo sin tocar código, con su verificación |
| `checklist-seo` | "revisar SEO", "antes de publicar un producto", "chequeo de SEO" | Corre la lista de chequeos de datos estructurados, metadata y sitemap sobre una URL dada |

### 19.5 `.claude/rules/*.md`

| Archivo | `paths` globs | Cubre |
|---|---|---|
| `.claude/rules/database.md` | `src/db/**`, `drizzle/**` | Esquema, migraciones, la regla de "Drizzle es la única autoridad" |
| `.claude/rules/payments.md` | `src/server/checkout/**`, `app/api/webhooks/**` | Firma de webhook, refetch-on-webhook, reservas, nunca descuento automático en efectivo |
| `.claude/rules/styling-design-system.md` | `src/components/**`, `src/app/globals.css` | Tokens, nunca hex crudo, modo oscuro sin toggle |
| `.claude/rules/seo-agent-readable.md` | `src/app/(storefront)/**` | JSON-LD, metadata, URL canónica estable |

### 19.6 Verify-critical config and local infrastructure

Cada archivo de abajo es un archivo real bajo `workspace/`, en la ruta exacta que ocupa en el
proyecto — ver el contenido completo de cada uno en su propio archivo dentro del bundle
(`workspace/biome.json`, `workspace/vitest.config.ts`, etc.). Esta tabla es el índice y la
reconciliación, no una repetición del contenido.

| Archivo | Ruta en el proyecto | `Verify` que lo necesitan | Resolución/env que lleva | Exclusión de la ruta del bundle |
|---|---|---|---|---|
| `biome.json` | `biome.json` | pasos 1, 3–12 (`pnpm lint`), §20.1 | `css.parser.tailwindDirectives: true`; ningún paquete mandatado necesita condición de export especial | `files.includes` lista `"!blueprints/**"` |
| `vitest.config.ts` | `vitest.config.ts` | pasos 2–12 (`pnpm test`), §20.1 | alias `@` → `src/`; `setupFiles: ["./tests/setup.ts"]` carga `.env` vía `process.loadEnvFile()` | `test.exclude` lista `"blueprints/**"` |
| `playwright.config.ts` | `playwright.config.ts` | pasos 5, 7, 9, 11, 15, §20.1 | `process.loadEnvFile()` al tope del archivo — el CLI de Playwright no hereda el loader de Next | `testIgnore` lista `"**/blueprints/**"` |
| `drizzle.config.ts` | `drizzle.config.ts` | pasos 2, 7, 8, 9, 10, §10 Bootstrap | `process.loadEnvFile()` antes de leer `DIRECT_URL`; sin alias ni condición de export — Drizzle Kit resuelve el esquema por ruta de archivo plana | n/a — `drizzle-kit` no camina el árbol del proyecto, solo el `schema` apuntado |
| `tsconfig.json` | `tsconfig.json` | pasos 1–12 (`pnpm typecheck`), §20.1 | `module: "nodenext"`, `allowImportingTsExtensions: true`, `rewriteRelativeImportExtensions: true` — la convención única del track, ver matriz abajo | `exclude` lista `"blueprints"` |
| `next.config.ts` | `next.config.ts` | pasos 1, 5, 10, 12, §20.1 (`pnpm build`) | `cacheComponents: true`; headers de seguridad de §14 | n/a — Next no indexa `blueprints/` salvo que esté bajo `app/`, y no lo está |
| `src/app/globals.css` | `src/app/globals.css` | paso 1 (primer `lint`), paso 7 (design system) | tokens `@theme` de §7, ambos sets light/dark vía `@media (prefers-color-scheme: dark)` | n/a — no es un archivo que camine el árbol |
| `.env.example` | `.env.example` | §10 (toda variable) | n/a | n/a |
| `.nvmrc` | `.nvmrc` | §10 | n/a | n/a |
| `docker-compose.yml` | `docker-compose.yml` | pasos 2, 3, 4, 6, 7, 8, 9, 10, 12 (`pnpm test:db:up`) | `TEST_DATABASE_URL` coincide con el puerto expuesto (54329) — ver tabla de reconciliación abajo | `.dockerignore` no necesita excluir `blueprints/` (no se construye una imagen de este proyecto en v1) |
| `vercel.json` | `vercel.json` | paso 7 (release-reservations), paso 12 (reconcile-payments) | n/a — las rutas de cron ya validan `CRON_SECRET` internamente | n/a |
| `tests/setup.ts` | `tests/setup.ts` | todo `pnpm test` | `process.loadEnvFile()` con `try/catch` | n/a |
| `tests/fixtures/mercadopago-webhook-payment-approved.json` | `tests/fixtures/mercadopago-webhook-payment-approved.json` | paso 7 (`mercadopago-webhook.test.ts`) | input fijo, no diffeado como salida — ver *Byte-exact artifact reconciliation* abajo | n/a |
| `.gitignore` | `.gitignore` | §10 Bootstrap, antes del primer commit | lleva las excepciones de la tabla "Files that must be committed" | se autoexcluye de nada — es el propio mecanismo de exclusión |

**La copia del workspace en sí (§10, paso 5) usa `rsync -a --ignore-existing`**, documentada ahí mismo
con el comentario de por qué (`cp -Rn` sale con código 1 al saltar un archivo en BSD/macOS, rompiendo
la propiedad de "seguro de repetir" bajo `set -e`).

#### Resolution convention matrix

**La convención, declarada una sola vez:** especificadores relativos `.ts` en cada import dentro de
`src/` y `scripts/`, con `allowImportingTsExtensions: true` y `rewriteRelativeImportExtensions: true`
en `tsconfig.json` — la convención exacta de `knowledge/runtime-tracks/ts-node.md`, "Module
resolution — decided once, for every loader".

| Contexto | Comando que lo ejercita | Forma de la convención ahí | Config + ajuste literal que lo hace funcionar |
|---|---|---|---|
| Código de aplicación | `pnpm build` (Next/Turbopack) | resuelve cualquiera de las dos formas | `next.config.ts` — Turbopack no necesita el flag, pero `tsconfig.json` lo lleva igual por consistencia con `tsc --noEmit` |
| Archivos de test | `pnpm test` (Vitest) | resuelve cualquiera de las dos formas | `vitest.config.ts` — Vite internamente también resuelve ambas formas |
| Scripts standalone | `pnpm db:seed`, `pnpm check:mp-sandbox`, `pnpm reconcile:payments` (`tsx --env-file=.env <script>.ts`) | especificador relativo `.ts` — tsx hace *type-stripping* y resuelve la extensión literal, por eso debe ser `.ts`, nunca `.js` | `tsconfig.json` — `allowImportingTsExtensions: true` permite que el código fuente lo escriba así y siga tipando correctamente |
| Build de tipos | `pnpm typecheck` (`tsc --noEmit`) | exige las dos flags juntas o falla con `TS5097` sobre cualquier import `.ts` | `tsconfig.json` — ambas flags activas |

#### Cross-artifact value reconciliation

| Valor compartido | Fuente única — archivo que lo decide | Valor literal | Dónde más aparece | Comparado |
|---|---|---|---|---|
| Nombre del paquete | `package.json` (`pnpm pkg set name=...`, §10) | `mtz-sport` | `vercel.json` (nombre del proyecto en Vercel, configurado igual en el dashboard), ruta del bundle `./blueprints/mtz-sport/` | sí |
| Puerto de la app en dev/CI | `next.config.ts` (default de Next, no sobreescrito) | `3000` | `playwright.config.ts` (`baseURL` default), comandos `curl localhost:3000` en §9 pasos 1, 5, 10 | sí |
| Puerto del Postgres de test | `docker-compose.yml` | `54329` | `.env.example` (`TEST_DATABASE_URL`), `tests/setup.ts` (vía la misma variable) | sí |
| Ruta del webhook de Mercado Pago | `app/api/webhooks/mercadopago/route.ts` | `/api/webhooks/mercadopago` | §5 tabla de rutas, §9 paso 7, `.claude/settings.json` (allowlist de `curl`) | sí |
| Ruta del health check | `app/api/health/route.ts` | `/api/health` | §9 paso 1, §16, §20.1 | sí |
| Versión de Node | `.nvmrc` | `24` | `package.json` (`engines.node: ">=24"`), `corepack` en §10 | sí |
| Versión de pnpm | `package.json` (`packageManager`) | `pnpm@12.11.2` | `corepack prepare` en §10 | sí |

#### Byte-exact artifact reconciliation

NOT APPLICABLE — ningún `Verify` de este blueprint compara una salida real contra un literal
almacenado byte a byte. Todas las aserciones son sobre propiedades (código de estado, existencia de
una tabla, forma de un objeto, presencia de un campo en JSON-LD) o sobre umbrales (`>= 12 productos`).
El único archivo "fijo" relevante, `tests/fixtures/mercadopago-webhook-payment-approved.json`, es un
**input** que el test de integración del webhook envía como body simulado — nunca algo contra lo que
se diffea una salida del sistema — así que no entra en esta obligación.

---

## 20. Acceptance Gate, Risks & Decision Log

### 20.1 Global acceptance gate

El proyecto está **terminado** cuando cada comando de abajo sale con código 0 sobre un checkout
limpio, y no antes.

```bash
pnpm install --frozen-lockfile          # expect: exit 0
pnpm typecheck                           # expect: exit 0, cero errores
pnpm lint                                # expect: exit 0, cero errores/warnings
pnpm test                                # expect: exit 0, 0 failed, 0 skipped
pnpm test:e2e                            # expect: exit 0, 0 failed
pnpm build                               # expect: exit 0
( pnpm start & ) ; sleep 3
test "$(curl -s -o /dev/null -w '%{http_code}' localhost:3000/api/health)" = 200
                                          # expect: exit 0 — prueba que el artefacto construido es el que de verdad corre
```

Más estas comprobaciones manuales, cada una verificada una sola vez antes del lanzamiento:

- [ ] Cada paso de §9 tiene su tag de checkpoint en git (`git tag -l 'step-*'` lista 12).
- [ ] Cada archivo de la tabla "Files that must be committed" de §10 está presente en un checkout
      limpio (`git ls-files --error-unmatch <ruta>` sale 0 para cada uno, una invocación por ruta).
- [ ] El `.gitignore` fue agregado en el commit de Bootstrap de §10, no en un paso de §9
      (`git log --diff-filter=A --format=%H -- .gitignore` apunta al commit `chore: scaffold`).
- [ ] El Bootstrap de §10 fue re-corrido una vez sobre un árbol ya bootstrapeado, salió con código 0,
      y `package.json`/`pnpm-lock.yaml` siguen listando cada dependencia instalada.
- [ ] Cada fila de la tabla de *Cross-artifact value reconciliation* en §19.6 está marcada
      "Comparado: sí".
- [ ] Credenciales de Mercado Pago cambiadas de sandbox a producción en las variables de entorno de
      Vercel.
- [ ] GSC y GA4 verificados de verdad (no solo el código pegado) desde sus propios dashboards.
- [ ] Pase de teclado y un pase con lector de pantalla sobre los tres flujos críticos de §13.
- [ ] Un rollback fue ejecutado una vez, a propósito, en preview (§12).
- [ ] Cada no-objetivo de §1 sigue sin construirse.

**No se ignoran warnings.** Un warning tolerado se vuelve permanente, y el próximo warning real se
esconde adentro.

### 20.2 Risk register

| Riesgo | Probabilidad | Impacto | Señal temprana | Mitigación |
|---|---|---|---|---|
| El SEO es un resultado de meses, no un entregable de build | Alta | Medio | El dueño pregunta por el ranking a la semana del lanzamiento | El blueprint entrega la *arquitectura* SEO-ready (SSR, metadata, JSON-LD, sitemap, presupuesto de Core Web Vitals) como criterios de aceptación de §9; el ranking en sí se nombra en `workspace/CLAUDE.md` como esfuerzo continuo post-lanzamiento, nunca como "Done when" de un paso |
| Competencia de marketplaces (MercadoLibre, cadenas grandes) domina términos genéricos amplios | Media | Alto | Las palabras clave genéricas ("proteína whey") no mueven tráfico nuevo pese a estar bien optimizadas | La estrategia de contenido del paso 10 prioriza long-tail + intención local ("suplementos en Castelar", "creatina Zona Oeste") y términos de marca sobre competir de frente por términos nacionales genéricos — guía dejada en `workspace/CLAUDE.md` para quien escriba contenido de blog después |
| Desincronización de stock de combos | Media | Bajo | El stock de un combo no coincide con el stock real de sus componentes vendidos por separado | Riesgo aceptado por decisión explícita (Decisión #8): se documenta en `workspace/CLAUDE.md` como nota operativa — reconciliar el stock de combos a mano periódicamente, no es un defecto de build |
| El rendimiento móvil es la puerta real de adopción | Alta | Alto | Compradores en datos móviles abandonan una PDP lenta | Los criterios de Core Web Vitals/optimización de imagen viven en el paso 5 mismo, no en un paso de "pulido" tardío |
| Mercado Pago cambia su API o tiene una interrupción de servicio | Baja | Alto | El sandbox check del paso 1 empieza a fallar, o el webhook deja de recibir eventos | Refetch-on-webhook + reconciliación nocturna (paso 12) detectan la discrepancia incluso si el webhook se pierde; el checklist de lanzamiento confirma las credenciales de producción antes de abrir ventas reales |
| El operador no técnico se siente abrumado por el panel admin | Media | Medio | El operador pide ayuda para tareas que el panel ya debería cubrir sin código | Cada paso de admin (4, 8, 9, 10, 11) lleva como criterio literal "usable sin editar código"; `workspace/CLAUDE.md` incluye una sección en lenguaje llano para las tareas más comunes |

### 20.3 Decision log

| # | Decisión | Alternativa rechazada | Por qué | Se revertiría si |
|---|---|---|---|---|
| 1 | TypeScript 5.9.3 exacto | TypeScript 7.0.2 | Sin API de compilador programático estable; Next.js lo soporta solo detrás de un flag experimental | Next.js soporte TS7 de forma estable y el ecosistema de tooling (Vue/Svelte/Astro-equivalentes) migre |
| 2 | Drizzle ORM 0.45.4 exacto | drizzle-orm@1.0.0-rc.x | La línea 1.x es release candidate; un `^` sobre 0.x igual se mueve de minor y Drizzle rompe en minors | Drizzle 1.0 llegue a GA estable |
| 3 | `shadcn` CLI 4.21.5 | paquete `shadcn-ui` | Deprecado; el nombre correcto desde hace versiones es `shadcn` | Nunca — es una corrección de nombre, no una decisión de producto |
| 4 | zod v4 (`^4.6.7`), API top-level (`z.email()`, `.issues`) | zod v3 o forma mixta v3/v4 | Consistencia de código; v3 ya no es la línea activa | Nunca — es la versión actual |
| 5 | Drizzle + `postgres` para TODO el acceso de datos de negocio; Supabase SDK solo para Auth/Storage | Usar `@supabase/supabase-js` como segundo camino de consulta | Dos sistemas de verdad sobre la misma tabla es la fuente más común de bugs de datos en este stack | Nunca, salvo un rediseño completo de la capa de datos |
| 6 | Checkout guest-first, cuenta opcional solo para historial | Login obligatorio tipo B2B (considerado y rechazado) | La fricción de alta es el mayor abandono en e-commerce; no hay necesidad de negocio de un login obligatorio | El negocio introduzca precios negociados por cliente o funcionalidad que requiera cuenta |
| 7 | Modo oscuro: tokens completos desde el día uno, sin toggle manual (sigue `prefers-color-scheme`) | Toggle manual persistido con cookie + script anti-flash | Menos superficie de construcción sin sacrificar la regla de "no retrofittear modo oscuro" | Analytics muestre uso significativo de modo oscuro o un usuario lo pida explícitamente |
| 8 | Stock de combo gestionado a mano, independiente del stock de sus `variant` componentes | Derivar el stock del combo del mínimo stock de sus componentes | El catálogo es chico y el operador ya supervisa todo a mano; derivarlo automáticamente agrega una complejidad de sincronización que no se justifica a esta escala | El catálogo crezca lo suficiente para que la desincronización manual sea un problema recurrente real |
| 9 | Reserva de stock con TTL de 15 minutos, update atómico condicional (`WHERE stock_quantity - stock_reserved >= qty`) | Lock explícito a nivel de fila (`SELECT ... FOR UPDATE`) | El update condicional atómico resuelve la concurrencia sin mantener una transacción abierta durante el tiempo de respuesta de Mercado Pago | Un patrón de alta contención (ej. flash sales) exija locking explícito |
| 10 | Descuento en efectivo coordinado manualmente por WhatsApp, nunca calculado por el sistema | Campo de descuento automático por `payment_method = 'cash'` | Decisión explícita confirmada con el usuario; automatizarlo es una regla de negocio no pedida y fácil de hacer mal (ej. combinarla con otro descuento) | El negocio pida explícitamente automatizar una regla de descuento específica y acotada |
| 11 | Los 12 pasos de §9 son unidades "epic-level" deliberadamente amplias, descompuestas en 2–4 tareas de `tasks.json` cada una, agrupadas en exactamente 2 epics de 6 pasos | Seguir al pie la regla por defecto "un paso = una tarea = un epic" de `templates/blueprint-template.md`, que hubiera dado entre 10 y 18 pasos atómicos | Instrucción explícita y repetida de quien encargó este blueprint: mantener los 12 ítems de negocio como columna vertebral narrativa, dejando la granularidad fina para `tasks.json` | Nunca — es una decisión de forma del documento, no de arquitectura del producto |
| 12 | Blog en Markdown plano con textarea + vista previa, sin editor WYSIWYG | Editor de rich-text completo (ej. Tiptap) | El operador no técnico solo necesita escribir texto con algo de formato; Markdown + vista previa es suficiente y evita una dependencia pesada | El operador pida explícitamente formato visual complejo (tablas, embeds) que Markdown no cubra bien |

### 20.4 What to build next

1. Envíos por courier fuera de Castelar/Zona Oeste — cuando el negocio decida expandir la zona de
   entrega (gatillo de la tabla de Non-Goals).
2. Facturación fiscal automatizada (AFIP/ARCA) — cuando el volumen de ventas justifique automatizar lo
   que hoy hace el contador a mano.
3. Cuenta de cliente con historial multi-pedido self-service — cuando la tasa de recompra lo
   justifique.
4. Rate limiting sobre el formulario de checkout — si aparece abuso real (pedidos falsos, scraping de
   stock).
5. Toggle manual de modo oscuro — si el análisis de uso muestra demanda real.

---

*Fin del blueprint. El plan de obra es §9. Se detiene cuando §20.1 está verde.*
