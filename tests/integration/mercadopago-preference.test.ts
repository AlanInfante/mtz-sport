import { eq } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { order, orderLine, payment, reservation, variant } from "../../src/db/schema.ts";
import { seedDatabase } from "../../src/db/seed.ts";
import { addToCart } from "../../src/server/cart/cart.ts";
import { placeOrder } from "../../src/server/checkout/order.ts";
import { resetDb, testDb, testSql } from "../support/db.ts";

// The Mercado Pago SDK is replaced so the test can assert exactly what we send and simulate an
// outage. (The live sandbox is covered separately by `pnpm check:mp-sandbox`.)
const mp = vi.hoisted(() => ({ create: vi.fn() }));
vi.mock("mercadopago", () => ({
  MercadoPagoConfig: class {
    constructor(readonly options: unknown) {}
  },
  Preference: class {
    create = mp.create;
  },
  Payment: class {
    get = vi.fn();
  },
}));

const form = {
  customerName: "Lucía Pérez",
  phone: "11 5555-1234",
  email: "lucia@example.com",
  fulfillmentMode: "pickup" as const,
  paymentMethod: "mercadopago" as const,
};

async function cartWith(items: { sku: string; quantity: number }[]) {
  let token: string | null = null;
  for (const item of items) {
    const [row] = await testDb.select().from(variant).where(eq(variant.sku, item.sku));
    const added = await addToCart({
      cartToken: token,
      itemType: "variant",
      itemId: row?.id,
      quantity: item.quantity,
    });
    if (!added.ok) throw new Error(`setup failed: ${added.error.message}`);
    token = added.data.cartToken;
  }
  return token;
}

async function reservedOf(sku: string) {
  const [row] = await testDb.select().from(variant).where(eq(variant.sku, sku));
  return row?.stockReserved ?? -1;
}

describe("Mercado Pago preference creation", () => {
  beforeEach(async () => {
    await resetDb();
    await seedDatabase(testDb);
    mp.create.mockReset();
  });

  afterAll(async () => {
    await testSql.end();
  });

  it("creates a Preference with items, back_urls and notification_url and returns its init_point", async () => {
    mp.create.mockResolvedValue({
      id: "pref-123",
      init_point: "https://mp.example/checkout/pref-123",
    });
    const cartToken = await cartWith([
      { sku: "CRE-MONO-300", quantity: 2 },
      { sku: "SHK-600-NEG", quantity: 1 },
    ]);

    const result = await placeOrder({ ...form, cartToken });

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.redirectUrl).toBe("https://mp.example/checkout/pref-123");

    const body = mp.create.mock.calls[0]?.[0].body;
    expect(body.items).toEqual([
      expect.objectContaining({ quantity: 2, unit_price: 28900, currency_id: "ARS" }),
      expect.objectContaining({ quantity: 1, unit_price: 8900, currency_id: "ARS" }),
    ]);
    expect(body.external_reference).toBe(result.data.orderId);
    expect(body.notification_url).toMatch(/\/api\/webhooks\/mercadopago$/);
    expect(body.back_urls.success).toContain(`/checkout/exito?token=${result.data.publicToken}`);
    expect(body.back_urls.failure).toContain("/checkout/error");
    expect(body.back_urls.pending).toContain("/checkout/exito");
    expect(new Date(body.expiration_date_to).getTime()).toBeGreaterThan(Date.now());
  });

  it("builds a frozen order snapshot and holds the stock", async () => {
    mp.create.mockResolvedValue({ id: "pref-9", init_point: "https://mp.example/9" });
    const cartToken = await cartWith([{ sku: "CRE-MONO-300", quantity: 2 }]);

    const result = await placeOrder({ ...form, cartToken });
    if (!result.ok) throw new Error(result.error.message);

    const [saved] = await testDb.select().from(order).where(eq(order.id, result.data.orderId));
    expect(saved).toMatchObject({
      status: "pending_payment",
      paymentMethod: "mercadopago",
      totalCents: 5780000,
      phone: "1155551234",
      customerName: "Lucía Pérez",
    });
    const lines = await testDb
      .select()
      .from(orderLine)
      .where(eq(orderLine.orderId, saved?.id ?? ""));
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatchObject({ unitPriceCents: 2890000, quantity: 2 });
    expect(lines[0]?.nameSnapshot).toContain("Creatina Monohidrato Star Nutrition");
    const [pay] = await testDb
      .select()
      .from(payment)
      .where(eq(payment.orderId, saved?.id ?? ""));
    expect(pay).toMatchObject({
      providerPreferenceId: "pref-9",
      status: "pending",
      amountCents: 5780000,
    });
    expect(await reservedOf("CRE-MONO-300")).toBe(2);
    expect(await testDb.select().from(reservation)).toHaveLength(1);
  });

  it("returns a typed error and releases everything when Mercado Pago cannot be reached", async () => {
    mp.create.mockRejectedValue(new Error("network down"));
    const cartToken = await cartWith([{ sku: "CRE-MONO-300", quantity: 1 }]);

    const result = await placeOrder({ ...form, cartToken });

    expect(result).toMatchObject({ ok: false, error: { code: "payment_provider_unavailable" } });
    if (!result.ok) {
      expect(result.error.message).toContain("Mercado Pago");
      expect(result.error.message).toContain("efectivo");
    }
    expect(await reservedOf("CRE-MONO-300")).toBe(0);
    const [saved] = await testDb.select().from(order);
    expect(saved?.status).toBe("cancelled");
  });

  it("rejects an empty or missing cart without creating anything", async () => {
    expect(await placeOrder({ ...form, cartToken: null })).toMatchObject({
      ok: false,
      error: { code: "empty_cart" },
    });
    expect(await placeOrder({ ...form, cartToken: "unknown-token" })).toMatchObject({
      ok: false,
      error: { code: "empty_cart" },
    });
    expect(await testDb.select().from(order)).toHaveLength(0);
    expect(mp.create).not.toHaveBeenCalled();
  });

  it("refuses when stock disappeared after the item was added to the cart", async () => {
    const cartToken = await cartWith([{ sku: "CIN-M", quantity: 5 }]);
    await testDb.update(variant).set({ stockQuantity: 2 }).where(eq(variant.sku, "CIN-M"));

    const result = await placeOrder({ ...form, cartToken });

    expect(result.ok).toBe(false);
    expect(await testDb.select().from(order)).toHaveLength(0);
    expect(await reservedOf("CIN-M")).toBe(0);
  });

  it("validates the form and never accepts a client-supplied price or total", async () => {
    mp.create.mockResolvedValue({ id: "pref-t", init_point: "https://mp.example/t" });
    const cartToken = await cartWith([{ sku: "CRE-MONO-300", quantity: 1 }]);

    const noName = await placeOrder({ ...form, customerName: "", cartToken });
    const noAddress = await placeOrder({ ...form, fulfillmentMode: "local_delivery", cartToken });
    const badPhone = await placeOrder({ ...form, phone: "12", cartToken });
    expect([noName, noAddress, badPhone].every((r) => !r.ok)).toBe(true);
    expect(noAddress).toMatchObject({ ok: false, error: { code: "validation" } });

    const tampered = await placeOrder({
      ...form,
      cartToken,
      totalCents: 1,
      total: 1,
      unitPrice: 1,
      discountCents: 999999,
    });
    expect(tampered.ok).toBe(true);
    const [saved] = await testDb.select().from(order);
    expect(saved?.totalCents).toBe(2890000);
  });

  it("replaces an abandoned earlier checkout of the same cart instead of double-holding stock", async () => {
    mp.create.mockResolvedValue({ id: "pref-r", init_point: "https://mp.example/r" });
    const cartToken = await cartWith([{ sku: "CRE-MONO-300", quantity: 2 }]);

    const first = await placeOrder({ ...form, cartToken });
    const second = await placeOrder({ ...form, cartToken });

    expect(first.ok && second.ok).toBe(true);
    expect(await reservedOf("CRE-MONO-300")).toBe(2);
    const statuses = (await testDb.select().from(order)).map((o) => o.status).sort();
    expect(statuses).toEqual(["cancelled", "pending_payment"]);
  });
});
