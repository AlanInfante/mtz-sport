import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { auditLog, order, payment, product, variant } from "../../src/db/schema.ts";
import {
  signInAsAdmin,
  startAuthServer,
  stopAuthServer,
  TEST_ADMIN,
} from "../support/admin-auth.ts";
import { clearRequestState } from "../support/cookie-jar.ts";
import { resetDb, testDb, testSql } from "../support/db.ts";
import { makeOrder, makeSellableVariant } from "../support/factories.ts";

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

describe("marking cash orders paid and the internal receipt", () => {
  beforeAll(async () => {
    await startAuthServer();
  });

  beforeEach(async () => {
    clearRequestState();
    await resetDb();
  });

  afterAll(async () => {
    stopAuthServer();
    await testSql.end();
  });

  it("moves a cash order to paid, audits the action with the real actor, and enables the receipt", async () => {
    const { markCashOrderPaid } = await import("../../src/server/orders/fulfillment.ts");
    const { getReceipt, receiptAvailable } = await import("../../src/server/orders/receipt.ts");
    await signInAsAdmin();
    const cash = await makeOrder({ status: "pending_payment", paymentMethod: "cash" });
    expect(await getReceipt(cash.id)).toBeNull(); // not payable yet, so no receipt

    const result = await markCashOrderPaid(cash.id);

    expect(result.ok).toBe(true);
    const [saved] = await testDb.select().from(order).where(eq(order.id, cash.id));
    expect(saved?.status).toBe("paid");
    const [pay] = await testDb.select().from(payment).where(eq(payment.orderId, cash.id));
    expect(pay?.status).toBe("cash_received");
    const [log] = await testDb.select().from(auditLog);
    expect(log).toMatchObject({
      action: "order.marked_paid_cash",
      actorId: TEST_ADMIN.id,
      targetType: "order",
      targetId: cash.id,
    });
    expect(receiptAvailable("paid")).toBe(true);
    expect(await getReceipt(cash.id)).not.toBeNull();
  });

  it("refuses online orders, orders already paid, and unauthorized callers", async () => {
    const { markCashOrderPaid } = await import("../../src/server/orders/fulfillment.ts");
    const online = await makeOrder({ status: "pending_payment", paymentMethod: "mercadopago" });
    const alreadyPaid = await makeOrder({ status: "paid", paymentMethod: "cash" });

    expect(await markCashOrderPaid(online.id)).toMatchObject({
      ok: false,
      error: { code: "unauthorized" },
    });

    await signInAsAdmin();
    expect(await markCashOrderPaid(online.id)).toMatchObject({
      ok: false,
      error: { code: "not_cash" },
    });
    expect(await markCashOrderPaid(alreadyPaid.id)).toMatchObject({
      ok: false,
      error: { code: "not_pending" },
    });
    expect(await testDb.select().from(auditLog)).toHaveLength(0);
  });

  it("builds the receipt from the frozen order lines, never from today's catalog prices", async () => {
    const { getReceipt, renderReceiptText } = await import("../../src/server/orders/receipt.ts");
    await signInAsAdmin();
    const item = await makeSellableVariant({ priceCents: 100000 });
    const placed = await makeOrder({
      status: "paid",
      quantity: 3,
      variantId: item.id,
      mode: "local_delivery",
    });

    // The catalog changes after the sale: new price, renamed product.
    await testDb.update(variant).set({ priceCents: 999900 }).where(eq(variant.id, item.id));
    await testDb
      .update(product)
      .set({ name: "Nombre Nuevo" })
      .where(eq(product.id, item.productId));

    const receipt = await getReceipt(placed.id);

    expect(receipt?.lines).toHaveLength(1);
    expect(receipt?.lines[0]).toMatchObject({
      name: "Producto de prueba — unico",
      quantity: 3,
    });
    expect(receipt?.lines[0]?.unitPrice.replace(/\s/g, " ")).toBe("$ 1.000");
    expect(receipt?.lines[0]?.lineTotal.replace(/\s/g, " ")).toBe("$ 3.000");
    expect(receipt?.total.replace(/\s/g, " ")).toBe("$ 3.000");
    expect(receipt?.deliveryAddress).toBe("Calle 1, Castelar");

    const text = renderReceiptText(receipt as NonNullable<typeof receipt>);
    expect(text).toContain("3 x Producto de prueba — unico");
    expect(text).toContain("no es una factura");
    expect(text).not.toContain("Nombre Nuevo");
    expect(text).not.toContain("9.999");
  });

  it("issues no receipt for pending or cancelled orders and requires an admin", async () => {
    const { getReceipt } = await import("../../src/server/orders/receipt.ts");
    const pending = await makeOrder({ status: "pending_payment" });
    const cancelled = await makeOrder({ status: "cancelled" });
    const paid = await makeOrder({ status: "paid" });

    await expect(getReceipt(paid.id)).rejects.toMatchObject({ ok: false });

    await signInAsAdmin();
    expect(await getReceipt(pending.id)).toBeNull();
    expect(await getReceipt(cancelled.id)).toBeNull();
    expect(await getReceipt(paid.id)).not.toBeNull();
  });
});
