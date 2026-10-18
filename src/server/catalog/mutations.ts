"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getDb } from "@/db/client";
import { category } from "@/db/schema";
import { fail, ok } from "@/lib/result";
import { categoryInputSchema } from "@/lib/schemas/catalog";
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
  return withAdmin(async () => {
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
  return withAdmin(async () => {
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
  return withAdmin(async () => {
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
