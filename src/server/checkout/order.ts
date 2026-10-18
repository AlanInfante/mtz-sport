import { randomBytes } from "node:crypto";
import { and, eq, inArray, isNull } from "drizzle-orm";
import { getDb } from "@/db/client";
import { cartLine, order, orderLine, payment, reservation } from "@/db/schema";
import { fail, ok } from "@/lib/result";
import { type CheckoutData, checkoutInputSchema } from "@/lib/schemas/checkout";
import { findCartByToken, getCartTotals } from "@/server/cart/cart";
import { createPreference } from "./mercadopago.ts";
import { commitReservation, releaseReservation, reserveStock, type Tx } from "./reservation.ts";

// Order placement. The order is a frozen snapshot (names and unit prices copied into order_line)
// built from the cart as the DATABASE sees it right now; nothing price-like is accepted from the
// client. Stock is reserved in the same transaction that creates the order, so an order can never
// exist without its stock held.

const PROVIDER_UNAVAILABLE =
  "No pudimos conectar con Mercado Pago. Probá de nuevo o elegí pagar en efectivo.";

function newPublicToken() {
  return randomBytes(24).toString("base64url");
}

export type PlacedOrder = { orderId: string; publicToken: string };

type Prepared =
  | {
      kind: "ok";
      placed: PlacedOrder;
      cartId: string;
      expiresAt: Date;
      totalCents: number;
      currency: string;
    }
  | { kind: "error"; code: string; message: string };

/** Creates the order, its lines, its payment row and the stock reservations — all or nothing. */
async function createPendingOrder(cartToken: string | null, data: CheckoutData): Promise<Prepared> {
  const theCart = await findCartByToken(cartToken);
  if (!theCart) return { kind: "error", code: "empty_cart", message: "Tu carrito está vacío." };

  const view = await getCartTotals(theCart.id);
  if (view.lines.length === 0) {
    return { kind: "error", code: "empty_cart", message: "Tu carrito está vacío." };
  }
  const blocked = view.lines.find((line) => !line.purchasable);
  if (blocked) {
    return {
      kind: "error",
      code: "cart_changed",
      message: `${blocked.name} ya no está disponible en esa cantidad. Revisá tu carrito.`,
    };
  }

  try {
    return await getDb().transaction(async (tx): Promise<Prepared> => {
      // A shopper who comes back from a failed payment must not keep two holds on the same stock.
      await cancelPendingOrdersForCart(tx, theCart.id);

      const [created] = await tx
        .insert(order)
        .values({
          publicToken: newPublicToken(),
          customerName: data.customerName,
          phone: data.phone,
          email: data.email ?? null,
          fulfillmentMode: data.fulfillmentMode,
          deliveryAddress:
            data.fulfillmentMode === "local_delivery" ? (data.deliveryAddress ?? null) : null,
          paymentMethod: data.paymentMethod,
          status: "pending_payment",
          totalCents: view.totalCents,
          currency: view.currency,
          notes: data.notes ?? null,
        })
        .returning();
      if (!created) throw new Error("failed to create order");

      await tx.insert(orderLine).values(
        view.lines.map((line) => ({
          orderId: created.id,
          itemType: line.itemType,
          itemId: line.itemId,
          nameSnapshot: line.optionLabel ? `${line.name} — ${line.optionLabel}` : line.name,
          unitPriceCents: line.unitPriceCents,
          currency: line.currency,
          quantity: line.quantity,
        })),
      );

      const reserved = await reserveStock(
        view.lines.map((line) => ({
          itemType: line.itemType,
          itemId: line.itemId,
          quantity: line.quantity,
        })),
        { cartId: theCart.id, orderId: created.id },
        tx,
      );
      if (!reserved.ok) throw new ReservationFailed(reserved.error.message);

      await tx.insert(payment).values({
        orderId: created.id,
        provider: data.paymentMethod === "mercadopago" ? "mercadopago" : "cash",
        status: "pending",
        amountCents: view.totalCents,
        currency: view.currency,
      });

      const [firstReservation] = await tx
        .select({ expiresAt: reservation.expiresAt })
        .from(reservation)
        .where(eq(reservation.orderId, created.id))
        .limit(1);

      return {
        kind: "ok",
        placed: { orderId: created.id, publicToken: created.publicToken },
        cartId: theCart.id,
        expiresAt: firstReservation?.expiresAt ?? new Date(Date.now() + 15 * 60_000),
        totalCents: view.totalCents,
        currency: view.currency,
      };
    });
  } catch (error) {
    if (error instanceof ReservationFailed) {
      return { kind: "error", code: "out_of_stock", message: error.message };
    }
    throw error;
  }
}

class ReservationFailed extends Error {}

/** Cancels earlier unpaid Mercado Pago orders that hold stock for this same cart. */
async function cancelPendingOrdersForCart(tx: Tx, cartId: string) {
  const held = await tx
    .select({ orderId: reservation.orderId })
    .from(reservation)
    .innerJoin(order, eq(order.id, reservation.orderId))
    .where(
      and(
        eq(reservation.cartId, cartId),
        isNull(reservation.releasedAt),
        isNull(reservation.committedAt),
        eq(order.status, "pending_payment"),
        eq(order.paymentMethod, "mercadopago"),
      ),
    );
  const ids = [
    ...new Set(held.map((row) => row.orderId).filter((id): id is string => Boolean(id))),
  ];
  for (const id of ids) await cancelOrderInTx(tx, id, "replaced by a newer checkout");
}

/** Cancels an unpaid order and gives its held stock back. Idempotent. */
export async function cancelOrderInTx(tx: Tx, orderId: string, note: string) {
  const open = await tx
    .select({ id: reservation.id })
    .from(reservation)
    .where(
      and(
        eq(reservation.orderId, orderId),
        isNull(reservation.releasedAt),
        isNull(reservation.committedAt),
      ),
    );
  for (const row of open) await releaseReservation(tx, row.id);

  await tx
    .update(order)
    .set({ status: "cancelled", notes: note, updatedAt: new Date() })
    .where(and(eq(order.id, orderId), eq(order.status, "pending_payment")));
  await tx
    .update(payment)
    .set({ status: "cancelled", updatedAt: new Date() })
    .where(and(eq(payment.orderId, orderId), inArray(payment.status, ["pending"])));
}

export async function abortPendingOrder(orderId: string, note: string) {
  await getDb().transaction((tx) => cancelOrderInTx(tx, orderId, note));
}

/**
 * Starts a checkout. For Mercado Pago it returns the hosted-checkout URL to send the buyer to; if
 * Mercado Pago cannot be reached the order is cancelled and its stock released, so the shopper can
 * retry or pay cash with nothing left dangling.
 */
export async function placeOrder(input: unknown) {
  const raw = (input ?? {}) as { cartToken?: string | null } & Record<string, unknown>;
  const parsed = checkoutInputSchema.safeParse(raw);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    return fail("validation", first?.message ?? "Revisá los datos del pedido.");
  }
  const data = parsed.data;

  const prepared = await createPendingOrder(raw.cartToken ?? null, data);
  if (prepared.kind === "error") return fail(prepared.code, prepared.message);

  if (data.paymentMethod === "mercadopago") {
    try {
      const lines = await getDb()
        .select()
        .from(orderLine)
        .where(eq(orderLine.orderId, prepared.placed.orderId));
      const preference = await createPreference({
        orderId: prepared.placed.orderId,
        publicToken: prepared.placed.publicToken,
        items: lines.map((line) => ({
          id: line.itemId,
          title: line.nameSnapshot,
          quantity: line.quantity,
          unitPriceCents: line.unitPriceCents,
          currency: line.currency,
        })),
        payer: { name: data.customerName, email: data.email, phone: data.phone },
        expiresAt: prepared.expiresAt,
      });
      await getDb()
        .update(payment)
        .set({ providerPreferenceId: preference.preferenceId, updatedAt: new Date() })
        .where(eq(payment.orderId, prepared.placed.orderId));
      return ok({
        redirectUrl: preference.initPoint,
        orderId: prepared.placed.orderId,
        publicToken: prepared.placed.publicToken,
      });
    } catch {
      await abortPendingOrder(
        prepared.placed.orderId,
        "Mercado Pago preference could not be created",
      );
      return fail("payment_provider_unavailable", PROVIDER_UNAVAILABLE);
    }
  }

  // Cash: there is no online payment moment to anchor the hold to, so the stock is committed right
  // away. The order stays pending_payment at the full list price (no automatic discount — any cash
  // discount is a manual WhatsApp conversation) until the operator marks it paid.
  await getDb().transaction(async (tx) => {
    const open = await tx
      .select({ id: reservation.id })
      .from(reservation)
      .where(
        and(
          eq(reservation.orderId, prepared.placed.orderId),
          isNull(reservation.releasedAt),
          isNull(reservation.committedAt),
        ),
      );
    for (const row of open) await commitReservation(tx, row.id);
    await tx.delete(cartLine).where(eq(cartLine.cartId, prepared.cartId));
  });
  return ok({
    redirectUrl: `/checkout/exito?token=${prepared.placed.publicToken}`,
    orderId: prepared.placed.orderId,
    publicToken: prepared.placed.publicToken,
  });
}

export async function getOrderByPublicToken(token: string) {
  const [found] = await getDb().select().from(order).where(eq(order.publicToken, token)).limit(1);
  if (!found) return null;
  const lines = await getDb().select().from(orderLine).where(eq(orderLine.orderId, found.id));
  return { order: found, lines };
}
