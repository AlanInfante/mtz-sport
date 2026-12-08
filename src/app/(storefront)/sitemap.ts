import type { MetadataRoute } from "next";
import { absoluteUrl } from "@/lib/site";
import { getSitemapEntries } from "@/server/seo/sitemap";

const STATIC_PAGES = ["/", "/productos", "/combos", "/blog", "/sobre-nosotros", "/contacto"];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const entries = await getSitemapEntries();
  return [
    ...STATIC_PAGES.map((path) => ({
      url: absoluteUrl(path),
      changeFrequency: "daily" as const,
      priority: path === "/" ? 1 : 0.8,
    })),
    ...entries.map((entry) => ({
      url: absoluteUrl(entry.path),
      lastModified: entry.lastModified,
      changeFrequency: "weekly" as const,
      priority: entry.path.startsWith("/producto/") || entry.path.startsWith("/combo/") ? 0.9 : 0.6,
    })),
  ];
}
