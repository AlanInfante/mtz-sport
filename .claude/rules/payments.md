---
description: Mercado Pago checkout and webhook conventions for MTZ Sport
paths:
  - "src/server/checkout/**"
  - "app/api/webhooks/**"
  - "app/api/cron/**"
---

- Verify the `x-signature` HMAC header against the **raw** request body BEFORE parsing it as trusted.
  A framework body parser that rewrites bytes silently breaks verification — read the raw body first.
- Never trust the webhook payload's `status` field. Always fetch the real payment by id from the
  Mercado Pago API and write that as truth (refetch-on-webhook).
- `payment_event` has a `unique (provider, provider_event_id)` constraint — insert there first; a
  duplicate insert failing is the expected, correct idempotency behavior, not an error to fix.
- Reservation TTL is 15 minutes. Commit it on confirmed `approved` payment OR immediately at order
  creation for the cash path — never leave a cash order's reservation pending.
- Never compute or apply an automatic discount for `payment_method = 'cash'`. That is a manual
  WhatsApp conversation between the operator and the customer, by explicit product decision.
- Both cron routes (`/api/cron/release-reservations`, `/api/cron/reconcile-payments`) require
  `Authorization: Bearer $CRON_SECRET` and must respond 401 without it — check this before doing any
  work, not after.
- Mercado Pago Checkout Pro keeps card data out of this system entirely — never add a field or a log
  line that could capture raw card data.
