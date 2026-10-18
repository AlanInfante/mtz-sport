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

// ---------------------------------------------------------------------------------------------
// Fulfilment state machine: only adjacent transitions are valid.
//   pending_payment -> paid -> preparing -> (ready | out_for_delivery) -> delivered
// and `cancelled` is reachable from every state before `delivered`.
// ---------------------------------------------------------------------------------------------

export type FulfillmentMode = "pickup" | "local_delivery";

/** The statuses an order may move to next, given where it is and how it is delivered. */
export function nextStatuses(status: OrderStatus, mode: FulfillmentMode): OrderStatus[] {
  switch (status) {
    case "pending_payment":
      return ["paid", "cancelled"];
    case "paid":
      return ["preparing", "cancelled"];
    case "preparing":
      return [mode === "pickup" ? "ready" : "out_for_delivery", "cancelled"];
    case "ready":
    case "out_for_delivery":
      return ["delivered", "cancelled"];
    case "delivered":
    case "cancelled":
      return [];
  }
}

export function canTransition(from: OrderStatus, to: OrderStatus, mode: FulfillmentMode): boolean {
  return nextStatuses(from, mode).includes(to);
}

/** Orders per page in the admin list (offset pagination: it is a small, numbered, internal list). */
export const ORDERS_PAGE_SIZE = 20;
