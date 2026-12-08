import { eq } from "drizzle-orm";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import ComboPage from "../../src/app/(storefront)/combo/[slug]/page.tsx";
import ProductPage from "../../src/app/(storefront)/producto/[slug]/page.tsx";
import { combo, product, variant } from "../../src/db/schema.ts";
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

function jsonLdBlocks(html: string): Record<string, unknown>[] {
  const blocks = [...html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs)];
  return blocks.map((match) => JSON.parse(match[1] ?? "{}"));
}

function productJsonLd(html: string) {
  const found = jsonLdBlocks(html).find((block) => block["@type"] === "Product");
  if (!found) throw new Error("no Product JSON-LD in the HTML");
  return found as {
    name: string;
    offers: { price: string; priceCurrency: string; availability: string; sku?: string };
  };
}

describe("PDP structured data and server HTML", () => {
  beforeAll(async () => {
    await resetDb();
    await seedDatabase(testDb);
  });

  afterAll(async () => {
    await testSql.end();
  });

  it("renders real price and availability in the server HTML, no JavaScript involved", async () => {
    const html = flat(
      renderToStaticMarkup(
        await ProductPage({
          params: Promise.resolve({ slug: "creatina-monohidrato-star-nutrition" }),
        }),
      ),
    );

    expect(html).toContain("<h1");
    expect(html).toContain("Creatina Monohidrato Star Nutrition");
    expect(html).toContain("$ 28.900");
    expect(html).toContain("Disponible");
  });

  it("emits a Product JSON-LD with offers.price, offers.priceCurrency=ARS and real availability", async () => {
    const html = renderToStaticMarkup(
      await ProductPage({
        params: Promise.resolve({ slug: "creatina-monohidrato-star-nutrition" }),
      }),
    );

    const jsonLd = productJsonLd(html);

    expect(jsonLd.name).toBe("Creatina Monohidrato Star Nutrition");
    expect(jsonLd.offers.price).toBe("28900.00");
    expect(jsonLd.offers.priceCurrency).toBe("ARS");
    expect(jsonLd.offers.availability).toBe("https://schema.org/InStock");
    expect(jsonLd.offers.sku).toBe("CRE-MONO-300");
    expect(jsonLdBlocks(html).some((b) => b["@type"] === "BreadcrumbList")).toBe(true);
  });

  it("flips availability to OutOfStock when every variant has no available units", async () => {
    const [prod] = await testDb
      .select()
      .from(product)
      .where(eq(product.slug, "creatina-monohidrato-star-nutrition"));
    await testDb
      .update(variant)
      .set({ stockQuantity: 0, stockReserved: 0 })
      .where(eq(variant.productId, prod?.id ?? ""));

    const html = renderToStaticMarkup(
      await ProductPage({
        params: Promise.resolve({ slug: "creatina-monohidrato-star-nutrition" }),
      }),
    );

    expect(productJsonLd(html).offers.availability).toBe("https://schema.org/OutOfStock");
    expect(flat(html)).toContain("Sin stock");
    expect(html).not.toContain("Agregar al carrito");
  });

  it("counts reserved units against availability", async () => {
    const [prod] = await testDb
      .select()
      .from(product)
      .where(eq(product.slug, "shaker-premium-ena"));
    await testDb
      .update(variant)
      .set({ stockQuantity: 3, stockReserved: 3 })
      .where(eq(variant.productId, prod?.id ?? ""));

    const html = renderToStaticMarkup(
      await ProductPage({ params: Promise.resolve({ slug: "shaker-premium-ena" }) }),
    );

    expect(productJsonLd(html).offers.availability).toBe("https://schema.org/OutOfStock");
  });

  it("escapes markup in product data so JSON-LD can never close the script tag", async () => {
    const [prod] = await testDb
      .select()
      .from(product)
      .where(eq(product.slug, "100-whey-protein-ena"));
    await testDb
      .update(product)
      .set({ name: "Caseína </script><script>alert(1)</script>" })
      .where(eq(product.id, prod?.id ?? ""));

    const html = renderToStaticMarkup(
      await ProductPage({ params: Promise.resolve({ slug: "100-whey-protein-ena" }) }),
    );

    expect(html).not.toContain("</script><script>alert(1)");
    expect(productJsonLd(html).name).toContain("alert(1)");
  });

  it("responds 404 for a slug that does not exist, never an unhandled exception", async () => {
    await expect(
      ProductPage({ params: Promise.resolve({ slug: "no-existe" }) }),
    ).rejects.toMatchObject({ digest: expect.stringContaining("404") });
    await expect(
      ComboPage({ params: Promise.resolve({ slug: "no-existe" }) }),
    ).rejects.toMatchObject({ digest: expect.stringContaining("404") });
  });

  it("builds the combo PDP with includes list, Product JSON-LD and stock-aware availability", async () => {
    const html = renderToStaticMarkup(
      await ComboPage({ params: Promise.resolve({ slug: "combo-fuerza" }) }),
    );

    const flatHtml = flat(html);
    expect(flatHtml).toContain("1x Whey Protein Premium Gentech 1kg Chocolate");
    expect(flatHtml).toContain("$ 84.900");
    const jsonLd = productJsonLd(html);
    expect(jsonLd.offers.price).toBe("84900.00");
    expect(jsonLd.offers.availability).toBe("https://schema.org/InStock");

    await testDb.update(combo).set({ stockQuantity: 0 }).where(eq(combo.slug, "combo-fuerza"));
    const soldOut = renderToStaticMarkup(
      await ComboPage({ params: Promise.resolve({ slug: "combo-fuerza" }) }),
    );
    expect(productJsonLd(soldOut).offers.availability).toBe("https://schema.org/OutOfStock");
    expect(soldOut).not.toContain("Agregar al carrito");
  });
});
