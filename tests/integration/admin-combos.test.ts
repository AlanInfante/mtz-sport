import { eq } from "drizzle-orm";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import ComboPage from "../../src/app/(storefront)/combo/[slug]/page.tsx";
import { auditLog, combo, comboItem, variant } from "../../src/db/schema.ts";
import { unitsFromLabel } from "../../src/lib/schemas/combo.ts";
import {
  signInAsAdmin,
  startAuthServer,
  stopAuthServer,
  TEST_ADMIN,
} from "../support/admin-auth.ts";
import { clearRequestState } from "../support/cookie-jar.ts";
import { resetDb, testDb, testSql } from "../support/db.ts";
import { makeSellableVariant } from "../support/factories.ts";

vi.mock("next/headers", () => import("../support/mock-next-headers.ts"));
vi.mock("next/cache", () => ({
  revalidateTag: vi.fn(),
  updateTag: vi.fn(),
  revalidatePath: vi.fn(),
  cacheTag: vi.fn(),
  cacheLife: vi.fn(),
}));
vi.mock("next/server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/server")>()),
  connection: async () => {},
}));

const flat = (html: string) => html.replace(/ /g, " ").replace(/\s+/g, " ");

const comboInput = { name: "Combo Fuerza", slug: "combo-fuerza", priceCents: 8000000 };

async function setup() {
  const m = await import("../../src/server/combos/mutations.ts");
  const whey = await makeSellableVariant({ sku: "WHEY", stock: 9, priceCents: 5000000 });
  const creatina = await makeSellableVariant({ sku: "CREA", stock: 4, priceCents: 3000000 });
  const created = await m.createCombo(comboInput);
  if (!created.ok) throw new Error("setup failed");
  return { m, whey, creatina, comboId: created.data.id };
}

describe("admin combos", () => {
  beforeAll(async () => {
    await startAuthServer();
  });

  beforeEach(async () => {
    clearRequestState();
    await resetDb();
    await signInAsAdmin();
  });

  afterAll(async () => {
    stopAuthServer();
    await testSql.end();
  });

  it("shows 'Incluye' with the item labels on the combo page without touching component stock", async () => {
    const { m, whey, creatina, comboId } = await setup();
    await m.setComboItems(comboId, [
      { variantId: whey.id, quantityLabel: "1x Whey Protein 1kg" },
      { variantId: creatina.id, quantityLabel: "1x Creatina 300g" },
    ]);
    await m.adjustComboStock(comboId, 5);
    expect((await m.publishCombo(comboId)).ok).toBe(true);

    const html = flat(
      renderToStaticMarkup(await ComboPage({ params: Promise.resolve({ slug: "combo-fuerza" }) })),
    );

    expect(html).toContain("Incluye");
    expect(html).toContain("1x Whey Protein 1kg");
    expect(html).toContain("1x Creatina 300g");
    expect(html).toContain("Agregar al carrito");
    const stock = await testDb.select().from(variant);
    expect(Object.fromEntries(stock.map((v) => [v.sku, v.stockQuantity]))).toEqual({
      WHEY: 9,
      CREA: 4,
    });
  });

  it("computes the saved 'ahorrás' amount from the component prices and the combo price", async () => {
    const { m, whey, creatina, comboId } = await setup();

    await m.setComboItems(comboId, [
      { variantId: whey.id, quantityLabel: "1x Whey" }, // 50.000
      { variantId: creatina.id, quantityLabel: "2x Creatina" }, // 2 x 30.000
    ]);

    const [row] = await testDb.select().from(combo).where(eq(combo.id, comboId));
    expect(row?.savingsCents).toBe(5000000 + 2 * 3000000 - 8000000);

    await m.updateCombo(comboId, { ...comboInput, priceCents: 20000000 });
    const [pricier] = await testDb.select().from(combo).where(eq(combo.id, comboId));
    expect(pricier?.savingsCents).toBe(0); // never negative
    expect(unitsFromLabel("3 x algo")).toBe(3);
    expect(unitsFromLabel("Whey")).toBe(1);
  });

  it("hides the buy button and shows 'Sin stock' when the combo's own stock is 0", async () => {
    const { m, whey, comboId } = await setup();
    await m.setComboItems(comboId, [{ variantId: whey.id, quantityLabel: "1x Whey" }]);
    await m.publishCombo(comboId);
    // Components have plenty of stock, but the combo itself has none.
    await m.adjustComboStock(comboId, 0);

    const html = flat(
      renderToStaticMarkup(await ComboPage({ params: Promise.resolve({ slug: "combo-fuerza" }) })),
    );

    expect(html).toContain("Sin stock");
    expect(html).not.toContain("Agregar al carrito");
    const [component] = await testDb.select().from(variant).where(eq(variant.id, whey.id));
    expect(component?.stockQuantity).toBe(9);
  });

  it("refuses to publish a combo with no included products", async () => {
    const { m, comboId } = await setup();
    expect(await m.publishCombo(comboId)).toMatchObject({ ok: false, error: { code: "no_items" } });
  });

  it("audits manual stock changes and never goes below the reserved units", async () => {
    const { m, comboId } = await setup();
    await testDb
      .update(combo)
      .set({ stockQuantity: 5, stockReserved: 2 })
      .where(eq(combo.id, comboId));

    const tooLow = await m.adjustComboStock(comboId, 1);
    const fine = await m.adjustComboStock(comboId, 8, "reposición");

    expect(tooLow).toMatchObject({ ok: false, error: { code: "stock_conflict" } });
    expect(fine).toMatchObject({ ok: true, data: { previous: 5, next: 8 } });
    const logs = await testDb.select().from(auditLog);
    expect(logs).toHaveLength(1);
    expect(logs[0]).toMatchObject({
      action: "combo.stock_adjusted",
      actorId: TEST_ADMIN.id,
      targetId: comboId,
      metadata: { previous: 5, next: 8, reason: "reposición" },
    });
  });

  it("replaces the items, validates them, and rejects unknown products", async () => {
    const { m, whey, creatina, comboId } = await setup();
    await m.setComboItems(comboId, [{ variantId: whey.id, quantityLabel: "1x Whey" }]);

    await m.setComboItems(comboId, [{ variantId: creatina.id, quantityLabel: "1x Creatina" }]);
    const items = await testDb.select().from(comboItem).where(eq(comboItem.comboId, comboId));
    expect(items.map((i) => i.quantityLabel)).toEqual(["1x Creatina"]);

    expect(
      await m.setComboItems(comboId, [{ variantId: whey.id, quantityLabel: " " }]),
    ).toMatchObject({ ok: false, error: { code: "validation" } });
    expect(
      await m.setComboItems(comboId, [
        { variantId: "66666666-6666-4666-8666-666666666666", quantityLabel: "x" },
      ]),
    ).toMatchObject({ ok: false, error: { code: "validation" } });
  });

  it("rejects duplicate slugs and invalid prices", async () => {
    const { m } = await setup();
    expect(await m.createCombo(comboInput)).toMatchObject({
      ok: false,
      error: { code: "conflict" },
    });
    expect(await m.createCombo({ ...comboInput, slug: "otro", priceCents: 0 })).toMatchObject({
      ok: false,
      error: { code: "validation" },
    });
  });

  it("soft-deletes a combo so it disappears from the storefront", async () => {
    const { m, whey, comboId } = await setup();
    await m.setComboItems(comboId, [{ variantId: whey.id, quantityLabel: "1x Whey" }]);
    await m.publishCombo(comboId);

    expect((await m.deleteCombo(comboId)).ok).toBe(true);

    const [row] = await testDb.select().from(combo).where(eq(combo.id, comboId));
    expect(row?.deletedAt).not.toBeNull();
    expect(row?.isPublished).toBe(false);
    await expect(
      ComboPage({ params: Promise.resolve({ slug: "combo-fuerza" }) }),
    ).rejects.toMatchObject({ digest: expect.stringContaining("404") });
  });

  it("returns the typed unauthorized error and writes nothing without an admin session", async () => {
    const { m, comboId } = await setup();
    clearRequestState(); // sign out

    const results = [
      await m.createCombo({ ...comboInput, slug: "nuevo" }),
      await m.updateCombo(comboId, comboInput),
      await m.setComboItems(comboId, []),
      await m.publishCombo(comboId),
      await m.unpublishCombo(comboId),
      await m.deleteCombo(comboId),
      await m.adjustComboStock(comboId, 3),
    ];

    for (const result of results) {
      expect(result).toMatchObject({ ok: false, error: { code: "unauthorized" } });
    }
    expect(await testDb.select().from(combo)).toHaveLength(1);
    expect(await testDb.select().from(auditLog)).toHaveLength(0);
  });
});
