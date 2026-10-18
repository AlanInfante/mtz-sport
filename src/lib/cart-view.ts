// Shapes the cart service returns and the cart UI renders. Pure types: shared by src/server and
// src/components without either importing the other.

export type CartLineView = {
  id: string;
  itemType: "variant" | "combo";
  itemId: string;
  name: string;
  optionLabel: string | null;
  href: string;
  imageUrl: string | null;
  unitPriceCents: number;
  currency: string;
  quantity: number;
  lineTotalCents: number;
  /** Units a shopper could still buy right now (stock minus reservations). */
  available: number;
  /** False when the item was unpublished/deleted or has less stock than the line asks for. */
  purchasable: boolean;
};

export type CartView = {
  lines: CartLineView[];
  itemCount: number;
  totalCents: number;
  currency: string;
};

export const EMPTY_CART: CartView = { lines: [], itemCount: 0, totalCents: 0, currency: "ARS" };
