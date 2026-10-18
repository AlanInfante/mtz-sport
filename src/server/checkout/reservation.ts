import { and, eq, isNull, lt, sql } from "drizzle-orm";
import { getDb } from "@/db/client";
import { combo, product, reservation, variant } from "@/db/schema";
import { fail, ok, type Result } from "@/lib/result";

// Stock reservation. Overselling is prevented by ONE conditional statement per line that checks
// availability, increments stock_reserved and records the reservation (with its 15-minute expiry)
// together — never a SELECT followed by a separate UPDATE, which two concurrent checkouts could
// both pass. Reservations are all-or-nothing per checkout (one transaction, held only for these
// DB statements — never while waiting on Mercado Pago).

export const RESERVATION_TTL_MINUTES = 15;

export type ReservationLine = {
  itemType: "variant" | "combo";
  itemId: string;
  quantity: number;
};

export type ReservationContext = {
  cartId?: string | null;
  orderId?: string | null;
};

type Db = ReturnType<typeof getDb>;
export type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

async function reserveOne(tx: Tx, line: ReservationLine, ctx: ReservationContext) {
  const cartId = ctx.cartId ?? null;
  const orderId = ctx.orderId ?? null;
  const interval = sql.raw(`interval '${RESERVATION_TTL_MINUTES} minutes'`);

  const rows =
    line.itemType === "variant"
      ? await tx.execute(sql`
          with held as (
            update variant v
               set stock_reserved = v.stock_reserved + ${line.quantity}, updated_at = now()
             where v.id = ${line.itemId}
               and v.is_active
               and v.stock_quantity - v.stock_reserved >= ${line.quantity}
               and exists (
                 select 1 from product p
                  where p.id = v.product_id and p.is_published and p.deleted_at is null)
            returning v.id
          )
          insert into reservation (cart_id, order_id, variant_id, quantity, expires_at)
          select ${cartId}::uuid, ${orderId}::uuid, held.id, ${line.quantity}, now() + ${interval}
            from held
          returning id`)
      : await tx.execute(sql`
          with held as (
            update combo c
               set stock_reserved = c.stock_reserved + ${line.quantity}, updated_at = now()
             where c.id = ${line.itemId}
               and c.is_published
               and c.deleted_at is null
               and c.stock_quantity - c.stock_reserved >= ${line.quantity}
            returning c.id
          )
          insert into reservation (cart_id, order_id, combo_id, quantity, expires_at)
          select ${cartId}::uuid, ${orderId}::uuid, held.id, ${line.quantity}, now() + ${interval}
            from held
          returning id`);

  const row = rows[0] as { id?: string } | undefined;
  return row?.id ?? null;
}

async function describeShortfall(tx: Tx, line: ReservationLine): Promise<string> {
  if (line.itemType === "variant") {
    const [row] = await tx
      .select({ name: product.name, label: variant.optionLabel })
      .from(variant)
      .innerJoin(product, eq(product.id, variant.productId))
      .where(eq(variant.id, line.itemId));
    return row ? `${row.name} (${row.label})` : "uno de los productos";
  }
  const [row] = await tx.select({ name: combo.name }).from(combo).where(eq(combo.id, line.itemId));
  return row?.name ?? "uno de los combos";
}

class OutOfStock extends Error {
  constructor(readonly what: string) {
    super("out_of_stock");
  }
}

/**
 * Reserves every line or none. Pass `tx` to make the reservations part of a larger transaction
 * (order creation); otherwise a short transaction of its own is used.
 */
export async function reserveStock(
  lines: ReservationLine[],
  ctx: ReservationContext,
  tx?: Tx,
): Promise<Result<{ reservationIds: string[] }>> {
  const run = async (executor: Tx) => {
    const ids: string[] = [];
    for (const line of lines) {
      const id = await reserveOne(executor, line, ctx);
      if (!id) throw new OutOfStock(await describeShortfall(executor, line));
      ids.push(id);
    }
    return ids;
  };

  try {
    const ids = tx ? await run(tx) : await getDb().transaction(run);
    return ok({ reservationIds: ids });
  } catch (error) {
    if (error instanceof OutOfStock) {
      return fail("out_of_stock", `No hay stock suficiente de ${error.what}.`);
    }
    throw error;
  }
}

/**
 * Gives a reservation's units back (expired, payment failed, order cancelled). Safe to call twice:
 * only a reservation that is neither released nor committed is touched. Returns whether it acted.
 */
export async function releaseReservation(tx: Tx, reservationId: string): Promise<boolean> {
  const [released] = await tx
    .update(reservation)
    .set({ releasedAt: new Date() })
    .where(
      and(
        eq(reservation.id, reservationId),
        isNull(reservation.releasedAt),
        isNull(reservation.committedAt),
      ),
    )
    .returning({
      variantId: reservation.variantId,
      comboId: reservation.comboId,
      quantity: reservation.quantity,
    });
  if (!released) return false;

  if (released.variantId) {
    await tx
      .update(variant)
      .set({
        stockReserved: sql`${variant.stockReserved} - ${released.quantity}`,
        updatedAt: new Date(),
      })
      .where(eq(variant.id, released.variantId));
  } else if (released.comboId) {
    await tx
      .update(combo)
      .set({
        stockReserved: sql`${combo.stockReserved} - ${released.quantity}`,
        updatedAt: new Date(),
      })
      .where(eq(combo.id, released.comboId));
  }
  return true;
}

/**
 * Turns a held reservation into a real sale: the units leave both stock_reserved and
 * stock_quantity. Safe to call twice. Returns whether it acted.
 */
export async function commitReservation(tx: Tx, reservationId: string): Promise<boolean> {
  const [committed] = await tx
    .update(reservation)
    .set({ committedAt: new Date() })
    .where(
      and(
        eq(reservation.id, reservationId),
        isNull(reservation.releasedAt),
        isNull(reservation.committedAt),
      ),
    )
    .returning({
      variantId: reservation.variantId,
      comboId: reservation.comboId,
      quantity: reservation.quantity,
    });
  if (!committed) return false;

  if (committed.variantId) {
    await tx
      .update(variant)
      .set({
        stockQuantity: sql`${variant.stockQuantity} - ${committed.quantity}`,
        stockReserved: sql`${variant.stockReserved} - ${committed.quantity}`,
        updatedAt: new Date(),
      })
      .where(eq(variant.id, committed.variantId));
  } else if (committed.comboId) {
    await tx
      .update(combo)
      .set({
        stockQuantity: sql`${combo.stockQuantity} - ${committed.quantity}`,
        stockReserved: sql`${combo.stockReserved} - ${committed.quantity}`,
        updatedAt: new Date(),
      })
      .where(eq(combo.id, committed.comboId));
  }
  return true;
}

/** Releases every reservation that expired without being committed. Idempotent. */
export async function releaseExpiredReservations(batchSize = 200): Promise<number> {
  return getDb().transaction(async (tx) => {
    const expired = await tx
      .select({ id: reservation.id })
      .from(reservation)
      .where(
        and(
          lt(reservation.expiresAt, new Date()),
          isNull(reservation.releasedAt),
          isNull(reservation.committedAt),
        ),
      )
      .limit(batchSize)
      .for("update", { skipLocked: true });

    let released = 0;
    for (const row of expired) {
      if (await releaseReservation(tx, row.id)) released += 1;
    }
    return released;
  });
}
