# MTZ Sport — Bases del sistema

Resumen de cómo está armada la tienda y de las reglas que no se negocian. Es la puerta de entrada:
el detalle completo vive en [`blueprints/mtz-sport/blueprint.md`](../blueprints/mtz-sport/blueprint.md)
y las reglas operativas en [`CLAUDE.md`](../CLAUDE.md) y `.claude/rules/`.

---

## 1. Qué es

Tienda online de suplementos deportivos con entrega local en Castelar y Zona Oeste (Buenos Aires).

- **Compra sin cuenta** (guest-first): nombre, teléfono y, opcional, email.
- **Dos formas de pago:** Mercado Pago (Checkout Pro, en la web de MP) o efectivo al retirar/recibir.
- **Dos formas de entrega:** retiro en el local o entrega local coordinada por WhatsApp.
- **Panel admin** sin código para el operador: productos, combos, stock, pedidos, banners, blog,
  testimonios.

## 2. Stack

| Capa | Tecnología |
|---|---|
| Framework | Next.js 16 (App Router, `cacheComponents`, partial prefetching) |
| Lenguaje | TypeScript 5.9 (estricto) |
| Estilos | Tailwind v4 (CSS-first, tokens en `@theme`) + shadcn copiado al repo |
| Base de datos | PostgreSQL (Supabase) vía Drizzle ORM + driver `postgres` |
| Auth | Supabase Auth — **solo** para el admin |
| Pagos | Mercado Pago Checkout Pro |
| Hosting | Vercel (incluye los crons) |
| Calidad | Biome (lint/format), Vitest (unit + integración), Playwright (E2E), Sentry |

## 3. Arquitectura en capas

```
src/app/**         rutas, páginas, Server Actions, Route Handlers
   │  puede importar ↓
src/components/**  UI (server por defecto; "use client" solo en la hoja)
src/server/**      lógica de negocio: catálogo, carrito, checkout, pedidos, auth
   │
src/db/**          schema Drizzle + cliente (no importa nada interno)
src/lib/**         utilidades puras compartidas (dinero, schemas zod, tipos de vista)
```

| Capa | Puede importar de | Nunca |
|---|---|---|
| `app/` | `components`, `server`, `lib` | importar `db/` directo |
| `components/` | `lib`, otros componentes | importar `server/` o `db/` |
| `server/` | `db`, `lib` | importar React o `components/` |
| `db/` | nada interno | importar `server/` |

**Flujo público:** navegador → página (Server Component) → `src/server/catalog/queries.ts` →
Postgres. Las mutaciones (carrito, checkout) van por **Server Actions**, nunca por `fetch` del cliente.

**Flujo admin:** página `/admin/**` → `requireAdmin()` → `src/server/**/mutations.ts` → Postgres.

**Acceso a datos:** Drizzle es el **único** camino para leer/escribir tablas de negocio. El SDK de
Supabase se usa solo para la sesión del admin y Storage (imágenes). El schema se cambia únicamente en
`src/db/schema.ts` + `pnpm db:generate && pnpm db:migrate`; nunca desde el dashboard de Supabase, nunca
editando `drizzle/` a mano.

## 4. Modelo de datos (esencial)

| Grupo | Tablas |
|---|---|
| Catálogo | `category`, `product`, `variant` (precio + stock), `combo`, `combo_item` |
| Carrito | `cart` (token en cookie), `cart_line` |
| Pedidos | `order`, `order_line` (snapshot de nombre y precio), `customer` |
| Pagos | `payment`, `payment_event` (ledger de webhooks, idempotente) |
| Stock | `reservation` (retenciones con vencimiento) |
| Contenido | `banner`, `testimonial`, `blog_post` |
| Operación | `admin_user`, `audit_log` |

**Disponible para vender** = `stock_quantity − stock_reserved` (en `variant` y en `combo`).

**Estados del pedido:** `pending_payment → paid → preparing → ready → out_for_delivery → delivered`,
o `cancelled`.

## 5. Dinero, stock y pagos — reglas que no se negocian

1. **Dinero siempre en centavos enteros + moneda.** Nunca un float, tampoco en JSON
   (`src/lib/money.ts`).
2. **El cliente nunca manda un precio.** El carrito vive en la base, identificado por una cookie
   `httpOnly`; el pedido copia nombres y precios de la base al momento de comprar.
3. **Reserva atómica de stock.** Una sola sentencia SQL por línea chequea disponibilidad, suma a
   `stock_reserved` y crea la `reservation` (vence a los **15 minutos**). Todo o nada por pedido.
   Nunca "SELECT y después UPDATE".
4. **Mercado Pago:** la reserva queda abierta mientras el cliente paga. Si MP no responde, el pedido se
   cancela y el stock se libera en el acto.
5. **Efectivo:** la reserva se confirma (se descuenta el stock) al crear el pedido; queda
   `pending_payment` hasta que el operador lo marca pagado.
6. **Webhook de MP:** se verifica la firma HMAC sobre el body crudo, se registra el evento en
   `payment_event` (único por evento = idempotencia) y se **vuelve a consultar el pago a la API de MP**.
   Nunca se confía en el `status` que trae el webhook.
7. **Sin descuento automático por efectivo.** Es una conversación manual por WhatsApp, por decisión
   explícita del negocio.
8. **Crons (Vercel, con `Bearer CRON_SECRET`):**
   - `/api/cron/release-reservations` cada 5 min — libera reservas vencidas.
   - `/api/cron/reconcile-payments` una vez por noche — reporte de diferencias con MP.
9. **El catálogo cacheado se refresca** cada vez que cambia el stock vendible: al crear un pedido, al
   procesar un pago y al liberar reservas vencidas (además de cualquier edición del admin).

## 6. Rendimiento y caché

- Las consultas públicas del catálogo usan `"use cache"` con etiqueta `catalog` (se revalidan cada
  5 min como máximo, o al instante con `invalidateCatalog()` en `src/server/catalog/cache.ts`).
- Las páginas de producto, combo y categoría se pre-generan en el build (`generateStaticParams`).
- Las páginas SEO declaran `export const instant = false`: precio, disponibilidad y JSON-LD tienen que
  estar en el HTML del servidor **aunque el navegador no tenga JavaScript**. No se envuelven en un
  `<Suspense>` que muestre un esqueleto.
- Lo que es por visitante (el carrito del header) va en su propio `<Suspense>` con `connection()`:
  el resto de la página sigue siendo estática.

## 7. Sistema de diseño

**Una sola fuente de verdad:** `src/app/globals.css` (`@theme`). En los componentes no se escribe
ningún hex, ningún `white`/`black` crudo y ningún valor arbitrario `[...]`: si falta algo, se agrega
un token.

### Color (tokens semánticos)

| Token | Claro | Oscuro | Uso |
|---|---|---|---|
| `primary` | `#D71F2B` | `#D71F2B` | rojo del logo: botones primarios, badges, foco |
| `primary-fg` | `#FFFFFF` | `#FFFFFF` | texto sobre `primary` (5.1:1) |
| `primary-text` | `#D71F2B` | `#FF5C66` | rojo usado como texto (links, acentos de título) |
| `inverse` / `on-inverse` | `#15151B` / `#F7F7F3` | `#0C0C10` / `#F7F7F3` | bandas negras: header, hero, combos, footer |
| `on-inverse-muted` | `#B4B4BE` | igual | texto secundario sobre bandas negras |
| `inverse-raised` | `#22222B` | igual | botones y barra de categorías sobre bandas negras |
| `background` | `#F7F7F3` | `#15151B` | fondo de página |
| `surface` / `card` | `#FFFFFF` | `#22222B` | tarjetas, paneles |
| `border` | `#E5E5E0` | `#33333D` | divisores, bordes de input |
| `fg` | `#15151B` | `#EDEDE8` | texto |
| `fg-muted` | `#4B4B57` | `#9A9AA5` | texto secundario |
| `destructive` | `#C8242F` | `#FF6B6B` | errores, cancelar |
| `success` | `#15803D` | `#4ADE80` | confirmaciones, "Disponible" |
| `success-fg` | `#FFFFFF` | `#15151B` | texto/icono sobre `success` (botón de WhatsApp) |
| `overlay` / `on-overlay` | `#15151B` / `#F7F7F3` | igual | velo oscuro sobre fotos y su texto (hero) |

- El modo oscuro sigue **solo** `prefers-color-scheme`. No hay botón ni preferencia guardada en v1.
- Nunca negro puro ni blanco puro como texto de cuerpo.
- Contraste mínimo: 4.5:1 texto normal, 3:1 texto grande y bordes de componentes. Foco siempre
  visible.

### Marca

Logo en `public/brand/mtz-sports-logo.png` (pesa rusa negra, "MTZ" rojo, "sports" blanco, fondo
transparente). Los colores de la paleta salen de ese logo. La pesa rusa también está redibujada en
SVG (`KettlebellMark`) para usarla como recurso gráfico en cualquier tamaño y color. El storefront no
usa fotos de archivo: la foto del hero es propia (`public/fotos/`) y el resto son fotos de producto.

### Fotos de producto

Los productos del seed son reales, de marcas que se venden en Argentina (Star Nutrition, ENA Sport,
Gentech). Sus fotos son las oficiales de cada marca, descargadas de sus tiendas y normalizadas a
800×800 webp sobre fondo blanco, en `public/products/<marca>-<producto>.webp`. Las imágenes de los
combos y el banner del home están compuestas con esas mismas fotos. El cinturón, producto propio,
lleva el logo hasta tener foto. Los precios del seed son de ejemplo: el operador pone los reales
desde `/admin/productos`, y ahí también sube la foto de cada producto nuevo.

### Tipografía

Una sola familia: **Inter** (auto-hospedada con `next/font`). Display/h1/h2 en peso 800; h3 y
etiquetas en 600; cuerpo en 400.

### Espaciado, radios y forma

- Escala de espaciado base 4px: `4 · 8 · 12 · 16 · 24 · 32 · 48 · 64`.
- Radios: `8px` inputs, `full` (píldora) en los botones de acción del storefront, `16px` tarjetas, `full` badges y avatares.
- Sin sombras ni bordes de 1px en el storefront: los bloques se separan por relleno (`bg-card`,
  `bg-inverse`) y espacio.
- Ancho máximo de contenido: `1280px` (`max-w-7xl`).
- Formas de layout con nombre: `aspect-hero` (5:2), `grid-cols-checkout` (formulario + resumen de
  24rem), `grid-cols-label-value` (etiqueta + valor), `grid-cols-hero` (7fr + 5fr).
- `bleed`: una banda a todo el ancho dentro de la columna centrada (el layout es un contenedor
  `@container`, así que mide el ancho real sin la barra de scroll).
- Objetivos táctiles de al menos 24×24px.

### Movimiento

150–200ms para hover y foco; 250ms para el drawer del carrito y los modales. El lenguaje es el de
una página de producto tipo Apple, todo en CSS salvo dos piezas:

- **Cinta bajo el header:** tres mensajes que se turnan (`.ribbon-item`).
- **Hero:** el título sube palabra por palabra (`.word-rise`) y la foto se agranda al scrollear
  (`.scroll-grow`).
- **Secciones:** suben al entrar en pantalla (`.reveal`); la frase de "Comprar es así de simple" se
  enciende palabra por palabra (`.scroll-light`). Son animaciones CSS scroll-driven
  (`animation-timeline: view()`), sin JavaScript, dentro de `@supports`.
- **Carriles** (`Rail.tsx`, cliente): combos y nuevos en fila horizontal con snap y flechas.
- **Calculadora de proteína** (`ProteinCalculator.tsx`, cliente): el número cuenta hasta el valor
  nuevo y la barra se desliza.

Todo respeta `prefers-reduced-motion`: el carrusel no hace autoplay, las animaciones se apagan y la
cinta queda quieta en su primer mensaje.

## 8. Convenciones de código

1. Un componente por archivo, máximo 300 líneas.
2. Alias `@/` → `src/`. Imports relativos con extensión `.ts` literal.
3. Server-first: `"use client"` solo para estado, efectos o eventos, y lo más abajo posible.
4. Sin archivos barril (`index.ts` que re-exporta).
5. Toda Server Action y Route Handler valida su entrada con **zod v4** antes de tocar `src/server/`.
6. Los errores vuelven como resultado tipado: `{ ok: true, data } | { ok: false, error }`.
7. Variables de entorno solo a través de `src/lib/env.ts` (validadas al arrancar). Las secretas nunca
   llevan prefijo `NEXT_PUBLIC_`.
8. Ninguna dependencia nueva sin explicar el motivo en el commit.

## 9. Comandos

| Tarea | Comando |
|---|---|
| Desarrollo | `pnpm dev` |
| Verificación obligatoria antes de cerrar una tarea | `pnpm typecheck && pnpm lint && pnpm test` |
| E2E | `pnpm test:e2e` |
| Base de tests (Docker) | `pnpm test:db:up` · `pnpm test:db:down` |
| Migraciones | `pnpm db:generate` → `pnpm db:migrate` |
| Datos de ejemplo | `pnpm db:seed` |
| Build de producción | `pnpm build` |

## 10. Dónde mirar

| Tema | Archivo |
|---|---|
| Schema | `src/db/schema.ts` |
| Tokens de diseño | `src/app/globals.css` |
| Dinero | `src/lib/money.ts` |
| Carrito | `src/server/cart/cart.ts` · `src/app/(storefront)/cart-actions.ts` |
| Checkout y reservas | `src/server/checkout/order.ts` · `src/server/checkout/reservation.ts` |
| Webhook de MP | `src/app/api/webhooks/mercadopago/route.ts` · `src/server/checkout/webhook.ts` |
| Caché del catálogo | `src/server/catalog/cache.ts` |
| Sesión admin | `src/server/auth/session.ts` · `src/server/auth/guard.ts` |
| Reglas por área | `.claude/rules/*.md` |
| Diseño completo y decisiones | `blueprints/mtz-sport/blueprint.md` |
