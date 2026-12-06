import { cookies } from "next/headers";
import { connection } from "next/server";
import { CartDrawer } from "@/components/storefront/CartDrawer";
import { getCartViewByToken } from "@/server/cart/cart";
import { CART_COOKIE_NAME } from "@/server/cart/constants";
import { cartActions } from "./cart-actions-bundle.ts";

/**
 * Header cart rendered with the visitor's real cart already in the HTML, so the badge never flashes
 * "0" and then jumps. It reads the cart cookie, so the layout renders it inside <Suspense>: the rest
 * of the page shell stays static and only this slot streams per visitor.
 */
export async function CartSlot() {
  // Per-visitor, request-time data (the cart lookup compares against "now"): never prerendered.
  await connection();
  const token = (await cookies()).get(CART_COOKIE_NAME)?.value;
  const view = await getCartViewByToken(token);
  return <CartDrawer actions={cartActions} initialView={view} />;
}
