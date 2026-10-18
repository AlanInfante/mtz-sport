import { and, eq, isNotNull, isNull, lte, sql } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { getDb } from "@/db/client";
import { blogPost, category, combo, product } from "@/db/schema";

export type SitemapEntry = { path: string; lastModified: Date };

/**
 * Every public, indexable page: published products and combos, categories and published blog
 * posts — never drafts, scheduled posts or soft-deleted items. Cached under both content tags so an
 * admin edit refreshes the sitemap along with the pages themselves.
 */
export async function getSitemapEntries(): Promise<SitemapEntry[]> {
  "use cache";
  cacheTag("catalog", "blog");
  cacheLife({ stale: 300, revalidate: 900, expire: 86400 });

  const db = getDb();
  const [categories, products, combos, posts] = await Promise.all([
    db
      .select({ slug: category.slug, updatedAt: category.updatedAt })
      .from(category)
      .where(eq(category.isComboCategory, false)),
    db
      .select({ slug: product.slug, updatedAt: product.updatedAt })
      .from(product)
      .where(and(eq(product.isPublished, true), isNull(product.deletedAt))),
    db
      .select({ slug: combo.slug, updatedAt: combo.updatedAt })
      .from(combo)
      .where(and(eq(combo.isPublished, true), isNull(combo.deletedAt))),
    db
      .select({ slug: blogPost.slug, updatedAt: blogPost.updatedAt })
      .from(blogPost)
      .where(and(isNotNull(blogPost.publishedAt), lte(blogPost.publishedAt, sql`now()`))),
  ]);

  return [
    ...categories.map((row) => ({ path: `/productos/${row.slug}`, lastModified: row.updatedAt })),
    ...products.map((row) => ({ path: `/producto/${row.slug}`, lastModified: row.updatedAt })),
    ...combos.map((row) => ({ path: `/combo/${row.slug}`, lastModified: row.updatedAt })),
    ...posts.map((row) => ({ path: `/blog/${row.slug}`, lastModified: row.updatedAt })),
  ];
}
