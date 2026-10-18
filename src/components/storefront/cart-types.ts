import type { CartView } from "@/lib/cart-view";

// Shapes shared by the cart UI. The server actions themselves live in
// src/app/(storefront)/cart-actions.ts (they own the cart cookie) and are passed to client
// components as props by the route that renders them.

export type CartItemType = "variant" | "combo";

export type AddToCartInput = {
  itemType: CartItemType;
  itemId: string;
  quantity: number;
};

export type CartActionResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: { code: string; message: string } };

type CartSummary = { itemCount: number; totalCents: number };

export type AddToCartAction = (input: AddToCartInput) => Promise<CartActionResult<CartSummary>>;

export type CartActions = {
  getCart: () => Promise<CartView>;
  updateLine: (lineId: string, quantity: number) => Promise<CartActionResult<CartSummary>>;
  removeLine: (lineId: string) => Promise<CartActionResult<CartSummary>>;
};

/** Fired on window after any cart change so the header badge / drawer can refresh themselves. */
export const CART_UPDATED_EVENT = "mtz:cart-updated";
