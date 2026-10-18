// Shapes shared by the cart UI. The server action itself lives in src/server/cart/cart.ts and is
// passed to client components as a prop by the route that renders them.

export type CartItemType = "variant" | "combo";

export type AddToCartInput = {
  itemType: CartItemType;
  itemId: string;
  quantity: number;
};

export type CartActionResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: { code: string; message: string } };

export type AddToCartAction = (
  input: AddToCartInput,
) => Promise<CartActionResult<{ itemCount: number; totalCents: number }>>;

/** Fired on window after any cart change so the header badge / drawer can refresh themselves. */
export const CART_UPDATED_EVENT = "mtz:cart-updated";
