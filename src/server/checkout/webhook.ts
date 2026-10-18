import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db/client";
import { cartLine, order, payment, paymentEvent, reservation } from "@/db/schema";
import { fetchPayment, type MercadoPagoPayment } from "./mercadopago.ts";
import { cancelOrderInTx } from "./order.ts";
import { commitReservation, reserveStock, type Tx } from "./reservation.ts";

// Mercado Pago webhook processing. The payload is only a *hint* that something happened to a
// payment: the truth (status, amount, which order) is always fetched from the Mercado Pago API by
// payment id. Idempotency is the unique (provider, provider_event_id) row in payment_event.

const PROVIDER = "mercadopago";

const notificationSchema = z.object({
  id: z.union([z.string(), z.number()]).transform(String),
  type: z.string().optional(),
  action: z.string().optional(),
  data: z.object({ id: z.union([z.string(), z.number()]).transform(String) }).optional(),
});

export type NotificationOutcome = "processed" | "duplicate" | "ignored";

export async function handleMercadoPagoNotification(
  payload: unknown,
): Promise<NotificationOutcome> {
  const parsed = notificationSchema.safeParse(payload);
  if (!parsed.success) throw new InvalidNotification();
  const notification = parsed.data;
  const db = getDb();

  // Idempotency ledger first: a duplicate delivery of an already-processed event does nothing.
  const [inserted] = await db
    .insert(paymentEvent)
    .values({
      provider: PROVIDER,
      providerEventId: notification.id,
      eventType: notification.action ?? notification.type ?? null,
      rawPayload: payload as object,
    })
    .onConflictDoNothing({ target: [paymentEvent.provider, paymentEvent.providerEventId] })
    .returning({ id: paymentEvent.id });

  let eventRowId = inserted?.id;
  if (!eventRowId) {
    const [existing] = await db
      .select({ id: paymentEvent.id, processedAt: paymentEvent.processedAt })
      .from(paymentEvent)
      .where(
        and(eq(paymentEvent.provider, PROVIDER), eq(paymentEvent.providerEventId, notification.id)),
      );
    if (!existing) throw new Error("payment_event vanished after a conflict");
    if (existing.processedAt) return "duplicate";
    // Seen before but never finished (a crash or a Mercado Pago outage): process it now.
    eventRowId = existing.id;
  }

  if (notification.type !== "payment" || !notification.data) {
    await markProcessed(eventRowId, null);
    return "ignored";
  }

  const remote = await fetchPayment(notification.data.id);
  await applyPayment(eventRowId, remote);
  return "processed";
}

export class InvalidNotification extends Error {
  constructor() {
    super("invalid_notification");
  }
}

async function markProcessed(eventId: string, paymentId: string | null, tx?: Tx) {
  const executor = tx ?? getDb();
  await executor
    .update(paymentEvent)
    .set({ processedAt: new Date(), ...(paymentId ? { paymentId } : {}) })
    .where(eq(paymentEvent.id, eventId));
}

function appendNote(existing: string | null, message: string): string {
  return existing ? `${existing}\n${message}` : message;
}

async function applyPayment(eventId: string, remote: MercadoPagoPayment) {
  const orderId = z.uuid().safeParse(remote.externalReference);

  await getDb().transaction(async (tx) => {
    if (!orderId.success) {
      await markProcessed(eventId, null, tx);
      return;
    }

    // Serialise everything that touches this order (several notifications can race).
    const [theOrder] = await tx
      .select()
      .from(order)
      .where(eq(order.id, orderId.data))
      .for("update");
    if (!theOrder) {
      await markProcessed(eventId, null, tx);
      return;
    }
    const [thePayment] = await tx
      .select()
      .from(payment)
      .where(and(eq(payment.orderId, theOrder.id), eq(payment.provider, PROVIDER)));
    if (!thePayment) {
      await markProcessed(eventId, null, tx);
      return;
    }

    // What Mercado Pago says now is the truth we store.
    await tx
      .update(payment)
      .set({
        providerPaymentId: remote.id,
        status: remote.status,
        amountCents: remote.amountCents,
        currency: remote.currency,
        updatedAt: new Date(),
      })
      .where(eq(payment.id, thePayment.id));

    if (remote.status === "approved") {
      await settleApprovedPayment(tx, theOrder, remote);
    } else if (remote.status === "cancelled" || remote.status === "expired") {
      await cancelOrderInTx(tx, theOrder.id, `Mercado Pago payment ${remote.status}`);
    }
    // pending / in_process / rejected: keep the order and its held stock; a retry on Mercado
    // Pago's page can still succeed, and the reservation TTL releases the stock otherwise.

    await markProcessed(eventId, thePayment.id, tx);
  });
}

async function settleApprovedPayment(
  tx: Tx,
  theOrder: typeof order.$inferSelect,
  remote: MercadoPagoPayment,
) {
  if (theOrder.status !== "pending_payment" && theOrder.status !== "cancelled") return; // already settled

  if (remote.amountCents !== theOrder.totalCents || remote.currency !== theOrder.currency) {
    await tx
      .update(order)
      .set({
        notes: appendNote(
          theOrder.notes,
          `REVISAR: Mercado Pago aprobó ${remote.amountCents} ${remote.currency} pero el pedido es ${theOrder.totalCents} ${theOrder.currency}.`,
        ),
        updatedAt: new Date(),
      })
      .where(eq(order.id, theOrder.id));
    return;
  }

  const held = await tx.select().from(reservation).where(eq(reservation.orderId, theOrder.id));
  const cartIds = new Set<string>();
  let oversold = false;

  for (const row of held) {
    if (row.cartId) cartIds.add(row.cartId);
    if (row.committedAt) continue;

    if (!row.releasedAt) {
      await commitReservation(tx, row.id);
      continue;
    }

    // The hold expired (and was released) before the payment landed: try to take the stock again.
    const retaken = await reserveStock(
      [
        {
          itemType: row.variantId ? "variant" : "combo",
          itemId: (row.variantId ?? row.comboId) as string,
          quantity: row.quantity,
        },
      ],
      { cartId: row.cartId, orderId: theOrder.id },
      tx,
    );
    if (retaken.ok) {
      for (const id of retaken.data.reservationIds) await commitReservation(tx, id);
    } else {
      oversold = true;
    }
  }

  await tx
    .update(order)
    .set({
      status: "paid",
      notes: oversold
        ? appendNote(
            theOrder.notes,
            "PAGADO SIN STOCK: el pago se acreditó después de que venciera la reserva y ya no hay stock. Contactar al cliente o reembolsar.",
          )
        : theOrder.notes,
      updatedAt: new Date(),
    })
    .where(eq(order.id, theOrder.id));

  for (const cartId of cartIds) {
    await tx.delete(cartLine).where(eq(cartLine.cartId, cartId));
  }
}
