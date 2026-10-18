import { asc, count, desc, eq, isNull, min } from "drizzle-orm";
import { getDb } from "@/db/client";
import { category, product, variant } from "@/db/schema";
import { requireAdmin } from "@/server/auth/guard";

/** Admin-only reads (they require a session); the public catalog reads live in queries.ts. */
export async function listCategoriesForAdmin() {
  await requireAdmin();
  return getDb()
    .select({
      id: category.id,
      name: category.name,
      slug: category.slug,
      sortOrder: category.sortOrder,
      isComboCategory: category.isComboCategory,
      productCount: count(product.id),
    })
    .from(category)
    .leftJoin(product, eq(product.categoryId, category.id))
    .groupBy(category.id)
    .orderBy(asc(category.sortOrder), asc(category.name));
}

export type AdminCategory = Awaited<ReturnType<typeof listCategoriesForAdmin>>[number];

export async function listProductsForAdmin() {
  await requireAdmin();
  return getDb()
    .select({
      id: product.id,
      name: product.name,
      slug: product.slug,
      isPublished: product.isPublished,
      isNew: product.isNew,
      categoryName: category.name,
      variantCount: count(variant.id),
      minPriceCents: min(variant.priceCents),
    })
    .from(product)
    .innerJoin(category, eq(category.id, product.categoryId))
    .leftJoin(variant, eq(variant.productId, product.id))
    .where(isNull(product.deletedAt))
    .groupBy(product.id, category.name)
    .orderBy(desc(product.createdAt));
}

export type AdminProductRow = Awaited<ReturnType<typeof listProductsForAdmin>>[number];

export async function getProductForAdmin(id: string) {
  await requireAdmin();
  const db = getDb();
  const [found] = await db.select().from(product).where(eq(product.id, id)).limit(1);
  if (!found || found.deletedAt) return null;
  const variants = await db
    .select()
    .from(variant)
    .where(eq(variant.productId, id))
    .orderBy(asc(variant.createdAt));
  return { product: found, variants };
}

export type AdminProductDetail = NonNullable<Awaited<ReturnType<typeof getProductForAdmin>>>;
