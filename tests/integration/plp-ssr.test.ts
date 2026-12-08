import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import CategoryPage from "../../src/app/(storefront)/productos/[categorySlug]/page.tsx";
import ProductsPage from "../../src/app/(storefront)/productos/page.tsx";
import { category, product, variant } from "../../src/db/schema.ts";
import { seedDatabase } from "../../src/db/seed.ts";
import { resetDb, testDb, testSql } from "../support/db.ts";

vi.mock("next/cache", () => ({
  cacheTag: vi.fn(),
  cacheLife: vi.fn(),
  revalidateTag: vi.fn(),
  updateTag: vi.fn(),
  revalidatePath: vi.fn(),
}));

const flat = (html: string) => html.replace(/ /g, " ").replace(/\s+/g, " ");

// Renders the real Server Components against the test database and inspects the markup, which is
// exactly what a browser with JavaScript disabled receives: no client code is involved.
describe("server-rendered PLP", () => {
  beforeAll(async () => {
    await resetDb();
    await seedDatabase(testDb);
  });

  afterAll(async () => {
    await testSql.end();
  });

  it("renders the published product list with real prices in the server HTML", async () => {
    const html = flat(renderToStaticMarkup(await ProductsPage()));

    expect(html).toContain("Creatina Monohidrato Star Nutrition");
    expect(html).toContain("Desde </span>$ 28.900");
    expect(html).toContain('href="/producto/creatina-monohidrato-star-nutrition"');
    expect(html).toContain("<h1");
  });

  it("never lists drafts or soft-deleted products", async () => {
    const [cat] = await testDb.select().from(category).limit(1);
    const [draft] = await testDb
      .insert(product)
      .values({ categoryId: cat?.id ?? "", name: "Borrador Secreto", slug: "borrador-secreto" })
      .returning();
    await testDb.insert(variant).values({
      productId: draft?.id ?? "",
      sku: "DRAFT-1",
      optionLabel: "x",
      priceCents: 100,
      stockQuantity: 1,
    });
    const [gone] = await testDb
      .insert(product)
      .values({
        categoryId: cat?.id ?? "",
        name: "Producto Borrado",
        slug: "producto-borrado",
        isPublished: true,
        deletedAt: new Date(),
      })
      .returning();
    await testDb.insert(variant).values({
      productId: gone?.id ?? "",
      sku: "GONE-1",
      optionLabel: "x",
      priceCents: 100,
      stockQuantity: 1,
    });

    const html = renderToStaticMarkup(await ProductsPage());

    expect(html).not.toContain("Borrador Secreto");
    expect(html).not.toContain("Producto Borrado");
  });

  it("filters by category", async () => {
    const html = renderToStaticMarkup(
      await CategoryPage({ params: Promise.resolve({ categorySlug: "creatina" }) }),
    );

    expect(html).toContain("Creatina Monohidrato Star Nutrition");
    expect(html).not.toContain("Whey Protein Premium Gentech");
  });

  it("renders an empty state with a way back to the catalog, never a blank table", async () => {
    await testDb.insert(category).values({ name: "Vitaminas", slug: "vitaminas", sortOrder: 9 });

    const html = renderToStaticMarkup(
      await CategoryPage({ params: Promise.resolve({ categorySlug: "vitaminas" }) }),
    );

    expect(html).toContain("Todavía no hay productos en esta categoría");
    expect(html).toContain('href="/productos"');
    expect(html).toContain("botón de WhatsApp");
  });

  it("responds 404 for a category slug that does not exist", async () => {
    await expect(
      CategoryPage({ params: Promise.resolve({ categorySlug: "no-existe" }) }),
    ).rejects.toMatchObject({ digest: expect.stringContaining("404") });
  });
});
