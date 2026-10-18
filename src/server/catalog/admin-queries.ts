import { asc, count, eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import { category, product } from "@/db/schema";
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
