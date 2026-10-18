import { asc, count, desc, eq, isNull } from "drizzle-orm";
import { getDb } from "@/db/client";
import { combo, comboItem, product, variant } from "@/db/schema";
import { requireAdmin } from "@/server/auth/guard";

export async function listCombosForAdmin() {
  await requireAdmin();
  return getDb()
    .select({
      id: combo.id,
      name: combo.name,
      slug: combo.slug,
      priceCents: combo.priceCents,
      currency: combo.currency,
      stockQuantity: combo.stockQuantity,
      stockReserved: combo.stockReserved,
      isPublished: combo.isPublished,
      isFeatured: combo.isFeatured,
      itemCount: count(comboItem.id),
    })
    .from(combo)
    .leftJoin(comboItem, eq(comboItem.comboId, combo.id))
    .where(isNull(combo.deletedAt))
    .groupBy(combo.id)
    .orderBy(desc(combo.createdAt));
}

export async function getComboForAdmin(id: string) {
  await requireAdmin();
  const db = getDb();
  const [found] = await db.select().from(combo).where(eq(combo.id, id)).limit(1);
  if (!found || found.deletedAt) return null;
  const items = await db
    .select({
      id: comboItem.id,
      variantId: comboItem.variantId,
      quantityLabel: comboItem.quantityLabel,
      sortOrder: comboItem.sortOrder,
    })
    .from(comboItem)
    .where(eq(comboItem.comboId, id))
    .orderBy(asc(comboItem.sortOrder));
  return { combo: found, items };
}

/** Every variant, labelled "Producto — presentación", for the combo item pickers. */
export async function listVariantOptions() {
  await requireAdmin();
  const rows = await getDb()
    .select({
      id: variant.id,
      productName: product.name,
      optionLabel: variant.optionLabel,
      priceCents: variant.priceCents,
    })
    .from(variant)
    .innerJoin(product, eq(product.id, variant.productId))
    .where(isNull(product.deletedAt))
    .orderBy(asc(product.name), asc(variant.optionLabel));
  return rows.map((row) => ({
    id: row.id,
    label: `${row.productName} — ${row.optionLabel}`,
    suggestedItemLabel: `1x ${row.productName} ${row.optionLabel}`,
    priceCents: row.priceCents,
  }));
}

export type VariantOption = Awaited<ReturnType<typeof listVariantOptions>>[number];
export type AdminComboDetail = NonNullable<Awaited<ReturnType<typeof getComboForAdmin>>>;
