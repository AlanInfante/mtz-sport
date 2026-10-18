import { asc, desc, eq } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { getDb } from "@/db/client";
import { testimonial } from "@/db/schema";
import { requireAdmin } from "@/server/auth/guard";

export type PublishedTestimonial = {
  id: string;
  customerName: string;
  quote: string;
  photoUrl: string | null;
};

/** Published testimonials in the operator's chosen order (sort_order, then oldest first). */
export async function getPublishedTestimonials(): Promise<PublishedTestimonial[]> {
  "use cache";
  cacheTag("testimonials");
  cacheLife({ stale: 300, revalidate: 900, expire: 86400 });

  return getDb()
    .select({
      id: testimonial.id,
      customerName: testimonial.customerName,
      quote: testimonial.quote,
      photoUrl: testimonial.photoUrl,
    })
    .from(testimonial)
    .where(eq(testimonial.isPublished, true))
    .orderBy(asc(testimonial.sortOrder), asc(testimonial.createdAt), asc(testimonial.id));
}

export async function listTestimonialsForAdmin() {
  await requireAdmin();
  return getDb()
    .select()
    .from(testimonial)
    .orderBy(asc(testimonial.sortOrder), desc(testimonial.createdAt));
}
