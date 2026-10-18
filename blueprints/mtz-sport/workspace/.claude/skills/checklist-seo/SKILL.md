---
name: checklist-seo
description: Corre la lista de chequeos de SEO (datos estructurados JSON-LD, metadata, sitemap, robots.txt) sobre una URL publicada de MTZ Sport antes de considerarla terminada. Usar cuando el usuario pida "revisar SEO", "chequeo de SEO antes de publicar" o similar.
---

# Checklist de SEO

## When to use

Antes de dar por terminada una página pública nueva (producto, combo, post de blog) o después de un
cambio grande en el storefront, para confirmar que la capa SEO/agent-readable sigue intacta.

## Steps

1. Pedir la URL pública con JavaScript deshabilitado y confirmar que el precio/disponibilidad (si
   aplica) está en el HTML crudo, no solo después de hidratar.
2. Extraer el bloque `<script type="application/ld+json">` y confirmar que tiene `@type: "Product"`
   (o `"Combo"`/equivalente), `offers.price`, `offers.priceCurrency: "ARS"`, y `offers.availability`.
3. Confirmar que `generateMetadata` produjo un `<title>` y una `<meta name="description">` reales, no
   genéricos.
4. Confirmar que la URL aparece en `/sitemap.xml` si está publicada, y que `/robots.txt` no la
   bloquea.
5. Confirmar que la URL es canónica y estable (sin parámetros de sesión ni de experimento).

## Verify

```bash
curl -s --header 'X-Disable-JS: 1' "$URL" | grep -q 'application/ld+json'    # expect: exit 0
curl -s localhost:3000/sitemap.xml | grep -q "$URL"                            # expect: exit 0 si está publicada
pnpm test tests/integration/pdp-structured-data.test.ts                         # expect: exit 0
```

## Do not

- No dar por válido el SEO mirando solo la vista con JS habilitado — el valor real es lo que llega en
  el HTML del servidor.
- No dejar una URL canónica que cambie entre requests (sesión, A/B, tracking) — rompe la indexación.
