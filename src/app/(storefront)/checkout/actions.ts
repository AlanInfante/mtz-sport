"use server";

import { cookies } from "next/headers";
import type { CheckoutInput } from "@/lib/schemas/checkout";
import { CART_COOKIE_NAME } from "@/server/cart/constants";
import { placeOrder } from "@/server/checkout/order";

/**
 * Places the order for the visitor's cart. The cart comes from the httpOnly cookie, never from the
 * request body, and no price or total is accepted from the client.
 */
export async function placeOrderAction(input: CheckoutInput) {
  const cartToken = (await cookies()).get(CART_COOKIE_NAME)?.value ?? null;
  return placeOrder({ ...input, cartToken });
}
