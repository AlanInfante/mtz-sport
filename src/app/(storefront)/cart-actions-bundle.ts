import type { CartActions } from "@/components/storefront/cart-types";
import { getCartAction, removeCartLineAction, updateCartLineAction } from "./cart-actions.ts";

// Server Actions grouped in the shape the cart UI expects. Not a "use server" file: it only
// re-exports references, so the cookie-owning actions stay in cart-actions.ts.
export const cartActions: CartActions = {
  getCart: getCartAction,
  updateLine: updateCartLineAction,
  removeLine: removeCartLineAction,
};
