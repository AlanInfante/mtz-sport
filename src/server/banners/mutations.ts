"use server";

import { eq } from "drizzle-orm";
import { revalidatePath, revalidateTag, updateTag } from "next/cache";
import { z } from "zod";
import { getDb } from "@/db/client";
import { banner } from "@/db/schema";
import { fail, ok } from "@/lib/result";
import { bannerInputSchema } from "@/lib/schemas/banner";
import { withAdmin } from "@/server/auth/guard";

const idSchema = z.uuid();

function invalidateBanners() {
  try {
    updateTag("banners");
  } catch {
    // Not inside a Server Action: fall back to the regular tag invalidation.
  }
  revalidateTag("banners", { expire: 0 });
  revalidatePath("/admin/banners");
}

function validationError(error: z.ZodError) {
  return fail("validation", error.issues[0]?.message ?? "Datos inválidos");
}

export async function createBanner(input: unknown) {
  return withAdmin("banners.createBanner", async () => {
    const parsed = bannerInputSchema.safeParse(input);
    if (!parsed.success) return validationError(parsed.error);
    const [created] = await getDb().insert(banner).values(parsed.data).returning();
    if (!created) return fail("unknown", "No se pudo crear el banner");
    invalidateBanners();
    return ok(created);
  });
}

export async function updateBanner(id: string, input: unknown) {
  return withAdmin("banners.updateBanner", async () => {
    const parsedId = idSchema.safeParse(id);
    if (!parsedId.success) return fail("validation", "Banner inválido");
    const parsed = bannerInputSchema.safeParse(input);
    if (!parsed.success) return validationError(parsed.error);
    const [updated] = await getDb()
      .update(banner)
      .set({ ...parsed.data, updatedAt: new Date() })
      .where(eq(banner.id, parsedId.data))
      .returning();
    if (!updated) return fail("not_found", "El banner no existe.");
    invalidateBanners();
    return ok(updated);
  });
}

export async function deleteBanner(id: string) {
  return withAdmin("banners.deleteBanner", async () => {
    const parsedId = idSchema.safeParse(id);
    if (!parsedId.success) return fail("validation", "Banner inválido");
    const deleted = await getDb()
      .delete(banner)
      .where(eq(banner.id, parsedId.data))
      .returning({ id: banner.id });
    if (deleted.length === 0) return fail("not_found", "El banner no existe.");
    invalidateBanners();
    return ok(undefined);
  });
}
