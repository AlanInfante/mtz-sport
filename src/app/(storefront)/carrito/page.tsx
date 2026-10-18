import type { Metadata } from "next";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { Suspense } from "react";
import { CartPageContent } from "@/components/storefront/CartPageContent";
import { getCartViewByToken } from "@/server/cart/cart";
import { CART_COOKIE_NAME } from "@/server/cart/constants";
import { cartActions } from "../cart-actions-bundle.ts";

// A cart is per visitor and per moment: never cached, never indexed.
export const metadata: Metadata = {
  title: "Tu carrito",
  robots: { index: false, follow: false },
};

async function CartContent() {
  // Per-visitor, time-dependent (cart expiry): never evaluated while prerendering.
  await connection();
  const token = (await cookies()).get(CART_COOKIE_NAME)?.value;
  const view = await getCartViewByToken(token);
  return <CartPageContent initial={view} actions={cartActions} />;
}

export default function CartPage() {
  return (
    <main className="flex flex-col gap-6">
      <h1 className="text-4xl font-extrabold tracking-tight">Tu carrito</h1>
      <Suspense fallback={<p className="text-fg-muted">Cargando tu carrito…</p>}>
        <CartContent />
      </Suspense>
    </main>
  );
}
