---
description: Database schema and migration conventions for MTZ Sport
paths:
  - "src/db/**"
  - "drizzle/**"
---

- Drizzle (`src/db/schema.ts`) is the ONLY schema authority. The Supabase dashboard's schema editor is
  read-only from day one — never use it to add or change a column.
- Every table has `id uuid default gen_random_uuid()`, `created_at`/`updated_at timestamptz`.
- Money is always `integer` minor units (`_cents`) plus a `currency` column. Never a float.
- Never edit a file in `drizzle/` by hand, and never invent its filename — it is named by
  `drizzle-kit generate`. Correct a mistake with a new migration, never by editing an applied one.
- `variant.stock_reserved` and `combo.stock_reserved` are only ever changed via the atomic reservation
  update in `src/server/checkout/reservation.ts` — never a plain `UPDATE` elsewhere.
- `combo.stock_quantity` is independent of `variant.stock_quantity` — never write code that derives
  one from the other.
- Soft-delete (`deleted_at`) is used on `product` and `combo` only; every read path filters
  `deleted_at is null` by default.
