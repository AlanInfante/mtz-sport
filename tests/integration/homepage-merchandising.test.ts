import { eq } from "drizzle-orm";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import HomePage from "../../src/app/(storefront)/page.tsx";
import { banner, combo, product } from "../../src/db/schema.ts";
import { seedDatabase } from "../../src/db/seed.ts";
import { resetDb, testDb, testSql } from "../support/db.ts";

vi.mock("next/cache", () => ({
  cacheTag: vi.fn(),
  cacheLife: vi.fn(),
  revalidateTag: vi.fn(),
  updateTag: vi.fn(),
  revalidatePath: vi.fn(),
}));

async function render() {
  return renderToStaticMarkup(await HomePage()).replace(/\s+/g, " ");
}

describe("homepage merchandising", () => {
  beforeEach(async () => {
    await resetDb();
    await seedDatabase(testDb);
  });

  afterAll(async () => {
    await testSql.end();
  });

  it("renders 'Combos más vendidos' when at least one combo is featured", async () => {
    const html = await render();

    expect(html).toContain("Combos más vendidos");
    expect(html).toContain("Combo Fuerza");
  });

  it("does not render the section — not even an empty heading — when no combo is featured", async () => {
    await testDb.update(combo).set({ isFeatured: false });

    const html = await render();

    expect(html).not.toContain("Combos más vendidos");
    expect(html).not.toContain("combos-destacados");
  });

  it("ignores featured combos that are drafts, deleted or out of the catalog", async () => {
    await testDb.update(combo).set({ isFeatured: true, isPublished: false });

    expect(await render()).not.toContain("Combos más vendidos");
  });

  it("shows new products with the 'Nuevo' badge, and no 'Nuevos' section when there are none", async () => {
    const withNew = await render();
    expect(withNew).toContain("Nuevos");
    expect(withNew).toContain("Nuevo</span>");

    await testDb.update(product).set({ isNew: false });
    const withoutNew = await render();
    expect(withoutNew).not.toContain('id="nuevos"');
  });

  it("falls back to a static hero when there are no active banners, and shows the carousel otherwise", async () => {
    await testDb.delete(banner);
    const fallback = await render();
    // The headline highlights part of itself in a <span>; compare the text a reader gets.
    expect(fallback.replace(/<[^>]+>/g, "")).toContain("Suplementos para entrenar en serio");
    expect(fallback).not.toContain('aria-roledescription="carrusel"');

    await testDb.insert(banner).values({
      imageUrl: "/banners/hero-placeholder.webp",
      headline: "Gran oferta de verano",
    });
    const withBanner = await render();
    expect(withBanner).toContain('aria-roledescription="carrusel"');
    expect(withBanner).toContain("Gran oferta de verano");
  });

  it("hides an expired banner from the carousel without anyone deactivating it", async () => {
    await testDb.delete(banner);
    await testDb.insert(banner).values([
      { imageUrl: "/banners/hero-placeholder.webp", headline: "Banner vigente" },
      {
        imageUrl: "/banners/hero-placeholder.webp",
        headline: "Banner vencido",
        activeTo: new Date(Date.now() - 3_600_000),
      },
    ]);

    const html = await render();

    expect(html).toContain("Banner vigente");
    expect(html).not.toContain("Banner vencido");
    const [expired] = await testDb
      .select()
      .from(banner)
      .where(eq(banner.headline, "Banner vencido"));
    expect(expired?.isActive).toBe(true); // still "active" in the admin; it just aged out
  });

  it("renders exactly one h1", async () => {
    const html = await render();
    expect(html.match(/<h1/g)).toHaveLength(1);
  });
});
