"use server";

import { and, eq, isNotNull, isNull, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getDb } from "@/db/client";
import { combo, order, payment, reservation, variant } from "@/db/schema";
import {
  canTransition,
  isOrderStatus,
  ORDER_STATUS_LABEL,
  type OrderStatus,
} from "@/lib/order-status";
import { fail, ok } from "@/lib/result";
import { writeAuditLog } from "@/server/audit/log";
import { withAdmin } from "@/server/auth/guard";
import { invalidateCatalog } from "@/server/catalog/cache";
import { releaseReservation, type Tx } from "@/server/checkout/reservation";

// Admin order fulfilment. Every change runs behind requireAdmin(), is validated against the
// explicit state machine in src/lib/order-status.ts, and is recorded in audit_log in the same
// transaction as the change itself.

const idSchema = z.uuid();

/** Puts units that already left stock for this order back on the shelf (once per reservation). */
async function restockCommitted(tx: Tx, orderId: string): Promise<number> {
  const committed = await tx
    .select()
    .from(reservation)
    .where(
      and(
        eq(reservation.orderId, orderId),
        isNotNull(reservation.committedAt),
        isNull(reservation.releasedAt),
      ),
    );

  let units = 0;
  for (const row of committed) {
    // releasedAt on an already-committed reservation means "returned to stock": it is what stops a
    // second cancel (or a second click) from restocking the same units twice.
    const [marked] = await tx
      .update(reservation)
      .set({ releasedAt: new Date() })
      .where(and(eq(reservation.id, row.id), isNull(reservation.releasedAt)))
      .returning({ id: reservation.id });
    if (!marked) continue;

    if (row.variantId) {
      await tx
        .update(variant)
        .set({
          stockQuantity: sql`${variant.stockQuantity} + ${row.quantity}`,
          updatedAt: new Date(),
        })
        .where(eq(variant.id, row.variantId));
    } else if (row.comboId) {
      await tx
        .update(combo)
        .set({
          stockQuantity: sql`${combo.stockQuantity} + ${row.quantity}`,
          updatedAt: new Date(),
        })
        .where(eq(combo.id, row.comboId));
    }
    units += row.quantity;
  }
  return units;
}

export type StatusChangeOptions = {
  /** When cancelling an order whose stock was already deducted: give those units back. */
  restock?: boolean;
};

export async function changeOrderStatus(
  orderId: string,
  nextStatus: string,
  options: StatusChangeOptions = {},
) {
  return withAdmin("orders.changeOrderStatus", async (admin) => {
    const parsedId = idSchema.safeParse(orderId);
    if (!parsedId.success) return fail("validation", "Pedido inválido");
    if (!isOrderStatus(nextStatus)) return fail("validation", "Estado inválido");
    const target: OrderStatus = nextStatus;

    const outcome = await getDb().transaction(async (tx) => {
      const [current] = await tx
        .select()
        .from(order)
        .where(eq(order.id, parsedId.data))
        .for("update");
      if (!current) return { kind: "not_found" as const };

      const from = isOrderStatus(current.status) ? current.status : "pending_payment";
      const mode = current.fulfillmentMode === "local_delivery" ? "local_delivery" : "pickup";
      if (!canTransition(from, target, mode)) {
        return { kind: "invalid" as const, from };
      }
      // Online payments are confirmed by the verified webhook, never by a click; cash orders go
      // through markCashOrderPaid(), which records its own audit entry.
      if (from === "pending_payment" && target === "paid") {
        return { kind: "use_mark_paid" as const };
      }

      let released = 0;
      let restocked = 0;
      if (target === "cancelled") {
        const open = await tx
          .select({ id: reservation.id })
          .from(reservation)
          .where(
            and(
              eq(reservation.orderId, current.id),
              isNull(reservation.releasedAt),
              isNull(reservation.committedAt),
            ),
          );
        for (const row of open) {
          if (await releaseReservation(tx, row.id)) released += 1;
        }
        if (options.restock) restocked = await restockCommitted(tx, current.id);
        await tx
          .update(payment)
          .set({ status: "cancelled", updatedAt: new Date() })
          .where(and(eq(payment.orderId, current.id), eq(payment.status, "pending")));
      }

      await tx
        .update(order)
        .set({ status: target, updatedAt: new Date() })
        .where(eq(order.id, current.id));
      await writeAuditLog(
        {
          actorId: admin.id,
          action: "order.status_changed",
          targetType: "order",
          targetId: current.id,
          metadata: { from, to: target, releasedReservations: released, restockedUnits: restocked },
        },
        tx,
      );
      return { kind: "ok" as const, from };
    });

    switch (outcome.kind) {
      case "not_found":
        return fail("not_found", "El pedido no existe.");
      case "invalid":
        return fail(
          "invalid_transition",
          `No se puede pasar un pedido de "${ORDER_STATUS_LABEL[outcome.from]}" a "${ORDER_STATUS_LABEL[target]}". Solo se avanza un paso por vez.`,
        );
      case "use_mark_paid":
        return fail(
          "use_mark_paid",
          'Los pagos online se confirman solos desde Mercado Pago. Para un pedido en efectivo usá "Marcar pagado".',
        );
      case "ok":
        if (options.restock) invalidateCatalog();
        revalidatePath("/admin/pedidos");
        revalidatePath(`/admin/pedidos/${parsedId.data}`);
        return ok({ from: outcome.from, to: target });
    }
  });
}

/**
 * Confirms that a cash order was actually paid (the buyer handed over the money). Only cash orders
 * qualify: online payments are confirmed by the verified Mercado Pago webhook, never by a click.
 */
export async function markCashOrderPaid(orderId: string) {
  return withAdmin("orders.markCashOrderPaid", async (admin) => {
    const parsedId = idSchema.safeParse(orderId);
    if (!parsedId.success) return fail("validation", "Pedido inválido");

    const outcome = await getDb().transaction(async (tx) => {
      const [current] = await tx
        .select()
        .from(order)
        .where(eq(order.id, parsedId.data))
        .for("update");
      if (!current) return { kind: "not_found" as const };
      if (current.paymentMethod !== "cash") return { kind: "not_cash" as const };
      if (current.status !== "pending_payment") {
        return { kind: "not_pending" as const, status: current.status };
      }

      await tx
        .update(order)
        .set({ status: "paid", updatedAt: new Date() })
        .where(eq(order.id, current.id));
      await tx
        .update(payment)
        .set({ status: "cash_received", updatedAt: new Date() })
        .where(and(eq(payment.orderId, current.id), eq(payment.provider, "cash")));
      await writeAuditLog(
        {
          actorId: admin.id,
          action: "order.marked_paid_cash",
          targetType: "order",
          targetId: current.id,
          metadata: { previousStatus: current.status, totalCents: current.totalCents },
        },
        tx,
      );
      return { kind: "ok" as const };
    });

    switch (outcome.kind) {
      case "not_found":
        return fail("not_found", "El pedido no existe.");
      case "not_cash":
        return fail("not_cash", "Solo los pedidos en efectivo se marcan como pagados a mano.");
      case "not_pending":
        return fail("not_pending", "Este pedido ya no está pendiente de pago.");
      case "ok":
        revalidatePath("/admin/pedidos");
        revalidatePath(`/admin/pedidos/${parsedId.data}`);
        return ok({ status: "paid" as const });
    }
  });
}
