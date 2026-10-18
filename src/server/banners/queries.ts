import { and, asc, desc, eq, gt, isNull, lte, or, sql } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { getDb } from "@/db/client";
import { banner } from "@/db/schema";
import { requireAdmin } from "@/server/auth/guard";

export type ActiveBanner = {
  id: string;
  imageUrl: string;
  headline: string;
  subtext: string | null;
  ctaText: string | null;
  ctaLink: string | null;
};

/**
 * Banners for the homepage carousel: active, inside their validity window right now (database
 * clock), ordered by sort_order. An expired banner drops out on its own — the operator never has
 * to switch it off. Cached briefly so the window edges take effect within a minute.
 */
export async function getActiveBanners(): Promise<ActiveBanner[]> {
  "use cache";
  cacheTag("banners");
  cacheLife({ stale: 30, revalidate: 60, expire: 3600 });

  return getDb()
    .select({
      id: banner.id,
      imageUrl: banner.imageUrl,
      headline: banner.headline,
      subtext: banner.subtext,
      ctaText: banner.ctaText,
      ctaLink: banner.ctaLink,
    })
    .from(banner)
    .where(
      and(
        eq(banner.isActive, true),
        or(isNull(banner.activeFrom), lte(banner.activeFrom, sql`now()`)),
        or(isNull(banner.activeTo), gt(banner.activeTo, sql`now()`)),
      ),
    )
    .orderBy(asc(banner.sortOrder), asc(banner.createdAt), asc(banner.id));
}

export async function listBannersForAdmin() {
  await requireAdmin();
  return getDb().select().from(banner).orderBy(asc(banner.sortOrder), desc(banner.createdAt));
}

export type AdminBanner = Awaited<ReturnType<typeof listBannersForAdmin>>[number];
