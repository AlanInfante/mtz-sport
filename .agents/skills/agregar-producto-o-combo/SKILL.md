---
name: agregar-producto-o-combo
description: Carga un producto nuevo (con al menos una variante) o un combo nuevo (con sus combo_item de display) en el panel admin de MTZ Sport, y verifica que haya quedado publicado y visible en el storefront. Usar cuando el usuario pida "agregar un producto", "cargar un combo", "publicar stock nuevo" o equivalente.
---

# Agregar un producto o combo

## When to use

El operador (o alguien ayudándolo) quiere cargar un producto nuevo con sus variantes, o un combo
nuevo con sus items de display, y quiere confirmar que quedó bien publicado.

## Steps

1. Confirmar que existe la categoría correspondiente en `/admin/categorias`; si no existe, crearla
   primero (nombre + slug).
2. Para un **producto**: ir a `/admin/productos` → "Nuevo producto" → completar nombre, slug,
   categoría, descripción, imagen principal. Agregar **al menos una variante** (SKU, etiqueta de
   opción, precio en pesos, stock inicial) antes de intentar publicar — el sistema rechaza publicar
   sin ninguna variante.
3. Para un **combo**: ir a `/admin/combos` → "Nuevo combo" → completar nombre, slug, precio, stock
   propio (nunca derivado de las variantes), imagen. Agregar cada `combo_item` apuntando a una
   variante existente con su `quantity_label` de display (ej. "1x Creatina 300g").
4. Marcar "Publicar" / `is_published = true`.
5. Verificar que aparece en el storefront público (paso de Verify abajo).

## Verify

```bash
pnpm test tests/integration/admin-products-variants.test.ts   # expect: exit 0 (si se tocó un producto)
pnpm test tests/integration/admin-combos.test.ts                # expect: exit 0 (si se tocó un combo)
curl -s localhost:3000/producto/<slug-del-producto> | grep -q 'application/ld+json'
                                                                   # expect: exit 0 — el producto nuevo es visible y tiene JSON-LD
```

## Do not

- No publicar un producto sin al menos una variante — el sistema lo rechaza, y si se intenta evadir
  esa regla, el precio/disponibilidad en la PDP y en el JSON-LD queda roto.
- No calcular el stock de un combo a partir del stock de sus variantes componentes — es un contador
  propio y manual, por decisión explícita del blueprint.
