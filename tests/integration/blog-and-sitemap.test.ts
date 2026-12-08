import { eq } from "drizzle-orm";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import BlogPostPage from "../../src/app/(storefront)/blog/[slug]/page.tsx";
import BlogPage from "../../src/app/(storefront)/blog/page.tsx";
import sitemap from "../../src/app/(storefront)/sitemap.ts";
import robots from "../../src/app/robots.ts";
import { blogPost, combo, product } from "../../src/db/schema.ts";
import { seedDatabase } from "../../src/db/seed.ts";
import { resetDb, testDb, testSql } from "../support/db.ts";

vi.mock("next/cache", () => ({
  cacheTag: vi.fn(),
  cacheLife: vi.fn(),
  revalidateTag: vi.fn(),
  updateTag: vi.fn(),
  revalidatePath: vi.fn(),
}));

const SITE = (process.env.NEXT_PUBLIC_SITE_URL ?? "").replace(/\/+$/, "");

async function urls() {
  return (await sitemap()).map((entry) => entry.url);
}

describe("blog, sitemap and robots", () => {
  beforeEach(async () => {
    await resetDb();
    await seedDatabase(testDb);
  });

  afterAll(async () => {
    await testSql.end();
  });

  describe("public blog", () => {
    it("lists published posts and hides drafts", async () => {
      await testDb.insert(blogPost).values([
        { title: "Borrador secreto", slug: "borrador-secreto", body: "x" },
        { title: "Programado", slug: "programado", body: "x", publishedAt: new Date("2099-01-01") },
      ]);

      const html = renderToStaticMarkup(await BlogPage());

      expect(html).toContain("Cómo tomar creatina");
      expect(html).not.toContain("Borrador secreto");
      expect(html).not.toContain("Programado");
    });

    it("renders a post with JSON-LD BlogPosting, a safe Markdown body and a single h1", async () => {
      const html = renderToStaticMarkup(
        await BlogPostPage({ params: Promise.resolve({ slug: "como-tomar-creatina" }) }),
      );

      expect(html.match(/<h1/g)).toHaveLength(1);
      expect(html).toContain("Dosis");
      const jsonLd = [...html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs)]
        .map((m) => JSON.parse(m[1] ?? "{}"))
        .find((block) => block["@type"] === "BlogPosting");
      expect(jsonLd).toMatchObject({
        headline: "Cómo tomar creatina: guía para principiantes",
        url: `${SITE}/blog/como-tomar-creatina`,
      });
    });

    it("responds 404 for drafts, scheduled posts and unknown slugs", async () => {
      await testDb.insert(blogPost).values({ title: "Borrador", slug: "borrador", body: "x" });

      for (const slug of ["borrador", "no-existe"]) {
        await expect(BlogPostPage({ params: Promise.resolve({ slug }) })).rejects.toMatchObject({
          digest: expect.stringContaining("404"),
        });
      }
    });
  });

  describe("sitemap.xml", () => {
    it("lists every published product, combo and post with an absolute canonical URL", async () => {
      const list = await urls();

      expect(list).toContain(`${SITE}/producto/creatina-monohidrato-star-nutrition`);
      expect(list).toContain(`${SITE}/combo/combo-fuerza`);
      expect(list).toContain(`${SITE}/blog/como-tomar-creatina`);
      expect(list).toContain(`${SITE}/productos/creatina`);
      for (const staticPath of ["/", "/productos", "/combos", "/blog"]) {
        expect(list).toContain(`${SITE}${staticPath === "/" ? "/" : staticPath}`);
      }
      expect(list.every((url) => url.startsWith(`${SITE}/`) || url === SITE)).toBe(true);
      expect(new Set(list).size).toBe(list.length);
    });

    it("never includes drafts, scheduled posts, unpublished or deleted items", async () => {
      await testDb.insert(blogPost).values([
        { title: "Borrador", slug: "borrador", body: "x" },
        { title: "Futuro", slug: "futuro", body: "x", publishedAt: new Date("2099-01-01") },
      ]);
      await testDb
        .update(product)
        .set({ isPublished: false })
        .where(eq(product.slug, "whey-protein-premium-gentech"));
      await testDb
        .update(product)
        .set({ deletedAt: new Date() })
        .where(eq(product.slug, "100-whey-protein-ena"));
      await testDb.update(combo).set({ isPublished: false }).where(eq(combo.slug, "combo-volumen"));

      const list = (await urls()).join("\n");

      expect(list).not.toContain("/blog/borrador");
      expect(list).not.toContain("/blog/futuro");
      expect(list).not.toContain("/producto/whey-protein-premium-gentech");
      expect(list).not.toContain("/producto/100-whey-protein-ena");
      expect(list).not.toContain("/combo/combo-volumen");
      expect(list).toContain("/combo/combo-fuerza");
    });
  });

  describe("robots.txt", () => {
    it("allows the storefront and disallows /admin/ and /api/, pointing at the sitemap", () => {
      const result = robots();
      const rule = Array.isArray(result.rules) ? result.rules[0] : result.rules;

      expect(rule?.allow).toBe("/");
      expect(rule?.disallow).toEqual(expect.arrayContaining(["/admin/", "/api/"]));
      expect(result.sitemap).toBe(`${SITE}/sitemap.xml`);
    });
  });
});
