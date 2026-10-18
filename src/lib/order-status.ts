// Order lifecycle shared by the admin (transitions) and the buyer-facing order page (labels).

export const ORDER_STATUSES = [
  "pending_payment",
  "paid",
  "preparing",
  "ready",
  "out_for_delivery",
  "delivered",
  "cancelled",
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  pending_payment: "Pendiente de pago",
  paid: "Pagado",
  preparing: "Preparando tu pedido",
  ready: "Listo para retirar",
  out_for_delivery: "En camino",
  delivered: "Entregado",
  cancelled: "Cancelado",
};

/** Steps shown to the buyer, in order, for each way of receiving the order. */
export function timelineFor(mode: "pickup" | "local_delivery"): OrderStatus[] {
  return mode === "pickup"
    ? ["pending_payment", "paid", "preparing", "ready", "delivered"]
    : ["pending_payment", "paid", "preparing", "out_for_delivery", "delivered"];
}

export function isOrderStatus(value: string): value is OrderStatus {
  return (ORDER_STATUSES as readonly string[]).includes(value);
}

export const FULFILLMENT_LABEL = {
  pickup: "Retiro en el local",
  local_delivery: "Entrega en Castelar / Zona Oeste",
} as const;

export const PAYMENT_METHOD_LABEL = {
  mercadopago: "Mercado Pago",
  cash: "Efectivo",
} as const;
