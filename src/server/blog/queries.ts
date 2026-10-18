import { and, desc, eq, isNotNull, lte, sql } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { getDb } from "@/db/client";
import { blogPost } from "@/db/schema";
import { requireAdmin } from "@/server/auth/guard";

// A post is public only when published_at is set AND already in the past (database clock): drafts
// and scheduled posts never appear in listings, pages or the sitemap.
const isPublic = and(isNotNull(blogPost.publishedAt), lte(blogPost.publishedAt, sql`now()`));

export type PostSummary = {
  id: string;
  slug: string;
  title: string;
  excerpt: string | null;
  coverImageUrl: string | null;
  authorName: string;
  publishedAt: Date;
};

export type PostDetail = PostSummary & {
  body: string;
  seoTitle: string | null;
  seoDescription: string | null;
  updatedAt: Date;
};

export async function getPublishedPosts(): Promise<PostSummary[]> {
  "use cache";
  cacheTag("blog");
  cacheLife({ stale: 300, revalidate: 3600, expire: 86400 });

  const rows = await getDb()
    .select({
      id: blogPost.id,
      slug: blogPost.slug,
      title: blogPost.title,
      excerpt: blogPost.seoDescription,
      coverImageUrl: blogPost.coverImageUrl,
      authorName: blogPost.authorName,
      publishedAt: blogPost.publishedAt,
    })
    .from(blogPost)
    .where(isPublic)
    .orderBy(desc(blogPost.publishedAt), desc(blogPost.id));
  return rows.flatMap((row) => (row.publishedAt ? [{ ...row, publishedAt: row.publishedAt }] : []));
}

export async function getPostBySlug(slug: string): Promise<PostDetail | null> {
  "use cache";
  cacheTag("blog");
  cacheLife({ stale: 300, revalidate: 3600, expire: 86400 });

  const [row] = await getDb()
    .select()
    .from(blogPost)
    .where(and(eq(blogPost.slug, slug), isPublic))
    .limit(1);
  if (!row?.publishedAt) return null;
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    excerpt: row.seoDescription,
    coverImageUrl: row.coverImageUrl,
    authorName: row.authorName,
    publishedAt: row.publishedAt,
    body: row.body,
    seoTitle: row.seoTitle,
    seoDescription: row.seoDescription,
    updatedAt: row.updatedAt,
  };
}

export async function getPublishedPostSlugs(): Promise<string[]> {
  "use cache";
  cacheTag("blog");
  cacheLife({ stale: 300, revalidate: 3600, expire: 86400 });

  const rows = await getDb().select({ slug: blogPost.slug }).from(blogPost).where(isPublic);
  return rows.map((row) => row.slug);
}

export async function listPostsForAdmin() {
  await requireAdmin();
  return getDb()
    .select({
      id: blogPost.id,
      title: blogPost.title,
      slug: blogPost.slug,
      publishedAt: blogPost.publishedAt,
      updatedAt: blogPost.updatedAt,
    })
    .from(blogPost)
    .orderBy(desc(blogPost.createdAt));
}

export async function getPostForAdmin(id: string) {
  await requireAdmin();
  const [row] = await getDb().select().from(blogPost).where(eq(blogPost.id, id)).limit(1);
  return row ?? null;
}
