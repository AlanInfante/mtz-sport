import { eq } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import {
  cart,
  cartLine,
  order,
  orderLine,
  payment,
  reservation,
  variant,
} from "../../src/db/schema.ts";
import { seedDatabase } from "../../src/db/seed.ts";
import { addToCart } from "../../src/server/cart/cart.ts";
import { getOrderByPublicToken, placeOrder } from "../../src/server/checkout/order.ts";
import { resetDb, testDb, testSql } from "../support/db.ts";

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

const form = {
  customerName: "Martín Gómez",
  phone: "+54 9 11 5555 9876",
  fulfillmentMode: "local_delivery" as const,
  deliveryAddress: "Av. Santa Rosa 1234, Castelar",
  paymentMethod: "cash" as const,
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
    if (!added.ok) throw new Error(added.error.message);
    token = added.data.cartToken;
  }
  return token;
}

describe("cash checkout", () => {
  beforeEach(async () => {
    await resetDb();
    await seedDatabase(testDb);
    mp.create.mockReset();
  });

  afterAll(async () => {
    await testSql.end();
  });

  it("creates a pending_payment cash order at full list price with no discount", async () => {
    const cartToken = await cartWith([
      { sku: "CRE-MONO-300", quantity: 2 },
      { sku: "SHK-600-NEG", quantity: 1 },
    ]);

    const result = await placeOrder({ ...form, cartToken });

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const [saved] = await testDb.select().from(order).where(eq(order.id, result.data.orderId));
    expect(saved).toMatchObject({
      status: "pending_payment",
      paymentMethod: "cash",
      fulfillmentMode: "local_delivery",
      deliveryAddress: "Av. Santa Rosa 1234, Castelar",
      totalCents: 2 * 2890000 + 890000, // list price, nothing subtracted
    });
    const lines = await testDb
      .select()
      .from(orderLine)
      .where(eq(orderLine.orderId, saved?.id ?? ""));
    const lineSum = lines.reduce((sum, l) => sum + l.unitPriceCents * l.quantity, 0);
    expect(saved?.totalCents).toBe(lineSum);
    const [pay] = await testDb
      .select()
      .from(payment)
      .where(eq(payment.orderId, saved?.id ?? ""));
    expect(pay).toMatchObject({ provider: "cash", status: "pending", amountCents: lineSum });
    expect(mp.create).not.toHaveBeenCalled();
  });

  it("commits the reservation immediately, decrementing real stock", async () => {
    const cartToken = await cartWith([{ sku: "CRE-MONO-300", quantity: 3 }]);

    const result = await placeOrder({ ...form, cartToken });
    expect(result.ok).toBe(true);

    const [row] = await testDb.select().from(variant).where(eq(variant.sku, "CRE-MONO-300"));
    expect(row).toMatchObject({ stockQuantity: 37, stockReserved: 0 });
    const reservations = await testDb.select().from(reservation);
    expect(reservations).toHaveLength(1);
    expect(reservations[0]?.committedAt).not.toBeNull();
    expect(reservations[0]?.releasedAt).toBeNull();
  });

  it("empties the cart and redirects to the success page with the order token", async () => {
    const cartToken = await cartWith([{ sku: "SHK-600-NEG", quantity: 1 }]);

    const result = await placeOrder({ ...form, cartToken });

    if (!result.ok) throw new Error(result.error.message);
    expect(result.data.redirectUrl).toBe(`/checkout/exito?token=${result.data.publicToken}`);
    const [theCart] = await testDb
      .select()
      .from(cart)
      .where(eq(cart.sessionToken, cartToken ?? ""));
    expect(
      await testDb
        .select()
        .from(cartLine)
        .where(eq(cartLine.cartId, theCart?.id ?? "")),
    ).toHaveLength(0);
    const tracked = await getOrderByPublicToken(result.data.publicToken);
    expect(tracked?.order.id).toBe(result.data.orderId);
    expect(tracked?.lines).toHaveLength(1);
  });

  it("serves the same total whether the buyer pays cash or online", async () => {
    mp.create.mockResolvedValue({ id: "pref", init_point: "https://mp.example/x" });
    const cashCart = await cartWith([{ sku: "WHEY-1K-CHOC", quantity: 2 }]);
    const onlineCart = await cartWith([{ sku: "WHEY-1K-CHOC", quantity: 2 }]);

    const cash = await placeOrder({ ...form, cartToken: cashCart });
    const online = await placeOrder({
      ...form,
      paymentMethod: "mercadopago",
      cartToken: onlineCart,
    });

    if (!cash.ok || !online.ok) throw new Error("setup failed");
    const orders = await testDb.select().from(order);
    const totals = orders.map((o) => o.totalCents);
    expect(totals).toHaveLength(2);
    expect(totals[0]).toBe(totals[1]);
  });

  it("refuses a cash order when the stock is gone, leaving nothing behind", async () => {
    const cartToken = await cartWith([{ sku: "CIN-M", quantity: 5 }]);
    await testDb.update(variant).set({ stockQuantity: 1 }).where(eq(variant.sku, "CIN-M"));

    const result = await placeOrder({ ...form, cartToken });

    expect(result.ok).toBe(false);
    expect(await testDb.select().from(order)).toHaveLength(0);
    const [row] = await testDb.select().from(variant).where(eq(variant.sku, "CIN-M"));
    expect(row?.stockReserved).toBe(0);
  });

  it("two cash buyers racing for the last unit: exactly one order is created", async () => {
    await testDb.update(variant).set({ stockQuantity: 1 }).where(eq(variant.sku, "CIN-L"));
    const first = await cartWith([{ sku: "CIN-L", quantity: 1 }]);
    const second = await cartWith([{ sku: "CIN-L", quantity: 1 }]);

    const [a, b] = await Promise.all([
      placeOrder({ ...form, cartToken: first }),
      placeOrder({ ...form, cartToken: second }),
    ]);

    expect([a.ok, b.ok].filter(Boolean)).toHaveLength(1);
    expect(await testDb.select().from(order)).toHaveLength(1);
    const [row] = await testDb.select().from(variant).where(eq(variant.sku, "CIN-L"));
    expect(row).toMatchObject({ stockQuantity: 0, stockReserved: 0 });
  });
});
