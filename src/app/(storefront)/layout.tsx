import type { ReactNode } from "react";
import { CartDrawer } from "@/components/storefront/CartDrawer";
import { FloatingWhatsAppButton } from "@/components/storefront/FloatingWhatsAppButton";
import { GoogleAnalytics } from "@/components/storefront/GoogleAnalytics";
import { StorefrontFooter, StorefrontHeader } from "@/components/storefront/StorefrontHeader";
import { getEnv } from "@/lib/env";
import { buildWhatsAppLink, GENERIC_GREETING } from "@/lib/whatsapp";
import { cartActions } from "./cart-actions-bundle.ts";

export default function StorefrontLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <GoogleAnalytics measurementId={getEnv().NEXT_PUBLIC_GA_MEASUREMENT_ID} />
      <StorefrontHeader cart={<CartDrawer actions={cartActions} />} />
      <div className="mx-auto w-full max-w-7xl flex-1 px-4 py-8">{children}</div>
      <StorefrontFooter />
      <FloatingWhatsAppButton
        href={buildWhatsAppLink(getEnv().NEXT_PUBLIC_WHATSAPP_NUMBER, GENERIC_GREETING)}
      />
    </>
  );
}
