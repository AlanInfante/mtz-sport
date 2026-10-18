import { eq } from "drizzle-orm";
import { revalidateTag } from "next/cache";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { category, product, variant } from "../../src/db/schema.ts";
import { signInAsAdmin, startAuthServer, stopAuthServer } from "../support/admin-auth.ts";
import { clearRequestState } from "../support/cookie-jar.ts";
import { resetDb, testDb, testSql } from "../support/db.ts";

vi.mock("next/headers", () => import("../support/mock-next-headers.ts"));
vi.mock("next/cache", () => ({
  revalidateTag: vi.fn(),
  updateTag: vi.fn(),
  revalidatePath: vi.fn(),
}));
vi.mock("next/server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/server")>()),
  connection: async () => {},
}));

let categoryId: string;

const productInput = () => ({
  categoryId,
  name: "Creatina Monohidratada",
  slug: "creatina-monohidratada",
});

const variantInput = (sku = "CRE-300") => ({
  sku,
  optionLabel: "300g",
  priceCents: 2890000,
  stockQuantity: 10,
});

describe("admin products and variants", () => {
  beforeAll(async () => {
    await startAuthServer();
  });

  beforeEach(async () => {
    clearRequestState();
    await resetDb();
    vi.clearAllMocks();
    const [created] = await testDb
      .insert(category)
      .values({ name: "Creatina", slug: "creatina" })
      .returning();
    categoryId = created?.id ?? "";
  });

  afterAll(async () => {
    stopAuthServer();
    await testSql.end();
  });

  it("rejects publishing a product with zero variants, naming the missing variant", async () => {
    const m = await import("../../src/server/catalog/mutations.ts");
    await signInAsAdmin();
    const created = await m.createProduct(productInput());
    if (!created.ok) throw new Error("setup failed");

    const result = await m.publishProduct(created.data.id);

    expect(result).toMatchObject({ ok: false, error: { code: "no_variants" } });
    if (!result.ok) expect(result.error.message).toMatch(/al menos una variante/i);
    const [row] = await testDb.select().from(product).where(eq(product.id, created.data.id));
    expect(row?.isPublished).toBe(false);
    expect(revalidateTag).not.toHaveBeenCalled();
  });

  it("publishes a product with a variant and invalidates the catalog cache tag", async () => {
    const m = await import("../../src/server/catalog/mutations.ts");
    await signInAsAdmin();
    const created = await m.createProduct(productInput());
    if (!created.ok) throw new Error("setup failed");
    expect((await m.createVariant(created.data.id, variantInput())).ok).toBe(true);

    const result = await m.publishProduct(created.data.id);

    expect(result.ok).toBe(true);
    const [row] = await testDb.select().from(product).where(eq(product.id, created.data.id));
    expect(row?.isPublished).toBe(true);
    expect(revalidateTag).toHaveBeenCalledWith("catalog", expect.anything());
  });

  it("surfaces a duplicate SKU as a typed error from the database unique constraint", async () => {
    const m = await import("../../src/server/catalog/mutations.ts");
    await signInAsAdmin();
    const created = await m.createProduct(productInput());
    if (!created.ok) throw new Error("setup failed");
    expect((await m.createVariant(created.data.id, variantInput("DUP-1"))).ok).toBe(true);

    const second = await m.createVariant(created.data.id, variantInput("DUP-1"));

    expect(second).toMatchObject({ ok: false, error: { code: "duplicate_sku" } });
    expect(await testDb.select().from(variant)).toHaveLength(1);
  });

  it("returns the typed unauthorized error and writes nothing without an admin session", async () => {
    const m = await import("../../src/server/catalog/mutations.ts");
    const id = "44444444-4444-4444-8444-444444444444";

    const results = [
      await m.createProduct(productInput()),
      await m.updateProduct(id, productInput()),
      await m.publishProduct(id),
      await m.unpublishProduct(id),
      await m.deleteProduct(id),
      await m.createVariant(id, variantInput()),
      await m.updateVariant(id, { sku: "X", optionLabel: "X", priceCents: 100 }),
      await m.deleteVariant(id),
    ];

    for (const result of results) {
      expect(result).toMatchObject({ ok: false, error: { code: "unauthorized" } });
    }
    expect(await testDb.select().from(product)).toHaveLength(0);
    expect(await testDb.select().from(variant)).toHaveLength(0);
  });

  it("validates input: non-positive price and bad slug are rejected before touching the database", async () => {
    const m = await import("../../src/server/catalog/mutations.ts");
    await signInAsAdmin();
    const created = await m.createProduct(productInput());
    if (!created.ok) throw new Error("setup failed");

    expect(
      await m.createVariant(created.data.id, { ...variantInput(), priceCents: 0 }),
    ).toMatchObject({ ok: false, error: { code: "validation" } });
    expect(await m.createProduct({ ...productInput(), slug: "Bad Slug" })).toMatchObject({
      ok: false,
      error: { code: "validation" },
    });
  });

  it("soft-deletes a product and refuses to remove the last variant of a published one", async () => {
    const m = await import("../../src/server/catalog/mutations.ts");
    await signInAsAdmin();
    const created = await m.createProduct(productInput());
    if (!created.ok) throw new Error("setup failed");
    const createdVariant = await m.createVariant(created.data.id, variantInput());
    if (!createdVariant.ok) throw new Error("setup failed");
    await m.publishProduct(created.data.id);

    expect(await m.deleteVariant(createdVariant.data.id)).toMatchObject({
      ok: false,
      error: { code: "last_variant" },
    });

    expect((await m.deleteProduct(created.data.id)).ok).toBe(true);
    const [row] = await testDb.select().from(product).where(eq(product.id, created.data.id));
    expect(row?.deletedAt).not.toBeNull();
    expect(row?.isPublished).toBe(false);
  });
});
