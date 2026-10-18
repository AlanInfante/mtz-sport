import type { ReactNode } from "react";
import { CartDrawer } from "@/components/storefront/CartDrawer";
import { StorefrontFooter, StorefrontHeader } from "@/components/storefront/StorefrontHeader";
import { cartActions } from "./cart-actions-bundle.ts";

export default function StorefrontLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <StorefrontHeader cart={<CartDrawer actions={cartActions} />} />
      <div className="mx-auto w-full max-w-7xl flex-1 px-4 py-8">{children}</div>
      <StorefrontFooter />
    </>
  );
}
