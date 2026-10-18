import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { auditLog, order, reservation, variant } from "../../src/db/schema.ts";
import { ORDERS_PAGE_SIZE } from "../../src/lib/order-status.ts";
import { signInAsAdmin, startAuthServer, stopAuthServer } from "../support/admin-auth.ts";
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

async function statusOf(id: string) {
  const [row] = await testDb.select().from(order).where(eq(order.id, id));
  return row?.status;
}

async function stockOf(id: string) {
  const [row] = await testDb.select().from(variant).where(eq(variant.id, id));
  return { quantity: row?.stockQuantity, reserved: row?.stockReserved };
}

describe("order fulfilment", () => {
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

  it("rejects skipping steps: pending_payment cannot jump straight to delivered", async () => {
    const { changeOrderStatus } = await import("../../src/server/orders/fulfillment.ts");
    await signInAsAdmin();
    const pending = await makeOrder({ status: "pending_payment" });

    const result = await changeOrderStatus(pending.id, "delivered");

    expect(result).toMatchObject({ ok: false, error: { code: "invalid_transition" } });
    expect(await statusOf(pending.id)).toBe("pending_payment");
    expect(await testDb.select().from(auditLog)).toHaveLength(0);
  });

  it("walks a pickup order paid -> preparing -> ready -> delivered, auditing every step", async () => {
    const { changeOrderStatus } = await import("../../src/server/orders/fulfillment.ts");
    await signInAsAdmin();
    const paid = await makeOrder({ status: "paid", mode: "pickup", paymentMethod: "mercadopago" });

    for (const next of ["preparing", "ready", "delivered"]) {
      expect((await changeOrderStatus(paid.id, next)).ok).toBe(true);
    }

    expect(await statusOf(paid.id)).toBe("delivered");
    const logs = await testDb.select().from(auditLog);
    expect(logs.map((l) => l.action)).toEqual(Array(3).fill("order.status_changed"));
    expect(logs.map((l) => (l.metadata as { to: string }).to).sort()).toEqual([
      "delivered",
      "preparing",
      "ready",
    ]);
  });

  it("uses out_for_delivery for deliveries and ready for pickups, never the other way round", async () => {
    const { changeOrderStatus } = await import("../../src/server/orders/fulfillment.ts");
    await signInAsAdmin();
    const delivery = await makeOrder({ status: "preparing", mode: "local_delivery" });
    const pickup = await makeOrder({ status: "preparing", mode: "pickup" });

    expect(await changeOrderStatus(delivery.id, "ready")).toMatchObject({ ok: false });
    expect((await changeOrderStatus(delivery.id, "out_for_delivery")).ok).toBe(true);
    expect(await changeOrderStatus(pickup.id, "out_for_delivery")).toMatchObject({ ok: false });
    expect((await changeOrderStatus(pickup.id, "ready")).ok).toBe(true);
  });

  it("does not let a click mark an online payment as paid", async () => {
    const { changeOrderStatus } = await import("../../src/server/orders/fulfillment.ts");
    await signInAsAdmin();
    const online = await makeOrder({ status: "pending_payment", paymentMethod: "mercadopago" });

    const result = await changeOrderStatus(online.id, "paid");

    expect(result).toMatchObject({ ok: false, error: { code: "use_mark_paid" } });
    expect(await statusOf(online.id)).toBe("pending_payment");
  });

  it("cancelling releases the uncommitted reservation tied to the order", async () => {
    const { changeOrderStatus } = await import("../../src/server/orders/fulfillment.ts");
    await signInAsAdmin();
    const item = await makeSellableVariant({ stock: 10 });
    await testDb.update(variant).set({ stockReserved: 3 }).where(eq(variant.id, item.id));
    const held = await makeOrder({
      status: "pending_payment",
      paymentMethod: "mercadopago",
      stock: "held",
      quantity: 3,
      variantId: item.id,
    });

    const result = await changeOrderStatus(held.id, "cancelled");

    expect(result.ok).toBe(true);
    expect(await stockOf(item.id)).toEqual({ quantity: 10, reserved: 0 });
    const [res] = await testDb.select().from(reservation).where(eq(reservation.orderId, held.id));
    expect(res?.releasedAt).not.toBeNull();
    const [log] = await testDb.select().from(auditLog);
    expect(log?.metadata).toMatchObject({
      from: "pending_payment",
      to: "cancelled",
      releasedReservations: 1,
    });
  });

  it("cancelling can give already-sold units back, once, only when asked", async () => {
    const { changeOrderStatus } = await import("../../src/server/orders/fulfillment.ts");
    await signInAsAdmin();
    const item = await makeSellableVariant({ stock: 10 });
    await testDb.update(variant).set({ stockQuantity: 7 }).where(eq(variant.id, item.id)); // 3 sold
    const sold = await makeOrder({
      status: "paid",
      stock: "committed",
      quantity: 3,
      variantId: item.id,
    });
    const keep = await makeOrder({
      status: "paid",
      stock: "committed",
      quantity: 0 + 1,
      variantId: item.id,
    });

    await changeOrderStatus(keep.id, "cancelled"); // no restock requested
    expect(await stockOf(item.id)).toEqual({ quantity: 7, reserved: 0 });

    await changeOrderStatus(sold.id, "cancelled", { restock: true });
    expect(await stockOf(item.id)).toEqual({ quantity: 10, reserved: 0 });
    expect(await changeOrderStatus(sold.id, "cancelled", { restock: true })).toMatchObject({
      ok: false,
    });
    expect(await stockOf(item.id)).toEqual({ quantity: 10, reserved: 0 });
  });

  it("refuses to cancel an order that was already delivered or cancelled", async () => {
    const { changeOrderStatus } = await import("../../src/server/orders/fulfillment.ts");
    await signInAsAdmin();
    const delivered = await makeOrder({ status: "delivered" });
    const cancelled = await makeOrder({ status: "cancelled" });

    expect(await changeOrderStatus(delivered.id, "cancelled")).toMatchObject({
      ok: false,
      error: { code: "invalid_transition" },
    });
    expect(await changeOrderStatus(cancelled.id, "paid")).toMatchObject({ ok: false });
    expect(await changeOrderStatus(delivered.id, "no-such-status")).toMatchObject({
      ok: false,
      error: { code: "validation" },
    });
  });

  it("returns the typed unauthorized error and changes nothing without an admin session", async () => {
    const { changeOrderStatus } = await import("../../src/server/orders/fulfillment.ts");
    const { listOrdersForAdmin } = await import("../../src/server/orders/queries.ts");
    const target = await makeOrder({ status: "paid" });

    expect(await changeOrderStatus(target.id, "preparing")).toMatchObject({
      ok: false,
      error: { code: "unauthorized" },
    });
    expect(await statusOf(target.id)).toBe("paid");
    await expect(listOrdersForAdmin({})).rejects.toMatchObject({ ok: false });
  });

  it("paginates the admin list by offset with a documented page size, filterable by status", async () => {
    const { listOrdersForAdmin } = await import("../../src/server/orders/queries.ts");
    await signInAsAdmin();
    const base = Date.now();
    for (let i = 0; i < ORDERS_PAGE_SIZE * 2 + 5; i++) {
      await makeOrder({
        status: i % 5 === 0 ? "paid" : "pending_payment",
        customerName: `Cliente ${String(i).padStart(2, "0")}`,
        createdAt: new Date(base - i * 1000),
      });
    }

    const first = await listOrdersForAdmin({ page: 1 });
    expect(first).toMatchObject({ total: 45, pageCount: 3, page: 1, pageSize: ORDERS_PAGE_SIZE });
    expect(first.orders).toHaveLength(ORDERS_PAGE_SIZE);
    expect(first.orders[0]?.customerName).toBe("Cliente 00"); // newest first

    const last = await listOrdersForAdmin({ page: 3 });
    expect(last.orders).toHaveLength(5);

    const clamped = await listOrdersForAdmin({ page: 99 });
    expect(clamped.page).toBe(3);

    const paid = await listOrdersForAdmin({ status: "paid" });
    expect(paid.total).toBe(9);
    expect(paid.orders.every((o) => o.status === "paid")).toBe(true);

    const ignored = await listOrdersForAdmin({ status: "bogus" });
    expect(ignored.total).toBe(45);
  });
});
