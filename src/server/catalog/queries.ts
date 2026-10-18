import { and, asc, desc, eq, isNull, min, sql } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { getDb } from "@/db/client";
import { category, combo, comboItem, product, variant } from "@/db/schema";

// Public, read-only catalog queries. Every function is cached under the "catalog" tag and
// revalidates every 300s; admin mutations call invalidateCatalog() to refresh immediately.
// Soft-deleted rows (deleted_at) and unpublished rows are never returned.

export type CategorySummary = {
  id: string;
  name: string;
  slug: string;
  isComboCategory: boolean;
};

export type ProductSummary = {
  id: string;
  slug: string;
  name: string;
  brand: string | null;
  primaryImageUrl: string | null;
  isNew: boolean;
  categoryName: string;
  categorySlug: string;
  minPriceCents: number;
  currency: string;
  inStock: boolean;
};

export type ComboSummary = {
  id: string;
  slug: string;
  name: string;
  priceCents: number;
  savingsCents: number;
  currency: string;
  primaryImageUrl: string | null;
  inStock: boolean;
};

export type VariantDetail = {
  id: string;
  sku: string;
  optionLabel: string;
  priceCents: number;
  currency: string;
  available: number;
};

export type ProductDetail = {
  id: string;
  slug: string;
  name: string;
  brand: string | null;
  description: string | null;
  primaryImageUrl: string | null;
  galleryUrls: string[];
  isNew: boolean;
  seoTitle: string | null;
  seoDescription: string | null;
  categoryName: string;
  categorySlug: string;
  variants: VariantDetail[];
};

export type ComboDetail = ComboSummary & {
  description: string | null;
  seoTitle: string | null;
  seoDescription: string | null;
  available: number;
  items: { id: string; quantityLabel: string }[];
};

export async function getCategories(): Promise<CategorySummary[]> {
  "use cache";
  cacheTag("catalog");
  cacheLife({ stale: 60, revalidate: 300, expire: 86400 });

  return getDb()
    .select({
      id: category.id,
      name: category.name,
      slug: category.slug,
      isComboCategory: category.isComboCategory,
    })
    .from(category)
    .orderBy(asc(category.sortOrder), asc(category.name));
}

export async function getCategoryBySlug(slug: string): Promise<CategorySummary | null> {
  "use cache";
  cacheTag("catalog");
  cacheLife({ stale: 60, revalidate: 300, expire: 86400 });

  const [row] = await getDb()
    .select({
      id: category.id,
      name: category.name,
      slug: category.slug,
      isComboCategory: category.isComboCategory,
    })
    .from(category)
    .where(eq(category.slug, slug))
    .limit(1);
  return row ?? null;
}

const available = sql<number>`(${variant.stockQuantity} - ${variant.stockReserved})`;

async function selectProductSummaries(filter: ReturnType<typeof and>, limit?: number) {
  const query = getDb()
    .select({
      id: product.id,
      slug: product.slug,
      name: product.name,
      brand: product.brand,
      primaryImageUrl: product.primaryImageUrl,
      isNew: product.isNew,
      createdAt: product.createdAt,
      categoryName: category.name,
      categorySlug: category.slug,
      minPriceCents: min(variant.priceCents),
      currency: sql<string>`min(${variant.currency})`,
      inStock: sql<boolean>`coalesce(bool_or(${available} > 0), false)`,
    })
    .from(product)
    .innerJoin(category, eq(category.id, product.categoryId))
    .innerJoin(variant, and(eq(variant.productId, product.id), eq(variant.isActive, true)))
    .where(filter)
    .groupBy(product.id, category.id)
    .orderBy(desc(product.isNew), desc(product.createdAt), asc(product.name));
  const rows = await (limit ? query.limit(limit) : query);

  return rows.map(
    (row): ProductSummary => ({
      id: row.id,
      slug: row.slug,
      name: row.name,
      brand: row.brand,
      primaryImageUrl: row.primaryImageUrl,
      isNew: row.isNew,
      categoryName: row.categoryName,
      categorySlug: row.categorySlug,
      minPriceCents: row.minPriceCents ?? 0,
      currency: row.currency,
      inStock: row.inStock,
    }),
  );
}

const published = and(eq(product.isPublished, true), isNull(product.deletedAt));

export async function getPublishedProducts(categorySlug?: string): Promise<ProductSummary[]> {
  "use cache";
  cacheTag("catalog");
  cacheLife({ stale: 60, revalidate: 300, expire: 86400 });

  return selectProductSummaries(
    categorySlug ? and(published, eq(category.slug, categorySlug)) : published,
  );
}

export async function getNewProducts(limit = 8): Promise<ProductSummary[]> {
  "use cache";
  cacheTag("catalog");
  cacheLife({ stale: 60, revalidate: 300, expire: 86400 });

  return selectProductSummaries(and(published, eq(product.isNew, true)), limit);
}

export async function getProductBySlug(slug: string): Promise<ProductDetail | null> {
  "use cache";
  cacheTag("catalog");
  cacheLife({ stale: 60, revalidate: 300, expire: 86400 });

  const db = getDb();
  const [row] = await db
    .select({
      id: product.id,
      slug: product.slug,
      name: product.name,
      brand: product.brand,
      description: product.description,
      primaryImageUrl: product.primaryImageUrl,
      galleryUrls: product.galleryUrls,
      isNew: product.isNew,
      seoTitle: product.seoTitle,
      seoDescription: product.seoDescription,
      categoryName: category.name,
      categorySlug: category.slug,
    })
    .from(product)
    .innerJoin(category, eq(category.id, product.categoryId))
    .where(and(eq(product.slug, slug), published))
    .limit(1);
  if (!row) return null;

  const variants = await db
    .select({
      id: variant.id,
      sku: variant.sku,
      optionLabel: variant.optionLabel,
      priceCents: variant.priceCents,
      currency: variant.currency,
      available: available,
    })
    .from(variant)
    .where(and(eq(variant.productId, row.id), eq(variant.isActive, true)))
    .orderBy(asc(variant.priceCents), asc(variant.optionLabel));
  if (variants.length === 0) return null;

  return { ...row, variants };
}

export async function getPublishedProductSlugs(): Promise<string[]> {
  "use cache";
  cacheTag("catalog");
  cacheLife({ stale: 60, revalidate: 300, expire: 86400 });

  const rows = await getDb().select({ slug: product.slug }).from(product).where(published);
  return rows.map((row) => row.slug);
}

// ---------------------------------------------------------------------------------------------
// Combos
// ---------------------------------------------------------------------------------------------

const comboAvailable = sql<number>`(${combo.stockQuantity} - ${combo.stockReserved})`;
const comboPublished = and(eq(combo.isPublished, true), isNull(combo.deletedAt));

function toComboSummary(row: {
  id: string;
  slug: string;
  name: string;
  priceCents: number;
  savingsCents: number;
  currency: string;
  primaryImageUrl: string | null;
  available: number;
}): ComboSummary {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    priceCents: row.priceCents,
    savingsCents: row.savingsCents,
    currency: row.currency,
    primaryImageUrl: row.primaryImageUrl,
    inStock: row.available > 0,
  };
}

export async function getPublishedCombos(featuredOnly = false): Promise<ComboSummary[]> {
  "use cache";
  cacheTag("catalog");
  cacheLife({ stale: 60, revalidate: 300, expire: 86400 });

  const rows = await getDb()
    .select({
      id: combo.id,
      slug: combo.slug,
      name: combo.name,
      priceCents: combo.priceCents,
      savingsCents: combo.savingsCents,
      currency: combo.currency,
      primaryImageUrl: combo.primaryImageUrl,
      available: comboAvailable,
    })
    .from(combo)
    .where(featuredOnly ? and(comboPublished, eq(combo.isFeatured, true)) : comboPublished)
    .orderBy(desc(combo.isFeatured), desc(combo.createdAt), asc(combo.name));
  return rows.map(toComboSummary);
}

export async function getComboBySlug(slug: string): Promise<ComboDetail | null> {
  "use cache";
  cacheTag("catalog");
  cacheLife({ stale: 60, revalidate: 300, expire: 86400 });

  const db = getDb();
  const [row] = await db
    .select({
      id: combo.id,
      slug: combo.slug,
      name: combo.name,
      priceCents: combo.priceCents,
      savingsCents: combo.savingsCents,
      currency: combo.currency,
      primaryImageUrl: combo.primaryImageUrl,
      seoTitle: combo.seoTitle,
      seoDescription: combo.seoDescription,
      available: comboAvailable,
    })
    .from(combo)
    .where(and(eq(combo.slug, slug), comboPublished))
    .limit(1);
  if (!row) return null;

  const items = await db
    .select({ id: comboItem.id, quantityLabel: comboItem.quantityLabel })
    .from(comboItem)
    .where(eq(comboItem.comboId, row.id))
    .orderBy(asc(comboItem.sortOrder));

  return {
    ...toComboSummary(row),
    description: null,
    seoTitle: row.seoTitle,
    seoDescription: row.seoDescription,
    available: row.available,
    items,
  };
}

export async function getPublishedComboSlugs(): Promise<string[]> {
  "use cache";
  cacheTag("catalog");
  cacheLife({ stale: 60, revalidate: 300, expire: 86400 });

  const rows = await getDb().select({ slug: combo.slug }).from(combo).where(comboPublished);
  return rows.map((row) => row.slug);
}
