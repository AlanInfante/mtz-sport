"use server";

import { eq } from "drizzle-orm";
import { revalidatePath, revalidateTag, updateTag } from "next/cache";
import { z } from "zod";
import { getDb } from "@/db/client";
import { blogPost } from "@/db/schema";
import { fail, ok } from "@/lib/result";
import { blogPostInputSchema } from "@/lib/schemas/blog";
import { withAdmin } from "@/server/auth/guard";
import { isUniqueViolation } from "@/server/db-errors";

const idSchema = z.uuid();

function invalidateBlog() {
  try {
    updateTag("blog");
  } catch {
    // Not inside a Server Action: the regular invalidation below still applies.
  }
  revalidateTag("blog", { expire: 0 });
  revalidatePath("/admin/blog");
}

function validationError(error: z.ZodError) {
  return fail("validation", error.issues[0]?.message ?? "Datos inválidos");
}

export async function createBlogPost(input: unknown) {
  return withAdmin("blog.createBlogPost", async () => {
    const parsed = blogPostInputSchema.safeParse(input);
    if (!parsed.success) return validationError(parsed.error);
    try {
      const [created] = await getDb().insert(blogPost).values(parsed.data).returning();
      if (!created) return fail("unknown", "No se pudo crear el post");
      invalidateBlog();
      return ok(created);
    } catch (error) {
      if (isUniqueViolation(error)) return fail("conflict", "Ya existe un post con ese slug.");
      throw error;
    }
  });
}

export async function updateBlogPost(id: string, input: unknown) {
  return withAdmin("blog.updateBlogPost", async () => {
    const parsedId = idSchema.safeParse(id);
    if (!parsedId.success) return fail("validation", "Post inválido");
    const parsed = blogPostInputSchema.safeParse(input);
    if (!parsed.success) return validationError(parsed.error);
    try {
      const [updated] = await getDb()
        .update(blogPost)
        .set({ ...parsed.data, updatedAt: new Date() })
        .where(eq(blogPost.id, parsedId.data))
        .returning();
      if (!updated) return fail("not_found", "El post no existe.");
      invalidateBlog();
      revalidatePath(`/admin/blog/${updated.id}`);
      return ok(updated);
    } catch (error) {
      if (isUniqueViolation(error)) return fail("conflict", "Ya existe un post con ese slug.");
      throw error;
    }
  });
}

/** Publishes right now (the operator does not have to type a date). */
export async function publishBlogPostNow(id: string) {
  return withAdmin("blog.publishBlogPostNow", async () => {
    const parsedId = idSchema.safeParse(id);
    if (!parsedId.success) return fail("validation", "Post inválido");
    const [updated] = await getDb()
      .update(blogPost)
      .set({ publishedAt: new Date(), updatedAt: new Date() })
      .where(eq(blogPost.id, parsedId.data))
      .returning();
    if (!updated) return fail("not_found", "El post no existe.");
    invalidateBlog();
    revalidatePath(`/admin/blog/${updated.id}`);
    return ok(updated);
  });
}

/** Back to draft: disappears from /blog and from the sitemap. */
export async function unpublishBlogPost(id: string) {
  return withAdmin("blog.unpublishBlogPost", async () => {
    const parsedId = idSchema.safeParse(id);
    if (!parsedId.success) return fail("validation", "Post inválido");
    const [updated] = await getDb()
      .update(blogPost)
      .set({ publishedAt: null, updatedAt: new Date() })
      .where(eq(blogPost.id, parsedId.data))
      .returning();
    if (!updated) return fail("not_found", "El post no existe.");
    invalidateBlog();
    revalidatePath(`/admin/blog/${updated.id}`);
    return ok(updated);
  });
}

export async function deleteBlogPost(id: string) {
  return withAdmin("blog.deleteBlogPost", async () => {
    const parsedId = idSchema.safeParse(id);
    if (!parsedId.success) return fail("validation", "Post inválido");
    const deleted = await getDb()
      .delete(blogPost)
      .where(eq(blogPost.id, parsedId.data))
      .returning({ id: blogPost.id });
    if (deleted.length === 0) return fail("not_found", "El post no existe.");
    invalidateBlog();
    return ok(undefined);
  });
}
