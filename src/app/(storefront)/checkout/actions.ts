"use server";

import { cookies } from "next/headers";
import type { CheckoutInput } from "@/lib/schemas/checkout";
import { CART_COOKIE_NAME } from "@/server/cart/constants";
import { placeOrder } from "@/server/checkout/order";
import { withActionLogging } from "@/server/observability/actions";
import { logger } from "@/server/observability/logger";

/**
 * Places the order for the visitor's cart. The cart comes from the httpOnly cookie, never from the
 * request body, and no price or total is accepted from the client. The log line carries the
 * payment method and the outcome, never the customer's personal data.
 */
export async function placeOrderAction(input: CheckoutInput) {
  return withActionLogging("checkout.place_order", async () => {
    const cartToken = (await cookies()).get(CART_COOKIE_NAME)?.value ?? null;
    logger.annotate({ payment_method: input?.paymentMethod, fulfillment: input?.fulfillmentMode });
    return placeOrder({ ...input, cartToken });
  });
}
