"use server";

import { eq } from "drizzle-orm";
import { revalidatePath, revalidateTag, updateTag } from "next/cache";
import { z } from "zod";
import { getDb } from "@/db/client";
import { testimonial } from "@/db/schema";
import { fail, ok } from "@/lib/result";
import { testimonialInputSchema } from "@/lib/schemas/testimonial";
import { withAdmin } from "@/server/auth/guard";

// Testimonials are curated by the operator (there is no public submission), so no moderation queue
// is needed: "published" is simply the operator's decision.

const idSchema = z.uuid();

function invalidateTestimonials() {
  try {
    updateTag("testimonials");
  } catch {
    // Not inside a Server Action: the regular invalidation below still applies.
  }
  revalidateTag("testimonials", { expire: 0 });
  revalidatePath("/admin/testimonios");
}

function validationError(error: z.ZodError) {
  return fail("validation", error.issues[0]?.message ?? "Datos inválidos");
}

export async function createTestimonial(input: unknown) {
  return withAdmin("testimonials.createTestimonial", async () => {
    const parsed = testimonialInputSchema.safeParse(input);
    if (!parsed.success) return validationError(parsed.error);
    const [created] = await getDb().insert(testimonial).values(parsed.data).returning();
    if (!created) return fail("unknown", "No se pudo crear el testimonio");
    invalidateTestimonials();
    return ok(created);
  });
}

export async function updateTestimonial(id: string, input: unknown) {
  return withAdmin("testimonials.updateTestimonial", async () => {
    const parsedId = idSchema.safeParse(id);
    if (!parsedId.success) return fail("validation", "Testimonio inválido");
    const parsed = testimonialInputSchema.safeParse(input);
    if (!parsed.success) return validationError(parsed.error);
    const [updated] = await getDb()
      .update(testimonial)
      .set({ ...parsed.data, updatedAt: new Date() })
      .where(eq(testimonial.id, parsedId.data))
      .returning();
    if (!updated) return fail("not_found", "El testimonio no existe.");
    invalidateTestimonials();
    return ok(updated);
  });
}

export async function deleteTestimonial(id: string) {
  return withAdmin("testimonials.deleteTestimonial", async () => {
    const parsedId = idSchema.safeParse(id);
    if (!parsedId.success) return fail("validation", "Testimonio inválido");
    const deleted = await getDb()
      .delete(testimonial)
      .where(eq(testimonial.id, parsedId.data))
      .returning({ id: testimonial.id });
    if (deleted.length === 0) return fail("not_found", "El testimonio no existe.");
    invalidateTestimonials();
    return ok(undefined);
  });
}
