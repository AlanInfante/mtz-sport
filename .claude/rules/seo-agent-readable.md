---
description: SEO and agent-readable commerce conventions for MTZ Sport's public storefront
paths:
  - "src/app/(storefront)/**"
---

- Every PDP (product and combo) emits JSON-LD `Product`/`Offer` with `price`, `priceCurrency: "ARS"`,
  and `availability` consistent with real stock — built in the same step that builds the page, never
  deferred.
- Price and availability must render in the server HTML with JavaScript disabled. If a change makes
  either depend on a client-side fetch, that change is wrong — revert it.
- Canonical URLs are stable: no session id, no experiment variant, no tracking parameter. Built from
  `NEXT_PUBLIC_SITE_URL` + the route path only.
- `generateMetadata` is required on every public route; never ship a page with the framework's
  default title.
- A draft entity (`is_published = false`, or `published_at` null for blog) must never appear in
  `/sitemap.xml` or in any public listing query.
- Keyword/content strategy for blog posts prioritizes long-tail and local-intent queries ("creatina
  Zona Oeste", "suplementos en Castelar") over head-to-head competition on generic national terms —
  see the blueprint's Risk Register, item 2.
