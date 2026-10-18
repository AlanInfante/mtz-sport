import { and, eq, isNull, lte, sql } from "drizzle-orm";
import { getDb } from "@/db/client";
import { blogPost, category, combo, product } from "@/db/schema";

// Cache Components streams a prerendered shell with HTTP 200 before a page can call notFound(), so
// an unknown slug would be a "soft 404" (200 + noindex). The proxy uses this cheap existence check
// to answer a real 404 *before* rendering. Positive answers are cached briefly; unknown slugs are
// cached even more briefly so a freshly published item shows up almost immediately.

export type SluggedKind = "product" | "combo" | "category" | "blog";

const POSITIVE_TTL_MS = 60_000;
const NEGATIVE_TTL_MS = 10_000;
const MAX_ENTRIES = 1000;

const cache = new Map<string, { exists: boolean; expiresAt: number }>();

async function lookup(kind: SluggedKind, slug: string): Promise<boolean> {
  const db = getDb();
  switch (kind) {
    case "product": {
      const rows = await db
        .select({ id: product.id })
        .from(product)
        .where(
          and(eq(product.slug, slug), eq(product.isPublished, true), isNull(product.deletedAt)),
        )
        .limit(1);
      return rows.length > 0;
    }
    case "combo": {
      const rows = await db
        .select({ id: combo.id })
        .from(combo)
        .where(and(eq(combo.slug, slug), eq(combo.isPublished, true), isNull(combo.deletedAt)))
        .limit(1);
      return rows.length > 0;
    }
    case "category": {
      const rows = await db
        .select({ id: category.id })
        .from(category)
        .where(eq(category.slug, slug))
        .limit(1);
      return rows.length > 0;
    }
    case "blog": {
      const rows = await db
        .select({ id: blogPost.id })
        .from(blogPost)
        .where(and(eq(blogPost.slug, slug), lte(blogPost.publishedAt, sql`now()`)))
        .limit(1);
      return rows.length > 0;
    }
  }
}

/** True when a public page exists for this slug. Fails open (true) if the database is unreachable. */
export async function publicSlugExists(kind: SluggedKind, slug: string): Promise<boolean> {
  const key = `${kind}:${slug}`;
  const now = Date.now();
  const hit = cache.get(key);
  if (hit && hit.expiresAt > now) return hit.exists;

  try {
    const exists = await lookup(kind, slug);
    if (cache.size >= MAX_ENTRIES) cache.clear();
    cache.set(key, { exists, expiresAt: now + (exists ? POSITIVE_TTL_MS : NEGATIVE_TTL_MS) });
    return exists;
  } catch {
    return true;
  }
}

/** Test hook: drop memoised answers. */
export function clearSlugExistsCache() {
  cache.clear();
}
