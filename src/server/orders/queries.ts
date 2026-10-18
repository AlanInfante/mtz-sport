import { and, count, desc, eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import { auditLog, order, orderLine, payment, reservation } from "@/db/schema";
import { isOrderStatus, ORDERS_PAGE_SIZE, type OrderStatus } from "@/lib/order-status";
import { requireAdmin } from "@/server/auth/guard";

/** One page of orders, newest first, optionally filtered by status (offset pagination). */
export async function listOrdersForAdmin(input: { status?: string | null; page?: number }) {
  await requireAdmin();
  const status: OrderStatus | undefined =
    input.status && isOrderStatus(input.status) ? input.status : undefined;
  const filter = status ? eq(order.status, status) : undefined;
  const db = getDb();

  const [totalRow] = await db.select({ total: count() }).from(order).where(filter);
  const total = totalRow?.total ?? 0;
  const pageCount = Math.max(1, Math.ceil(total / ORDERS_PAGE_SIZE));
  const page = Math.min(Math.max(1, Math.trunc(input.page ?? 1) || 1), pageCount);

  const orders = await db
    .select({
      id: order.id,
      customerName: order.customerName,
      phone: order.phone,
      status: order.status,
      fulfillmentMode: order.fulfillmentMode,
      paymentMethod: order.paymentMethod,
      totalCents: order.totalCents,
      currency: order.currency,
      createdAt: order.createdAt,
    })
    .from(order)
    .where(filter)
    .orderBy(desc(order.createdAt), desc(order.id))
    .limit(ORDERS_PAGE_SIZE)
    .offset((page - 1) * ORDERS_PAGE_SIZE);

  return { orders, page, pageCount, total, pageSize: ORDERS_PAGE_SIZE, status: status ?? null };
}

export async function getOrderForAdmin(id: string) {
  await requireAdmin();
  const db = getDb();
  const [found] = await db.select().from(order).where(eq(order.id, id)).limit(1);
  if (!found) return null;

  const [lines, payments, reservations, history] = await Promise.all([
    db.select().from(orderLine).where(eq(orderLine.orderId, id)),
    db.select().from(payment).where(eq(payment.orderId, id)),
    db.select().from(reservation).where(eq(reservation.orderId, id)),
    db
      .select()
      .from(auditLog)
      .where(and(eq(auditLog.targetType, "order"), eq(auditLog.targetId, id)))
      .orderBy(desc(auditLog.createdAt)),
  ]);

  return {
    order: found,
    lines,
    payments,
    history,
    // True when stock was already taken off the shelf for this order (cash orders, paid orders).
    hasCommittedStock: reservations.some((row) => row.committedAt && !row.releasedAt),
  };
}

export type AdminOrderDetail = NonNullable<Awaited<ReturnType<typeof getOrderForAdmin>>>;
