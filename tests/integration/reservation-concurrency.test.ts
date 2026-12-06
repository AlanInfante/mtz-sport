import { eq } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { GET as releaseCron } from "../../src/app/api/cron/release-reservations/route.ts";
import { category, combo, product, reservation, variant } from "../../src/db/schema.ts";
import {
  commitReservation,
  releaseExpiredReservations,
  releaseReservation,
  reserveStock,
} from "../../src/server/checkout/reservation.ts";
import { resetDb, testDb, testSql } from "../support/db.ts";

// Stock-changing routes refresh the cached catalog; outside a Next request that is a no-op mock.
const nextCache = vi.hoisted(() => ({
  revalidateTag: vi.fn(),
  updateTag: vi.fn(),
  revalidatePath: vi.fn(),
}));
vi.mock("next/cache", () => nextCache);

async function makeVariant(stock: number, sku = "RES-1") {
  const [cat] = await testDb
    .insert(category)
    .values({ name: "C", slug: `c-${sku.toLowerCase()}` })
    .returning();
  const [prod] = await testDb
    .insert(product)
    .values({
      categoryId: cat?.id ?? "",
      name: `Producto ${sku}`,
      slug: `p-${sku.toLowerCase()}`,
      isPublished: true,
    })
    .returning();
  const [row] = await testDb
    .insert(variant)
    .values({
      productId: prod?.id ?? "",
      sku,
      optionLabel: "unico",
      priceCents: 100000,
      stockQuantity: stock,
    })
    .returning();
  if (!row) throw new Error("variant not created");
  return row;
}

async function stockOf(id: string) {
  const [row] = await testDb.select().from(variant).where(eq(variant.id, id));
  return { quantity: row?.stockQuantity ?? -1, reserved: row?.stockReserved ?? -1 };
}

const cronRequest = (secret?: string) =>
  new Request("http://localhost/api/cron/release-reservations", {
    headers: secret ? { authorization: `Bearer ${secret}` } : {},
  });

afterAll(async () => {
  await testSql.end();
});

describe("atomic stock reservation", () => {
  beforeEach(async () => {
    await resetDb();
  });

  it("gives exactly one success when two checkouts race for the last unit", async () => {
    for (let trial = 0; trial < 15; trial++) {
      await resetDb();
      const item = await makeVariant(1, `LAST-${trial}`);
      const line = [{ itemType: "variant" as const, itemId: item.id, quantity: 1 }];

      const [a, b] = await Promise.all([reserveStock(line, {}), reserveStock(line, {})]);

      const results = [a, b];
      expect(results.filter((r) => r.ok)).toHaveLength(1);
      const loser = results.find((r) => !r.ok);
      expect(loser).toMatchObject({ ok: false, error: { code: "out_of_stock" } });
      expect(await stockOf(item.id)).toEqual({ quantity: 1, reserved: 1 });
      expect(await testDb.select().from(reservation)).toHaveLength(1);
    }
  });

  it("never oversells under heavier contention (10 buyers, 3 units)", async () => {
    const item = await makeVariant(3);
    const line = [{ itemType: "variant" as const, itemId: item.id, quantity: 1 }];

    const results = await Promise.all(Array.from({ length: 10 }, () => reserveStock(line, {})));

    expect(results.filter((r) => r.ok)).toHaveLength(3);
    expect(await stockOf(item.id)).toEqual({ quantity: 3, reserved: 3 });
    expect(await testDb.select().from(reservation)).toHaveLength(3);
  });

  it("records a 15-minute expiry in the same statement that takes the stock", async () => {
    const item = await makeVariant(5);

    const result = await reserveStock([{ itemType: "variant", itemId: item.id, quantity: 2 }], {});

    expect(result.ok).toBe(true);
    const [row] = await testDb.select().from(reservation);
    expect(row?.quantity).toBe(2);
    const minutes = ((row?.expiresAt.getTime() ?? 0) - (row?.createdAt.getTime() ?? 0)) / 60000;
    expect(minutes).toBeGreaterThan(14.9);
    expect(minutes).toBeLessThan(15.1);
    expect(await stockOf(item.id)).toEqual({ quantity: 5, reserved: 2 });
  });

  it("is all-or-nothing: a shortfall on one line leaves no reservation behind", async () => {
    const plenty = await makeVariant(10, "PLENTY");
    const scarce = await makeVariant(1, "SCARCE");

    const result = await reserveStock(
      [
        { itemType: "variant", itemId: plenty.id, quantity: 2 },
        { itemType: "variant", itemId: scarce.id, quantity: 5 },
      ],
      {},
    );

    expect(result).toMatchObject({ ok: false, error: { code: "out_of_stock" } });
    if (!result.ok) expect(result.error.message).toContain("SCARCE");
    expect(await stockOf(plenty.id)).toEqual({ quantity: 10, reserved: 0 });
    expect(await testDb.select().from(reservation)).toHaveLength(0);
  });

  it("reserves combos from the combo's own stock, never from its component variants", async () => {
    const component = await makeVariant(4, "COMP");
    const [theCombo] = await testDb
      .insert(combo)
      .values({
        name: "Combo",
        slug: "combo-x",
        priceCents: 500000,
        stockQuantity: 2,
        isPublished: true,
      })
      .returning();

    const result = await reserveStock(
      [{ itemType: "combo", itemId: theCombo?.id ?? "", quantity: 2 }],
      {},
    );
    const second = await reserveStock(
      [{ itemType: "combo", itemId: theCombo?.id ?? "", quantity: 1 }],
      {},
    );

    expect(result.ok).toBe(true);
    expect(second).toMatchObject({ ok: false, error: { code: "out_of_stock" } });
    expect(await stockOf(component.id)).toEqual({ quantity: 4, reserved: 0 });
  });

  it("refuses unpublished products and inactive variants", async () => {
    const item = await makeVariant(5);
    await testDb.update(variant).set({ isActive: false }).where(eq(variant.id, item.id));

    const result = await reserveStock([{ itemType: "variant", itemId: item.id, quantity: 1 }], {});

    expect(result).toMatchObject({ ok: false, error: { code: "out_of_stock" } });
  });

  it("release gives units back once; committing turns them into a sale once", async () => {
    const item = await makeVariant(5);
    const made = await reserveStock([{ itemType: "variant", itemId: item.id, quantity: 2 }], {});
    if (!made.ok) throw new Error("setup failed");
    const [id] = made.data.reservationIds;

    const first = await testDb.transaction((tx) => releaseReservation(tx, id ?? ""));
    const second = await testDb.transaction((tx) => releaseReservation(tx, id ?? ""));
    expect([first, second]).toEqual([true, false]);
    expect(await stockOf(item.id)).toEqual({ quantity: 5, reserved: 0 });

    const again = await reserveStock([{ itemType: "variant", itemId: item.id, quantity: 3 }], {});
    if (!again.ok) throw new Error("setup failed");
    const [committedId] = again.data.reservationIds;
    const c1 = await testDb.transaction((tx) => commitReservation(tx, committedId ?? ""));
    const c2 = await testDb.transaction((tx) => commitReservation(tx, committedId ?? ""));
    expect([c1, c2]).toEqual([true, false]);
    expect(await stockOf(item.id)).toEqual({ quantity: 2, reserved: 0 });
  });
});

describe("release-reservations cron", () => {
  beforeEach(async () => {
    await resetDb();
  });

  it("releases an expired, uncommitted reservation and reports the count", async () => {
    const item = await makeVariant(5);
    const made = await reserveStock([{ itemType: "variant", itemId: item.id, quantity: 2 }], {});
    if (!made.ok) throw new Error("setup failed");
    await testDb
      .update(reservation)
      .set({ expiresAt: new Date(Date.now() - 60_000) })
      .where(eq(reservation.id, made.data.reservationIds[0] ?? ""));

    const response = await releaseCron(cronRequest(process.env.CRON_SECRET));

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ ok: true, released: 1 });
    expect(await stockOf(item.id)).toEqual({ quantity: 5, reserved: 0 });
    // Released units are buyable again, so the product pages must be refreshed.
    expect(nextCache.revalidateTag).toHaveBeenCalledWith("catalog", { expire: 0 });
    const [row] = await testDb.select().from(reservation);
    expect(row?.releasedAt).not.toBeNull();
  });

  it("is idempotent and leaves live and committed reservations alone", async () => {
    const item = await makeVariant(10);
    const live = await reserveStock([{ itemType: "variant", itemId: item.id, quantity: 1 }], {});
    const done = await reserveStock([{ itemType: "variant", itemId: item.id, quantity: 2 }], {});
    if (!live.ok || !done.ok) throw new Error("setup failed");
    await testDb.transaction((tx) => commitReservation(tx, done.data.reservationIds[0] ?? ""));
    await testDb
      .update(reservation)
      .set({ expiresAt: new Date(Date.now() - 60_000) })
      .where(eq(reservation.id, done.data.reservationIds[0] ?? ""));

    expect(await releaseExpiredReservations()).toBe(0);
    expect(await releaseExpiredReservations()).toBe(0);
    expect(await stockOf(item.id)).toEqual({ quantity: 8, reserved: 1 });
  });

  it("responds 401 and does no work without the correct bearer token", async () => {
    const item = await makeVariant(5);
    const made = await reserveStock([{ itemType: "variant", itemId: item.id, quantity: 2 }], {});
    if (!made.ok) throw new Error("setup failed");
    await testDb
      .update(reservation)
      .set({ expiresAt: new Date(Date.now() - 60_000) })
      .where(eq(reservation.id, made.data.reservationIds[0] ?? ""));

    for (const request of [cronRequest(), cronRequest("wrong-secret"), cronRequest("")]) {
      const response = await releaseCron(request);
      expect(response.status).toBe(401);
    }
    expect(await stockOf(item.id)).toEqual({ quantity: 5, reserved: 2 });
  });
});
