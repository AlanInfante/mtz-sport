import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { auditLog, category, product, variant } from "../../src/db/schema.ts";
import {
  signInAsAdmin,
  startAuthServer,
  stopAuthServer,
  TEST_ADMIN,
} from "../support/admin-auth.ts";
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

let variantId: string;

describe("admin stock adjustment with audit logging", () => {
  beforeAll(async () => {
    await startAuthServer();
  });

  beforeEach(async () => {
    clearRequestState();
    await resetDb();
    const [cat] = await testDb.insert(category).values({ name: "C", slug: "c" }).returning();
    const [prod] = await testDb
      .insert(product)
      .values({ categoryId: cat?.id ?? "", name: "P", slug: "p" })
      .returning();
    const [created] = await testDb
      .insert(variant)
      .values({
        productId: prod?.id ?? "",
        sku: "SKU-1",
        optionLabel: "300g",
        priceCents: 100000,
        stockQuantity: 10,
        stockReserved: 4,
      })
      .returning();
    variantId = created?.id ?? "";
  });

  afterAll(async () => {
    stopAuthServer();
    await testSql.end();
  });

  it("writes an audit_log row with the real actor and the old and new quantity", async () => {
    const { adjustStock } = await import("../../src/server/catalog/mutations.ts");
    await signInAsAdmin();

    const result = await adjustStock(variantId, 25, "conteo semanal");

    expect(result).toMatchObject({ ok: true, data: { previous: 10, next: 25 } });
    const [row] = await testDb.select().from(variant).where(eq(variant.id, variantId));
    expect(row?.stockQuantity).toBe(25);
    const logs = await testDb.select().from(auditLog);
    expect(logs).toHaveLength(1);
    expect(logs[0]).toMatchObject({
      action: "variant.stock_adjusted",
      actorId: TEST_ADMIN.id,
      targetType: "variant",
      targetId: variantId,
      metadata: { previous: 10, next: 25, reason: "conteo semanal" },
    });
  });

  it("rejects an adjustment below the reserved units with a typed error naming the conflict", async () => {
    const { adjustStock } = await import("../../src/server/catalog/mutations.ts");
    await signInAsAdmin();

    const result = await adjustStock(variantId, 3);

    expect(result).toMatchObject({ ok: false, error: { code: "stock_conflict" } });
    if (!result.ok) expect(result.error.message).toContain("4 unidades reservadas");
    const [row] = await testDb.select().from(variant).where(eq(variant.id, variantId));
    expect(row?.stockQuantity).toBe(10);
    expect(await testDb.select().from(auditLog)).toHaveLength(0);
  });

  it("accepts an adjustment exactly equal to the reserved units", async () => {
    const { adjustStock } = await import("../../src/server/catalog/mutations.ts");
    await signInAsAdmin();
    expect((await adjustStock(variantId, 4)).ok).toBe(true);
  });

  it("rejects negative or fractional quantities and unauthorized callers, writing nothing", async () => {
    const { adjustStock } = await import("../../src/server/catalog/mutations.ts");

    expect(await adjustStock(variantId, 5)).toMatchObject({
      ok: false,
      error: { code: "unauthorized" },
    });
    await signInAsAdmin();
    expect(await adjustStock(variantId, -1)).toMatchObject({
      ok: false,
      error: { code: "validation" },
    });
    expect(await adjustStock(variantId, 2.5)).toMatchObject({
      ok: false,
      error: { code: "validation" },
    });
    expect(await testDb.select().from(auditLog)).toHaveLength(0);
  });

  it("records opening stock as an audit entry when a variant is created with stock", async () => {
    const { createVariant } = await import("../../src/server/catalog/mutations.ts");
    await signInAsAdmin();
    const [prod] = await testDb.select().from(product).limit(1);

    const created = await createVariant(prod?.id ?? "", {
      sku: "SKU-2",
      optionLabel: "1kg",
      priceCents: 500000,
      stockQuantity: 7,
    });

    expect(created.ok).toBe(true);
    const logs = await testDb.select().from(auditLog);
    expect(logs).toHaveLength(1);
    expect(logs[0]?.metadata).toMatchObject({ previous: 0, next: 7 });
  });
});
