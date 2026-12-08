import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { cart, cartLine, combo, product, variant } from "../../src/db/schema.ts";
import { seedDatabase } from "../../src/db/seed.ts";
import {
  addToCart,
  getCartTotals,
  getCartViewByToken,
  removeCartLine,
  updateCartLine,
} from "../../src/server/cart/cart.ts";
import { resetDb, testDb, testSql } from "../support/db.ts";

async function variantBySku(sku: string) {
  const [row] = await testDb.select().from(variant).where(eq(variant.sku, sku));
  if (!row) throw new Error(`missing variant ${sku}`);
  return row;
}

async function cartIdOf(token: string) {
  const [row] = await testDb.select().from(cart).where(eq(cart.sessionToken, token));
  if (!row) throw new Error("missing cart");
  return row.id;
}

describe("server-authoritative cart", () => {
  beforeAll(async () => {
    await resetDb();
  });

  beforeEach(async () => {
    await resetDb();
    await seedDatabase(testDb);
  });

  afterAll(async () => {
    await testSql.end();
  });

  it("creates a cart and a line, returning a total recalculated from the database", async () => {
    const creatina = await variantBySku("CRE-MONO-300"); // $28.900

    const result = await addToCart({
      cartToken: null,
      itemType: "variant",
      itemId: creatina.id,
      quantity: 2,
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.itemCount).toBe(2);
    expect(result.data.totalCents).toBe(2 * 2890000);
    const view = await getCartTotals(await cartIdOf(result.data.cartToken));
    expect(view.lines).toHaveLength(1);
    expect(view.lines[0]).toMatchObject({
      name: "Creatina Monohidrato Star Nutrition",
      optionLabel: "300g - Sin sabor",
      unitPriceCents: 2890000,
      quantity: 2,
      lineTotalCents: 5780000,
      purchasable: true,
    });
  });

  it("ignores a tampered unit price supplied by the client", async () => {
    const creatina = await variantBySku("CRE-MONO-300");

    const result = await addToCart({
      cartToken: null,
      itemType: "variant",
      itemId: creatina.id,
      quantity: 1,
      unitPrice: 1,
      unitPriceCents: 1,
      priceCents: 1,
      total: 1,
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.totalCents).toBe(2890000);
  });

  it("reflects a price change made after the item was added", async () => {
    const creatina = await variantBySku("CRE-MONO-300");
    const added = await addToCart({
      cartToken: null,
      itemType: "variant",
      itemId: creatina.id,
      quantity: 1,
    });
    if (!added.ok) throw new Error("setup failed");

    await testDb.update(variant).set({ priceCents: 3100000 }).where(eq(variant.id, creatina.id));

    const view = await getCartViewByToken(added.data.cartToken);
    expect(view.totalCents).toBe(3100000);
  });

  it("creates a new cart when the token is missing, unknown or expired", async () => {
    const creatina = await variantBySku("CRE-MONO-300");
    const input = { itemType: "variant" as const, itemId: creatina.id, quantity: 1 };

    const first = await addToCart({ ...input, cartToken: null });
    const unknown = await addToCart({ ...input, cartToken: "no-such-token" });
    if (!first.ok || !unknown.ok) throw new Error("setup failed");
    expect(unknown.data.cartToken).not.toBe(first.data.cartToken);

    await testDb
      .update(cart)
      .set({ expiresAt: new Date(Date.now() - 1000) })
      .where(eq(cart.sessionToken, first.data.cartToken));
    const afterExpiry = await addToCart({ ...input, cartToken: first.data.cartToken });
    if (!afterExpiry.ok) throw new Error("expired token must not fail");
    expect(afterExpiry.data.cartToken).not.toBe(first.data.cartToken);
    expect(afterExpiry.data.itemCount).toBe(1);
  });

  it("adds to the existing line instead of duplicating it, and works for combos", async () => {
    const shaker = await variantBySku("SHK-600-NEG");
    const [comboRow] = await testDb.select().from(combo).where(eq(combo.slug, "combo-fuerza"));

    const first = await addToCart({
      cartToken: null,
      itemType: "variant",
      itemId: shaker.id,
      quantity: 1,
    });
    if (!first.ok) throw new Error("setup failed");
    const second = await addToCart({
      cartToken: first.data.cartToken,
      itemType: "variant",
      itemId: shaker.id,
      quantity: 2,
    });
    const third = await addToCart({
      cartToken: first.data.cartToken,
      itemType: "combo",
      itemId: comboRow?.id,
      quantity: 1,
    });

    expect(second.ok && second.data.itemCount).toBe(3);
    expect(third.ok && third.data.itemCount).toBe(4);
    const cartId = await cartIdOf(first.data.cartToken);
    expect(await testDb.select().from(cartLine).where(eq(cartLine.cartId, cartId))).toHaveLength(2);
    expect(third.ok && third.data.totalCents).toBe(3 * 890000 + 8490000);
  });

  it("rejects more units than are available, counting what is already in the cart", async () => {
    const cinturon = await variantBySku("CIN-M"); // stock 6
    const ok1 = await addToCart({
      cartToken: null,
      itemType: "variant",
      itemId: cinturon.id,
      quantity: 5,
    });
    if (!ok1.ok) throw new Error("setup failed");

    const tooMany = await addToCart({
      cartToken: ok1.data.cartToken,
      itemType: "variant",
      itemId: cinturon.id,
      quantity: 2,
    });

    expect(tooMany).toMatchObject({ ok: false, error: { code: "insufficient_stock" } });
    if (!tooMany.ok) expect(tooMany.error.message).toContain("Solo podés sumar 1 unidad más");
  });

  it("does not count reserved units as available", async () => {
    const cinturon = await variantBySku("CIN-L");
    await testDb
      .update(variant)
      .set({ stockQuantity: 6, stockReserved: 6 })
      .where(eq(variant.id, cinturon.id));

    const result = await addToCart({
      cartToken: null,
      itemType: "variant",
      itemId: cinturon.id,
      quantity: 1,
    });

    expect(result).toMatchObject({ ok: false, error: { code: "insufficient_stock" } });
  });

  it("refuses unpublished, soft-deleted, unknown and malformed items", async () => {
    const shaker = await variantBySku("SHK-600-NEG");
    const input = { cartToken: null, itemType: "variant" as const, quantity: 1 };

    await testDb
      .update(product)
      .set({ isPublished: false })
      .where(eq(product.id, shaker.productId));
    expect(await addToCart({ ...input, itemId: shaker.id })).toMatchObject({
      ok: false,
      error: { code: "not_available" },
    });
    expect(
      await addToCart({ ...input, itemId: "55555555-5555-4555-8555-555555555555" }),
    ).toMatchObject({ ok: false, error: { code: "not_found" } });
    expect(await addToCart({ ...input, itemId: "not-a-uuid" })).toMatchObject({
      ok: false,
      error: { code: "validation" },
    });
    for (const quantity of [0, -1, 1.5, 1000]) {
      expect(await addToCart({ ...input, itemId: shaker.id, quantity })).toMatchObject({
        ok: false,
        error: { code: "validation" },
      });
    }
  });

  it("updates a quantity, removes lines, and falls back to the empty cart", async () => {
    const shaker = await variantBySku("SHK-600-NEG");
    const added = await addToCart({
      cartToken: null,
      itemType: "variant",
      itemId: shaker.id,
      quantity: 1,
    });
    if (!added.ok) throw new Error("setup failed");
    const cartId = await cartIdOf(added.data.cartToken);
    const [line] = await testDb.select().from(cartLine).where(eq(cartLine.cartId, cartId));

    const updated = await updateCartLine({
      cartToken: added.data.cartToken,
      lineId: line?.id,
      quantity: 4,
    });
    expect(updated.ok && updated.data.totalCents).toBe(4 * 890000);

    const removed = await removeCartLine({ cartToken: added.data.cartToken, lineId: line?.id });
    expect(removed).toMatchObject({ ok: true, data: { itemCount: 0, totalCents: 0 } });
    const view = await getCartViewByToken(added.data.cartToken);
    expect(view.lines).toHaveLength(0);
    expect(view.totalCents).toBe(0);
  });

  it("never lets one cart change another cart's line", async () => {
    const shaker = await variantBySku("SHK-600-NEG");
    const mine = await addToCart({
      cartToken: null,
      itemType: "variant",
      itemId: shaker.id,
      quantity: 1,
    });
    const theirs = await addToCart({
      cartToken: null,
      itemType: "variant",
      itemId: shaker.id,
      quantity: 1,
    });
    if (!mine.ok || !theirs.ok) throw new Error("setup failed");
    const [theirLine] = await testDb
      .select()
      .from(cartLine)
      .where(eq(cartLine.cartId, await cartIdOf(theirs.data.cartToken)));

    const hijack = await updateCartLine({
      cartToken: mine.data.cartToken,
      lineId: theirLine?.id,
      quantity: 9,
    });
    await removeCartLine({ cartToken: mine.data.cartToken, lineId: theirLine?.id });

    expect(hijack).toMatchObject({ ok: false, error: { code: "not_found" } });
    const [after] = await testDb
      .select()
      .from(cartLine)
      .where(eq(cartLine.id, theirLine?.id ?? ""));
    expect(after?.quantity).toBe(1);
  });

  it("flags lines that stopped being sellable and leaves them out of the total", async () => {
    const shaker = await variantBySku("SHK-600-NEG");
    const added = await addToCart({
      cartToken: null,
      itemType: "variant",
      itemId: shaker.id,
      quantity: 2,
    });
    if (!added.ok) throw new Error("setup failed");

    await testDb.update(variant).set({ isActive: false }).where(eq(variant.id, shaker.id));
    const view = await getCartViewByToken(added.data.cartToken);

    expect(view.lines[0]?.purchasable).toBe(false);
    expect(view.totalCents).toBe(0);
    expect(view.itemCount).toBe(2);
  });
});
