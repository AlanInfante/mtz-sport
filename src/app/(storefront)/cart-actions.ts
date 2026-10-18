"use server";

import type { AddToCartInput } from "@/components/storefront/cart-types";
import { fail } from "@/lib/result";

// Placeholder wired in the PDP task; replaced by the real server-authoritative cart in E1-T13.
export async function addToCartAction(_input: AddToCartInput) {
  return fail("not_available", "El carrito todavía no está habilitado.");
}
