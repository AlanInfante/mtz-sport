"use server";

import { cookies } from "next/headers";
import type { AddToCartInput } from "@/components/storefront/cart-types";
import { type CartView, EMPTY_CART } from "@/lib/cart-view";
import { getEnv } from "@/lib/env";
import {
  addToCart,
  CART_TTL_DAYS,
  getCartViewByToken,
  removeCartLine,
  updateCartLine,
} from "@/server/cart/cart";

// Server Action wrappers: they own the `mtz_cart` cookie (httpOnly, SameSite=lax, Secure in
// production, 14 days) and delegate everything else to the cart service. The client never sends a
// price, and never sees the cart token.
const COOKIE_NAME = "mtz_cart";

async function readToken() {
  return (await cookies()).get(COOKIE_NAME)?.value ?? null;
}

async function writeToken(token: string) {
  (await cookies()).set(COOKIE_NAME, token, {
    httpOnly: true,
    secure: getEnv().NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: CART_TTL_DAYS * 24 * 60 * 60,
  });
}

export async function addToCartAction(input: AddToCartInput) {
  const result = await addToCart({
    itemType: input.itemType,
    itemId: input.itemId,
    quantity: input.quantity,
    cartToken: await readToken(),
  });
  if (!result.ok) return result;
  await writeToken(result.data.cartToken);
  return {
    ok: true as const,
    data: { itemCount: result.data.itemCount, totalCents: result.data.totalCents },
  };
}

export async function updateCartLineAction(lineId: string, quantity: number) {
  return updateCartLine({ cartToken: await readToken(), lineId, quantity });
}

export async function removeCartLineAction(lineId: string) {
  return removeCartLine({ cartToken: await readToken(), lineId });
}

/** The cart exactly as the database has it right now (never a client-side copy). */
export async function getCartAction(): Promise<CartView> {
  const token = await readToken();
  return token ? getCartViewByToken(token) : EMPTY_CART;
}
