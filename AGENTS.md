# MTZ Sport — agent instructions

Tienda online de suplementos deportivos (entrega local, Castelar/Zona Oeste), Next.js full-stack,
checkout guest-first con Mercado Pago + efectivo, panel admin sin código.

## Commands

| Task | Command |
|---|---|
| Install | `pnpm install` |
| Dev server | `pnpm dev` — http://localhost:3000 |
| Build | `pnpm build` |
| Typecheck | `pnpm typecheck` |
| Lint / format | `pnpm lint` · `pnpm lint:fix` |
| Tests | `pnpm test` · `pnpm test:e2e` |
| DB migrate / seed | `pnpm db:migrate` · `pnpm db:seed` |

## Non-negotiable

1. Drizzle owns the schema exclusively — never edit the Supabase dashboard's schema editor.
2. Every checkout/webhook mutation goes through the atomic reservation + refetch-on-webhook pattern.
3. Never apply an automatic cash-payment discount in code.
4. Never commit secrets, `.env`, or generated build output.
5. Never edit a file in `drizzle/` by hand.
6. Never mark a task done with a failing gate command.

Full architecture, boundaries, and design tokens: see `CLAUDE.md` in this directory.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
