"use server";

import { and, count, eq, inArray, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getDb } from "@/db/client";
import { combo, comboItem, variant } from "@/db/schema";
import { fail, ok } from "@/lib/result";
import { comboInputSchema, comboItemsSchema, unitsFromLabel } from "@/lib/schemas/combo";
import { writeAuditLog } from "@/server/audit/log";
import { withAdmin } from "@/server/auth/guard";
import { invalidateCatalog } from "@/server/catalog/cache";
import { isUniqueViolation } from "@/server/db-errors";

// Combos are sellable on their own: price and stock live on the combo row, and the stock is NEVER
// derived from (or deducted from) the component variants. combo_item rows are display-only.

const idSchema = z.uuid();

function validationError(error: z.ZodError) {
  return fail("validation", error.issues[0]?.message ?? "Datos inválidos");
}

type Tx = Parameters<Parameters<ReturnType<typeof getDb>["transaction"]>[0]>[0];

/** "Ahorrás $X": what the components cost separately minus the combo price (never negative). */
async function recomputeSavings(tx: Tx, comboId: string) {
  const [row] = await tx
    .select({ priceCents: combo.priceCents })
    .from(combo)
    .where(eq(combo.id, comboId));
  if (!row) return;
  const items = await tx
    .select({ variantId: comboItem.variantId, quantityLabel: comboItem.quantityLabel })
    .from(comboItem)
    .where(eq(comboItem.comboId, comboId));
  const prices = items.length
    ? await tx
        .select({ id: variant.id, priceCents: variant.priceCents })
        .from(variant)
        .where(
          inArray(
            variant.id,
            items.map((item) => item.variantId),
          ),
        )
    : [];
  const priceById = new Map(prices.map((p) => [p.id, p.priceCents]));
  const separately = items.reduce(
    (sum, item) => sum + (priceById.get(item.variantId) ?? 0) * unitsFromLabel(item.quantityLabel),
    0,
  );
  await tx
    .update(combo)
    .set({ savingsCents: Math.max(0, separately - row.priceCents), updatedAt: new Date() })
    .where(eq(combo.id, comboId));
}

export async function createCombo(input: unknown) {
  return withAdmin("combos.createCombo", async () => {
    const parsed = comboInputSchema.safeParse(input);
    if (!parsed.success) return validationError(parsed.error);
    try {
      const [created] = await getDb().insert(combo).values(parsed.data).returning();
      if (!created) return fail("unknown", "No se pudo crear el combo");
      revalidatePath("/admin/combos");
      return ok(created);
    } catch (error) {
      if (isUniqueViolation(error)) return fail("conflict", "Ya existe un combo con ese slug.");
      throw error;
    }
  });
}

export async function updateCombo(id: string, input: unknown) {
  return withAdmin("combos.updateCombo", async () => {
    const parsedId = idSchema.safeParse(id);
    if (!parsedId.success) return fail("validation", "Combo inválido");
    const parsed = comboInputSchema.safeParse(input);
    if (!parsed.success) return validationError(parsed.error);
    try {
      const updated = await getDb().transaction(async (tx) => {
        const [row] = await tx
          .update(combo)
          .set({ ...parsed.data, updatedAt: new Date() })
          .where(and(eq(combo.id, parsedId.data), isNull(combo.deletedAt)))
          .returning();
        if (row) await recomputeSavings(tx, row.id);
        return row;
      });
      if (!updated) return fail("not_found", "El combo no existe.");
      invalidateCatalog();
      revalidatePath("/admin/combos");
      revalidatePath(`/admin/combos/${updated.id}`);
      return ok(updated);
    } catch (error) {
      if (isUniqueViolation(error)) return fail("conflict", "Ya existe un combo con ese slug.");
      throw error;
    }
  });
}

/** Replaces the combo's display items and recomputes the saved "ahorrás" amount. */
export async function setComboItems(comboId: string, items: unknown) {
  return withAdmin("combos.setComboItems", async () => {
    const parsedId = idSchema.safeParse(comboId);
    if (!parsedId.success) return fail("validation", "Combo inválido");
    const parsed = comboItemsSchema.safeParse(items);
    if (!parsed.success) return validationError(parsed.error);

    const outcome = await getDb().transaction(async (tx) => {
      const [existing] = await tx
        .select({ id: combo.id })
        .from(combo)
        .where(and(eq(combo.id, parsedId.data), isNull(combo.deletedAt)))
        .for("update");
      if (!existing) return "not_found" as const;

      const ids = [...new Set(parsed.data.map((item) => item.variantId))];
      if (ids.length) {
        const found = await tx
          .select({ id: variant.id })
          .from(variant)
          .where(inArray(variant.id, ids));
        if (found.length !== ids.length) return "bad_variant" as const;
      }

      await tx.delete(comboItem).where(eq(comboItem.comboId, parsedId.data));
      if (parsed.data.length) {
        await tx.insert(comboItem).values(
          parsed.data.map((item, index) => ({
            comboId: parsedId.data,
            variantId: item.variantId,
            quantityLabel: item.quantityLabel,
            sortOrder: index,
          })),
        );
      }
      await recomputeSavings(tx, parsedId.data);
      return "ok" as const;
    });

    if (outcome === "not_found") return fail("not_found", "El combo no existe.");
    if (outcome === "bad_variant")
      return fail("validation", "Alguno de los productos elegidos ya no existe.");
    invalidateCatalog();
    revalidatePath(`/admin/combos/${parsedId.data}`);
    return ok(undefined);
  });
}

/** Publishing needs at least one included item: an empty combo is not something to sell. */
export async function publishCombo(id: string) {
  return withAdmin("combos.publishCombo", async () => {
    const parsedId = idSchema.safeParse(id);
    if (!parsedId.success) return fail("validation", "Combo inválido");

    const db = getDb();
    const [existing] = await db
      .select({ id: combo.id })
      .from(combo)
      .where(and(eq(combo.id, parsedId.data), isNull(combo.deletedAt)));
    if (!existing) return fail("not_found", "El combo no existe.");

    const [itemsRow] = await db
      .select({ items: count() })
      .from(comboItem)
      .where(eq(comboItem.comboId, parsedId.data));
    if (!itemsRow || itemsRow.items === 0) {
      return fail("no_items", "Agregá al menos un producto al combo antes de publicarlo.");
    }

    const [updated] = await db
      .update(combo)
      .set({ isPublished: true, updatedAt: new Date() })
      .where(eq(combo.id, parsedId.data))
      .returning();
    invalidateCatalog();
    revalidatePath("/admin/combos");
    return ok(updated);
  });
}

export async function unpublishCombo(id: string) {
  return withAdmin("combos.unpublishCombo", async () => {
    const parsedId = idSchema.safeParse(id);
    if (!parsedId.success) return fail("validation", "Combo inválido");
    const [updated] = await getDb()
      .update(combo)
      .set({ isPublished: false, updatedAt: new Date() })
      .where(and(eq(combo.id, parsedId.data), isNull(combo.deletedAt)))
      .returning();
    if (!updated) return fail("not_found", "El combo no existe.");
    invalidateCatalog();
    revalidatePath("/admin/combos");
    return ok(updated);
  });
}

export async function deleteCombo(id: string) {
  return withAdmin("combos.deleteCombo", async () => {
    const parsedId = idSchema.safeParse(id);
    if (!parsedId.success) return fail("validation", "Combo inválido");
    const [updated] = await getDb()
      .update(combo)
      .set({ deletedAt: new Date(), isPublished: false, isFeatured: false, updatedAt: new Date() })
      .where(and(eq(combo.id, parsedId.data), isNull(combo.deletedAt)))
      .returning({ id: combo.id });
    if (!updated) return fail("not_found", "El combo no existe.");
    invalidateCatalog();
    revalidatePath("/admin/combos");
    return ok(undefined);
  });
}

/**
 * Sets the combo's OWN stock (manual, independent of its components). Audited, and never below
 * the units already reserved by checkouts in progress.
 */
export async function adjustComboStock(comboId: string, newQuantity: number, reason?: string) {
  return withAdmin("combos.adjustComboStock", async (admin) => {
    const parsedId = idSchema.safeParse(comboId);
    if (!parsedId.success) return fail("validation", "Combo inválido");
    const quantity = z.number().int().min(0).safeParse(newQuantity);
    if (!quantity.success)
      return fail("validation", "El stock debe ser un número entero, 0 o mayor.");
    const note = reason?.trim() || null;

    const outcome = await getDb().transaction(async (tx) => {
      const [current] = await tx
        .select({
          id: combo.id,
          stockQuantity: combo.stockQuantity,
          stockReserved: combo.stockReserved,
        })
        .from(combo)
        .where(and(eq(combo.id, parsedId.data), isNull(combo.deletedAt)))
        .for("update");
      if (!current) return { kind: "not_found" as const };
      if (quantity.data < current.stockReserved) {
        return { kind: "conflict" as const, reserved: current.stockReserved };
      }
      await tx
        .update(combo)
        .set({ stockQuantity: quantity.data, updatedAt: new Date() })
        .where(eq(combo.id, current.id));
      await writeAuditLog(
        {
          actorId: admin.id,
          action: "combo.stock_adjusted",
          targetType: "combo",
          targetId: current.id,
          metadata: { previous: current.stockQuantity, next: quantity.data, reason: note },
        },
        tx,
      );
      return { kind: "ok" as const, previous: current.stockQuantity };
    });

    if (outcome.kind === "not_found") return fail("not_found", "El combo no existe.");
    if (outcome.kind === "conflict") {
      return fail(
        "stock_conflict",
        `No se puede dejar el stock en ${quantity.data}: hay ${outcome.reserved} unidades reservadas por pedidos en curso. El stock mínimo es ${outcome.reserved}.`,
      );
    }
    invalidateCatalog();
    revalidatePath(`/admin/combos/${parsedId.data}`);
    return ok({ previous: outcome.previous, next: quantity.data });
  });
}
