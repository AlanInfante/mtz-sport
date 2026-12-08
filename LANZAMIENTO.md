# Lanzamiento de MTZ Sport — pasos en orden

Estado del código: todas las tareas del plan están hechas y el gate completo pasa
(`pnpm install --frozen-lockfile && pnpm typecheck && pnpm lint && pnpm test && pnpm build`).
Lo que sigue depende de cuentas y paneles externos.

## 1. Subir el código y conectarlo a Vercel
- [ ] `git push` de `main` a un repo remoto (GitHub).
- [ ] En Vercel: Add New → Project → importar el repo (Next.js se detecta solo).
- [ ] Todavía no hacer el deploy final: primero el paso 2.

## 2. Variables de entorno en Vercel
La lista completa (13) está en `.env.example`. Se cargan en Vercel → Settings → Environment Variables.

Las de servidor **nunca** llevan el prefijo `NEXT_PUBLIC_`:
- [ ] `SUPABASE_SERVICE_ROLE_KEY`
- [ ] `MERCADOPAGO_ACCESS_TOKEN`
- [ ] `MERCADOPAGO_WEBHOOK_SECRET`
- [ ] `CRON_SECRET` (lo inventás vos: texto largo y aleatorio; Vercel lo manda solo a los crons)
- [ ] `DATABASE_URL`
- [ ] `DIRECT_URL`
- [ ] Las otras 7 de `.env.example`

## 3. Base de datos de producción
- [ ] Con `DIRECT_URL` de producción en tu `.env` local: `pnpm db:migrate`.
- [ ] `pnpm db:seed` solo si querés datos iniciales (revisar antes qué carga).
- [ ] El esquema se cambia solo con Drizzle, nunca desde el panel de Supabase.

## 4. Mercado Pago
- [ ] Probar en sandbox: `pnpm check:mp-sandbox`.
- [ ] Pasar `MERCADOPAGO_ACCESS_TOKEN` de sandbox a producción en Vercel.
- [ ] En el panel de Mercado Pago, configurar la URL del webhook del dominio con el `MERCADOPAGO_WEBHOOK_SECRET`.

## 5. Primer deploy y prueba real
- [ ] Deploy en Vercel.
- [ ] Compra de prueba completa con Mercado Pago.
- [ ] Pedido en efectivo y marcarlo pagado desde `/admin/pedidos`.

## 6. SEO y analítica
- [ ] Verificar el sitio en Google Search Console y enviar `/sitemap.xml`.
- [ ] Confirmar en GA4 que entran visitas en tiempo real.
- [ ] Opcional: pedirle a Claude que corra el skill `checklist-seo` sobre la URL publicada.

## 7. Sentry (recomendable)
- [ ] Crear el proyecto y cargar sus variables en Vercel.
- [ ] Correr `pnpm check:sentry` para confirmar que un error real llega a Sentry.

## 8. Dominio propio
- [ ] Vercel → Settings → Domains.
- [ ] Actualizar las URLs públicas en las variables de entorno si hace falta.

## Después del lanzamiento
- Los crons corren solos en Vercel: liberar reservas cada 5 minutos y conciliar pagos cada noche (7:00 UTC).
- Si la conciliación reporta diferencias, aparecen en los logs de Vercel (evento `cron.reconcile_payments`).
- Tareas del día a día del operador: ver la sección "Tareas comunes" de `CLAUDE.md`.
