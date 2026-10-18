"use server";

import { and, count, eq, isNull, ne } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getDb } from "@/db/client";
import { category, product, variant } from "@/db/schema";
import { fail, ok } from "@/lib/result";
import {
  categoryInputSchema,
  productInputSchema,
  variantInputSchema,
  variantUpdateSchema,
} from "@/lib/schemas/catalog";
import { writeAuditLog } from "@/server/audit/log";
import { withAdmin } from "@/server/auth/guard";
import { isForeignKeyViolation, isUniqueViolation } from "@/server/db-errors";
import { invalidateCatalog } from "./cache.ts";

function validationError(error: z.ZodError) {
  return fail("validation", error.issues[0]?.message ?? "Datos inválidos");
}

// ---------------------------------------------------------------------------------------------
// Categories
// ---------------------------------------------------------------------------------------------

export async function createCategory(input: unknown) {
  return withAdmin("catalog.createCategory", async () => {
    const parsed = categoryInputSchema.safeParse(input);
    if (!parsed.success) return validationError(parsed.error);

    try {
      const [created] = await getDb().insert(category).values(parsed.data).returning();
      if (!created) return fail("unknown", "No se pudo crear la categoría");
      invalidateCatalog();
      revalidatePath("/admin/categorias");
      return ok(created);
    } catch (error) {
      if (isUniqueViolation(error)) {
        return fail("conflict", "Ya existe una categoría con ese slug.");
      }
      throw error;
    }
  });
}

export async function updateCategory(id: string, input: unknown) {
  return withAdmin("catalog.updateCategory", async () => {
    const parsedId = z.uuid().safeParse(id);
    if (!parsedId.success) return fail("validation", "Categoría inválida");
    const parsed = categoryInputSchema.safeParse(input);
    if (!parsed.success) return validationError(parsed.error);

    try {
      const [updated] = await getDb()
        .update(category)
        .set({ ...parsed.data, updatedAt: new Date() })
        .where(eq(category.id, parsedId.data))
        .returning();
      if (!updated) return fail("not_found", "La categoría no existe.");
      invalidateCatalog();
      revalidatePath("/admin/categorias");
      return ok(updated);
    } catch (error) {
      if (isUniqueViolation(error)) {
        return fail("conflict", "Ya existe una categoría con ese slug.");
      }
      throw error;
    }
  });
}

export async function deleteCategory(id: string) {
  return withAdmin("catalog.deleteCategory", async () => {
    const parsedId = z.uuid().safeParse(id);
    if (!parsedId.success) return fail("validation", "Categoría inválida");

    try {
      const deleted = await getDb()
        .delete(category)
        .where(eq(category.id, parsedId.data))
        .returning({ id: category.id });
      if (deleted.length === 0) return fail("not_found", "La categoría no existe.");
      invalidateCatalog();
      revalidatePath("/admin/categorias");
      return ok(undefined);
    } catch (error) {
      if (isForeignKeyViolation(error)) {
        return fail(
          "in_use",
          "No se puede borrar: la categoría todavía tiene productos. Movelos o borralos primero.",
        );
      }
      throw error;
    }
  });
}

// ---------------------------------------------------------------------------------------------
// Products
// ---------------------------------------------------------------------------------------------

export async function createProduct(input: unknown) {
  return withAdmin("catalog.createProduct", async () => {
    const parsed = productInputSchema.safeParse(input);
    if (!parsed.success) return validationError(parsed.error);

    try {
      const [created] = await getDb().insert(product).values(parsed.data).returning();
      if (!created) return fail("unknown", "No se pudo crear el producto");
      revalidatePath("/admin/productos");
      return ok(created);
    } catch (error) {
      if (isUniqueViolation(error)) return fail("conflict", "Ya existe un producto con ese slug.");
      if (isForeignKeyViolation(error)) return fail("validation", "La categoría no existe.");
      throw error;
    }
  });
}

export async function updateProduct(id: string, input: unknown) {
  return withAdmin("catalog.updateProduct", async () => {
    const parsedId = z.uuid().safeParse(id);
    if (!parsedId.success) return fail("validation", "Producto inválido");
    const parsed = productInputSchema.safeParse(input);
    if (!parsed.success) return validationError(parsed.error);

    try {
      const [updated] = await getDb()
        .update(product)
        .set({ ...parsed.data, updatedAt: new Date() })
        .where(and(eq(product.id, parsedId.data), isNull(product.deletedAt)))
        .returning();
      if (!updated) return fail("not_found", "El producto no existe.");
      invalidateCatalog();
      revalidatePath("/admin/productos");
      return ok(updated);
    } catch (error) {
      if (isUniqueViolation(error)) return fail("conflict", "Ya existe un producto con ese slug.");
      if (isForeignKeyViolation(error)) return fail("validation", "La categoría no existe.");
      throw error;
    }
  });
}

/** Publishing requires at least one active variant: there must be something to sell. */
export async function publishProduct(id: string) {
  return withAdmin("catalog.publishProduct", async () => {
    const parsedId = z.uuid().safeParse(id);
    if (!parsedId.success) return fail("validation", "Producto inválido");

    const db = getDb();
    const [existing] = await db
      .select({ id: product.id })
      .from(product)
      .where(and(eq(product.id, parsedId.data), isNull(product.deletedAt)));
    if (!existing) return fail("not_found", "El producto no existe.");

    const [activeRow] = await db
      .select({ activeVariants: count() })
      .from(variant)
      .where(and(eq(variant.productId, parsedId.data), eq(variant.isActive, true)));
    if (!activeRow || activeRow.activeVariants === 0) {
      return fail(
        "no_variants",
        "Agregá al menos una variante antes de publicar (un producto sin variantes no se puede vender).",
      );
    }

    const [updated] = await db
      .update(product)
      .set({ isPublished: true, updatedAt: new Date() })
      .where(eq(product.id, parsedId.data))
      .returning();
    invalidateCatalog();
    revalidatePath("/admin/productos");
    return ok(updated);
  });
}

export async function unpublishProduct(id: string) {
  return withAdmin("catalog.unpublishProduct", async () => {
    const parsedId = z.uuid().safeParse(id);
    if (!parsedId.success) return fail("validation", "Producto inválido");

    const [updated] = await getDb()
      .update(product)
      .set({ isPublished: false, updatedAt: new Date() })
      .where(and(eq(product.id, parsedId.data), isNull(product.deletedAt)))
      .returning();
    if (!updated) return fail("not_found", "El producto no existe.");
    invalidateCatalog();
    revalidatePath("/admin/productos");
    return ok(updated);
  });
}

/** Products are never hard-deleted: soft delete keeps order history intact. */
export async function deleteProduct(id: string) {
  return withAdmin("catalog.deleteProduct", async () => {
    const parsedId = z.uuid().safeParse(id);
    if (!parsedId.success) return fail("validation", "Producto inválido");

    const [updated] = await getDb()
      .update(product)
      .set({ deletedAt: new Date(), isPublished: false, updatedAt: new Date() })
      .where(and(eq(product.id, parsedId.data), isNull(product.deletedAt)))
      .returning({ id: product.id });
    if (!updated) return fail("not_found", "El producto no existe.");
    invalidateCatalog();
    revalidatePath("/admin/productos");
    return ok(undefined);
  });
}

// ---------------------------------------------------------------------------------------------
// Variants
// ---------------------------------------------------------------------------------------------

const DUPLICATE_SKU = "Ya existe una variante con ese SKU. Cada variante necesita un SKU distinto.";

export async function createVariant(productId: string, input: unknown) {
  return withAdmin("catalog.createVariant", async (admin) => {
    const parsedId = z.uuid().safeParse(productId);
    if (!parsedId.success) return fail("validation", "Producto inválido");
    const parsed = variantInputSchema.safeParse(input);
    if (!parsed.success) return validationError(parsed.error);

    try {
      const created = await getDb().transaction(async (tx) => {
        const [row] = await tx
          .insert(variant)
          .values({ ...parsed.data, productId: parsedId.data })
          .returning();
        if (row && row.stockQuantity > 0) {
          // Opening stock is a stock movement too: keep the audit trail complete from day one.
          await writeAuditLog(
            {
              actorId: admin.id,
              action: "variant.stock_adjusted",
              targetType: "variant",
              targetId: row.id,
              metadata: { previous: 0, next: row.stockQuantity, reason: "initial stock" },
            },
            tx,
          );
        }
        return row;
      });
      if (!created) return fail("unknown", "No se pudo crear la variante");
      invalidateCatalog();
      revalidatePath(`/admin/productos/${parsedId.data}`);
      return ok(created);
    } catch (error) {
      if (isUniqueViolation(error)) return fail("duplicate_sku", DUPLICATE_SKU);
      if (isForeignKeyViolation(error)) return fail("not_found", "El producto no existe.");
      throw error;
    }
  });
}

export async function updateVariant(id: string, input: unknown) {
  return withAdmin("catalog.updateVariant", async () => {
    const parsedId = z.uuid().safeParse(id);
    if (!parsedId.success) return fail("validation", "Variante inválida");
    const parsed = variantUpdateSchema.safeParse(input);
    if (!parsed.success) return validationError(parsed.error);

    try {
      const [updated] = await getDb()
        .update(variant)
        .set({ ...parsed.data, updatedAt: new Date() })
        .where(eq(variant.id, parsedId.data))
        .returning();
      if (!updated) return fail("not_found", "La variante no existe.");
      invalidateCatalog();
      revalidatePath(`/admin/productos/${updated.productId}`);
      return ok(updated);
    } catch (error) {
      if (isUniqueViolation(error)) return fail("duplicate_sku", DUPLICATE_SKU);
      throw error;
    }
  });
}

/**
 * Sets a variant's on-hand stock. The change and its audit_log row (old and new value, real actor)
 * commit in one transaction, and the row is locked so a concurrent reservation cannot slip between
 * the check and the write.
 */
export async function adjustStock(variantId: string, newQuantity: number, reason?: string) {
  return withAdmin("catalog.adjustStock", async (admin) => {
    const parsedId = z.uuid().safeParse(variantId);
    if (!parsedId.success) return fail("validation", "Variante inválida");
    const parsedQuantity = z.number().int().min(0).safeParse(newQuantity);
    if (!parsedQuantity.success) {
      return fail("validation", "El stock debe ser un número entero, 0 o mayor.");
    }
    const note = reason?.trim() || null;

    const outcome = await getDb().transaction(async (tx) => {
      const [current] = await tx
        .select({
          id: variant.id,
          productId: variant.productId,
          stockQuantity: variant.stockQuantity,
          stockReserved: variant.stockReserved,
        })
        .from(variant)
        .where(eq(variant.id, parsedId.data))
        .for("update");
      if (!current) return { kind: "not_found" as const };

      if (parsedQuantity.data < current.stockReserved) {
        return { kind: "conflict" as const, reserved: current.stockReserved };
      }

      await tx
        .update(variant)
        .set({ stockQuantity: parsedQuantity.data, updatedAt: new Date() })
        .where(eq(variant.id, current.id));
      await writeAuditLog(
        {
          actorId: admin.id,
          action: "variant.stock_adjusted",
          targetType: "variant",
          targetId: current.id,
          metadata: { previous: current.stockQuantity, next: parsedQuantity.data, reason: note },
        },
        tx,
      );
      return {
        kind: "ok" as const,
        productId: current.productId,
        previous: current.stockQuantity,
      };
    });

    if (outcome.kind === "not_found") return fail("not_found", "La variante no existe.");
    if (outcome.kind === "conflict") {
      return fail(
        "stock_conflict",
        `No se puede dejar el stock en ${parsedQuantity.data}: hay ${outcome.reserved} unidades reservadas por pedidos en curso. El stock mínimo es ${outcome.reserved}.`,
      );
    }
    invalidateCatalog();
    revalidatePath(`/admin/productos/${outcome.productId}`);
    return ok({ previous: outcome.previous, next: parsedQuantity.data });
  });
}

export async function deleteVariant(id: string) {
  return withAdmin("catalog.deleteVariant", async () => {
    const parsedId = z.uuid().safeParse(id);
    if (!parsedId.success) return fail("validation", "Variante inválida");

    const db = getDb();
    const [existing] = await db
      .select({ productId: variant.productId, isPublished: product.isPublished })
      .from(variant)
      .innerJoin(product, eq(product.id, variant.productId))
      .where(eq(variant.id, parsedId.data));
    if (!existing) return fail("not_found", "La variante no existe.");

    if (existing.isPublished) {
      const [othersRow] = await db
        .select({ others: count() })
        .from(variant)
        .where(
          and(
            eq(variant.productId, existing.productId),
            eq(variant.isActive, true),
            ne(variant.id, parsedId.data),
          ),
        );
      if (!othersRow || othersRow.others === 0) {
        return fail(
          "last_variant",
          "Es la última variante de un producto publicado. Despublicá el producto antes de borrarla.",
        );
      }
    }

    try {
      await db.delete(variant).where(eq(variant.id, parsedId.data));
    } catch (error) {
      if (isForeignKeyViolation(error)) {
        return fail(
          "in_use",
          "La variante está incluida en un combo. Quitala del combo antes de borrarla.",
        );
      }
      throw error;
    }
    invalidateCatalog();
    revalidatePath(`/admin/productos/${existing.productId}`);
    return ok(undefined);
  });
}
