import { eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import { order, orderLine } from "@/db/schema";
import { formatMoney } from "@/lib/money";
import {
  FULFILLMENT_LABEL,
  isOrderStatus,
  ORDER_STATUS_LABEL,
  PAYMENT_METHOD_LABEL,
} from "@/lib/order-status";
import { requireAdmin } from "@/server/auth/guard";

// Simple INTERNAL receipt (not a tax invoice). Every figure comes from the frozen order_line
// snapshot taken when the order was placed — never from today's catalog prices.

export type Receipt = {
  number: string;
  issuedAt: Date;
  customerName: string;
  phone: string;
  fulfillment: string;
  deliveryAddress: string | null;
  paymentMethod: string;
  status: string;
  lines: { name: string; quantity: number; unitPrice: string; lineTotal: string }[];
  total: string;
};

/** Statuses from which a receipt can be issued: the order has been paid. */
const RECEIPT_STATUSES = new Set(["paid", "preparing", "ready", "out_for_delivery", "delivered"]);

export function receiptAvailable(status: string): boolean {
  return RECEIPT_STATUSES.has(status);
}

export function receiptNumber(orderId: string, createdAt: Date): string {
  const month = `${createdAt.getUTCFullYear()}${String(createdAt.getUTCMonth() + 1).padStart(2, "0")}`;
  return `MTZ-${month}-${orderId.slice(0, 8).toUpperCase()}`;
}

export async function getReceipt(orderId: string): Promise<Receipt | null> {
  await requireAdmin();
  const db = getDb();
  const [found] = await db.select().from(order).where(eq(order.id, orderId)).limit(1);
  if (!found || !receiptAvailable(found.status)) return null;
  const lines = await db.select().from(orderLine).where(eq(orderLine.orderId, orderId));

  return {
    number: receiptNumber(found.id, found.createdAt),
    issuedAt: found.createdAt,
    customerName: found.customerName,
    phone: found.phone,
    fulfillment:
      FULFILLMENT_LABEL[found.fulfillmentMode === "local_delivery" ? "local_delivery" : "pickup"],
    deliveryAddress: found.deliveryAddress,
    paymentMethod: PAYMENT_METHOD_LABEL[found.paymentMethod === "cash" ? "cash" : "mercadopago"],
    status: isOrderStatus(found.status) ? ORDER_STATUS_LABEL[found.status] : found.status,
    lines: lines.map((line) => ({
      name: line.nameSnapshot,
      quantity: line.quantity,
      unitPrice: formatMoney(line.unitPriceCents, line.currency),
      lineTotal: formatMoney(line.unitPriceCents * line.quantity, line.currency),
    })),
    total: formatMoney(found.totalCents, found.currency),
  };
}

/** Plain-text version (for copying into WhatsApp or printing from a text tool). */
export function renderReceiptText(receipt: Receipt): string {
  const date = new Intl.DateTimeFormat("es-AR", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "America/Argentina/Buenos_Aires",
  }).format(receipt.issuedAt);
  return [
    "MTZ SPORT — Comprobante interno",
    `N° ${receipt.number}`,
    `Fecha: ${date}`,
    `Cliente: ${receipt.customerName} (${receipt.phone})`,
    `Entrega: ${receipt.fulfillment}${receipt.deliveryAddress ? ` — ${receipt.deliveryAddress}` : ""}`,
    `Pago: ${receipt.paymentMethod}`,
    "",
    ...receipt.lines.map(
      (line) => `${line.quantity} x ${line.name} — ${line.unitPrice} c/u = ${line.lineTotal}`,
    ),
    "",
    `TOTAL: ${receipt.total}`,
    "",
    "Este comprobante es interno y no es una factura.",
  ].join("\n");
}
