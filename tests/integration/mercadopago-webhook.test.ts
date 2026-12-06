import { createHmac } from "node:crypto";
import { eq } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as webhook } from "../../src/app/api/webhooks/mercadopago/route.ts";
import {
  cart,
  cartLine,
  order,
  payment,
  paymentEvent,
  reservation,
  variant,
} from "../../src/db/schema.ts";
import { seedDatabase } from "../../src/db/seed.ts";
import { addToCart } from "../../src/server/cart/cart.ts";
import { placeOrder } from "../../src/server/checkout/order.ts";
import approvedFixture from "../fixtures/mercadopago-webhook-payment-approved.json";
import { resetDb, testDb, testSql } from "../support/db.ts";

// Stock-changing routes refresh the cached catalog; outside a Next request that is a no-op mock.
const nextCache = vi.hoisted(() => ({
  revalidateTag: vi.fn(),
  updateTag: vi.fn(),
  revalidatePath: vi.fn(),
}));
vi.mock("next/cache", () => nextCache);

const mp = vi.hoisted(() => ({ create: vi.fn(), get: vi.fn() }));
vi.mock("mercadopago", () => ({
  MercadoPagoConfig: class {
    constructor(readonly options: unknown) {}
  },
  Preference: class {
    create = mp.create;
  },
  Payment: class {
    get = mp.get;
  },
}));

const SECRET = process.env.MERCADOPAGO_WEBHOOK_SECRET ?? "";
const form = {
  customerName: "Lucía Pérez",
  phone: "1155551234",
  fulfillmentMode: "pickup" as const,
  paymentMethod: "mercadopago" as const,
};

function signedRequest(
  payload: Record<string, unknown>,
  overrides: { secret?: string; requestId?: string | null; query?: string | null } = {},
) {
  const dataId = String((payload.data as { id: string } | undefined)?.id ?? "");
  const requestId = overrides.requestId === undefined ? "req-abc-123" : overrides.requestId;
  const ts = String(Math.floor(Date.now() / 1000));
  const manifest = `id:${dataId.toLowerCase()};request-id:${requestId};ts:${ts};`;
  const v1 = createHmac("sha256", overrides.secret ?? SECRET)
    .update(manifest)
    .digest("hex");
  const headers: Record<string, string> = {
    "content-type": "application/json",
    "x-signature": `ts=${ts},v1=${v1}`,
  };
  if (requestId) headers["x-request-id"] = requestId;
  const query =
    overrides.query === undefined ? `?data.id=${dataId}&type=payment` : (overrides.query ?? "");
  return new Request(`http://localhost/api/webhooks/mercadopago${query}`, {
    method: "POST",
    headers,
    body: JSON.stringify(payload),
  });
}

const notification = (eventId: number, paymentId = "123456789", status = "approved") => ({
  ...approvedFixture,
  id: eventId,
  data: { id: paymentId },
  // A hostile payload may claim anything about status; the code must never read it.
  status,
});

async function checkoutCart(sku = "CRE-MONO-300", quantity = 2) {
  mp.create.mockResolvedValue({ id: "pref-1", init_point: "https://mp.example/1" });
  const [row] = await testDb.select().from(variant).where(eq(variant.sku, sku));
  const added = await addToCart({
    cartToken: null,
    itemType: "variant",
    itemId: row?.id,
    quantity,
  });
  if (!added.ok) throw new Error("setup failed");
  const placed = await placeOrder({ ...form, cartToken: added.data.cartToken });
  if (!placed.ok) throw new Error(placed.error.message);
  return {
    orderId: placed.data.orderId,
    cartToken: added.data.cartToken,
    variantId: row?.id ?? "",
  };
}

function remotePayment(orderId: string, overrides: Record<string, unknown> = {}) {
  return {
    id: 123456789,
    status: "approved",
    status_detail: "accredited",
    transaction_amount: 57800,
    currency_id: "ARS",
    external_reference: orderId,
    ...overrides,
  };
}

async function stock(sku: string) {
  const [row] = await testDb.select().from(variant).where(eq(variant.sku, sku));
  return { quantity: row?.stockQuantity, reserved: row?.stockReserved };
}

describe("Mercado Pago webhook", () => {
  beforeEach(async () => {
    await resetDb();
    await seedDatabase(testDb);
    mp.create.mockReset();
    mp.get.mockReset();
  });

  afterAll(async () => {
    await testSql.end();
  });

  it("rejects an invalid signature with 400 and writes nothing", async () => {
    const bad = await webhook(signedRequest(notification(1), { secret: "not-the-secret" }));
    const noHeaders = await webhook(
      new Request("http://localhost/api/webhooks/mercadopago", { method: "POST", body: "{}" }),
    );
    const noRequestId = await webhook(signedRequest(notification(2), { requestId: null }));

    expect([bad.status, noHeaders.status, noRequestId.status]).toEqual([400, 400, 400]);
    expect(await testDb.select().from(paymentEvent)).toHaveLength(0);
    expect(mp.get).not.toHaveBeenCalled();
  });

  it("rejects a signature that does not cover the payment id being claimed", async () => {
    const forged = signedRequest(notification(3, "111"), { query: "?data.id=999&type=payment" });
    const response = await webhook(forged);
    expect(response.status).toBe(400);
    expect(await testDb.select().from(paymentEvent)).toHaveLength(0);
  });

  it("refetches the real payment by id and, when approved, commits stock and marks the order paid", async () => {
    const { orderId, cartToken } = await checkoutCart();
    mp.get.mockResolvedValue(remotePayment(orderId));

    const response = await webhook(signedRequest(notification(10)));

    expect(response.status).toBe(200);
    expect(mp.get).toHaveBeenCalledWith({ id: "123456789" });
    const [theOrder] = await testDb.select().from(order).where(eq(order.id, orderId));
    expect(theOrder?.status).toBe("paid");
    const [thePayment] = await testDb.select().from(payment).where(eq(payment.orderId, orderId));
    expect(thePayment).toMatchObject({
      status: "approved",
      providerPaymentId: "123456789",
      amountCents: 5780000,
    });
    expect(await stock("CRE-MONO-300")).toEqual({ quantity: 38, reserved: 0 });
    // A processed payment changes held stock, so the product pages must be refreshed.
    expect(nextCache.revalidateTag).toHaveBeenCalledWith("catalog", { expire: 0 });
    const [res] = await testDb.select().from(reservation);
    expect(res?.committedAt).not.toBeNull();
    const [event] = await testDb.select().from(paymentEvent);
    expect(event?.processedAt).not.toBeNull();
    expect(event?.paymentId).toBe(thePayment?.id);
    const [theCart] = await testDb.select().from(cart).where(eq(cart.sessionToken, cartToken));
    expect(
      await testDb
        .select()
        .from(cartLine)
        .where(eq(cartLine.cartId, theCart?.id ?? "")),
    ).toHaveLength(0);
  });

  it("never trusts the status in the webhook body: the refetched status wins", async () => {
    const { orderId } = await checkoutCart();
    mp.get.mockResolvedValue(remotePayment(orderId, { status: "rejected" }));

    const response = await webhook(signedRequest(notification(11, "123456789", "approved")));

    expect(response.status).toBe(200);
    const [theOrder] = await testDb.select().from(order).where(eq(order.id, orderId));
    expect(theOrder?.status).toBe("pending_payment");
    const [thePayment] = await testDb.select().from(payment).where(eq(payment.orderId, orderId));
    expect(thePayment?.status).toBe("rejected");
    expect(await stock("CRE-MONO-300")).toEqual({ quantity: 40, reserved: 2 });
  });

  it("answers 200 both times for a duplicate event and processes it exactly once", async () => {
    const { orderId } = await checkoutCart();
    mp.get.mockResolvedValue(remotePayment(orderId));

    const first = await webhook(signedRequest(notification(20)));
    const paymentsAfterFirst = await testDb.select().from(payment);
    const second = await webhook(signedRequest(notification(20)));

    expect([first.status, second.status]).toEqual([200, 200]);
    expect(await second.json()).toMatchObject({ outcome: "duplicate" });
    expect(await testDb.select().from(paymentEvent)).toHaveLength(1);
    expect(await testDb.select().from(payment)).toHaveLength(paymentsAfterFirst.length);
    expect(mp.get).toHaveBeenCalledTimes(1);
    expect(await stock("CRE-MONO-300")).toEqual({ quantity: 38, reserved: 0 });
  });

  it("settles once even when different notifications for the same payment arrive", async () => {
    const { orderId } = await checkoutCart();
    mp.get.mockResolvedValue(remotePayment(orderId));

    await webhook(signedRequest(notification(30)));
    await webhook(signedRequest(notification(31)));

    expect(await stock("CRE-MONO-300")).toEqual({ quantity: 38, reserved: 0 });
    expect(await testDb.select().from(paymentEvent)).toHaveLength(2);
  });

  it("does not mark the order paid when the approved amount differs from the order total", async () => {
    const { orderId } = await checkoutCart();
    mp.get.mockResolvedValue(remotePayment(orderId, { transaction_amount: 1 }));

    await webhook(signedRequest(notification(40)));

    const [theOrder] = await testDb.select().from(order).where(eq(order.id, orderId));
    expect(theOrder?.status).toBe("pending_payment");
    expect(theOrder?.notes).toContain("REVISAR");
    expect(await stock("CRE-MONO-300")).toEqual({ quantity: 40, reserved: 2 });
  });

  it("re-takes stock when the hold expired before payment, and flags oversold orders", async () => {
    const { orderId } = await checkoutCart("CIN-M", 2);
    // The hold expired and the cron released it; meanwhile the last units were sold elsewhere.
    await testDb
      .update(reservation)
      .set({ releasedAt: new Date(), expiresAt: new Date(Date.now() - 1000) });
    await testDb
      .update(variant)
      .set({ stockReserved: 0, stockQuantity: 1 })
      .where(eq(variant.sku, "CIN-M"));
    mp.get.mockResolvedValue(remotePayment(orderId, { transaction_amount: 49800 }));

    await webhook(signedRequest(notification(50)));

    const [theOrder] = await testDb.select().from(order).where(eq(order.id, orderId));
    expect(theOrder?.status).toBe("paid");
    expect(theOrder?.notes).toContain("PAGADO SIN STOCK");
  });

  it("cancels the order and releases stock when Mercado Pago reports the payment cancelled", async () => {
    const { orderId } = await checkoutCart();
    mp.get.mockResolvedValue(remotePayment(orderId, { status: "cancelled" }));

    await webhook(signedRequest(notification(60)));

    const [theOrder] = await testDb.select().from(order).where(eq(order.id, orderId));
    expect(theOrder?.status).toBe("cancelled");
    expect(await stock("CRE-MONO-300")).toEqual({ quantity: 40, reserved: 0 });
  });

  it("acknowledges non-payment notifications without calling the API", async () => {
    const response = await webhook(
      signedRequest({ ...approvedFixture, id: 70, type: "merchant_order", data: { id: "555" } }),
    );
    expect(response.status).toBe(200);
    expect(mp.get).not.toHaveBeenCalled();
    const [event] = await testDb.select().from(paymentEvent);
    expect(event?.processedAt).not.toBeNull();
  });

  it("returns 5xx (so Mercado Pago retries) and leaves the event unprocessed when the API is down", async () => {
    await checkoutCart();
    mp.get.mockRejectedValue(new Error("mercadopago down"));
    vi.spyOn(console, "error").mockImplementation(() => {});

    const response = await webhook(signedRequest(notification(80)));

    expect(response.status).toBe(500);
    const [event] = await testDb.select().from(paymentEvent);
    expect(event?.processedAt).toBeNull();

    // The retry finishes the job.
    const [theOrder] = await testDb.select().from(order);
    mp.get.mockResolvedValue(remotePayment(theOrder?.id ?? ""));
    const retry = await webhook(signedRequest(notification(80)));
    expect(retry.status).toBe(200);
    const [after] = await testDb.select().from(order);
    expect(after?.status).toBe("paid");
  });
});
