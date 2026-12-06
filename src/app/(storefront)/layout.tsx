import { type ReactNode, Suspense } from "react";
import { CartDrawer } from "@/components/storefront/CartDrawer";
import { FloatingWhatsAppButton } from "@/components/storefront/FloatingWhatsAppButton";
import { GoogleAnalytics } from "@/components/storefront/GoogleAnalytics";
import { StorefrontFooter } from "@/components/storefront/StorefrontFooter";
import { StorefrontHeader } from "@/components/storefront/StorefrontHeader";
import { getEnv } from "@/lib/env";
import { buildWhatsAppLink, GENERIC_GREETING } from "@/lib/whatsapp";
import { getCategories } from "@/server/catalog/queries";
import { CartSlot } from "./CartSlot.tsx";
import { cartActions } from "./cart-actions-bundle.ts";

export default async function StorefrontLayout({ children }: { children: ReactNode }) {
  const categories = await getCategories();
  const whatsappHref = buildWhatsAppLink(getEnv().NEXT_PUBLIC_WHATSAPP_NUMBER, GENERIC_GREETING);
  return (
    <>
      <GoogleAnalytics measurementId={getEnv().NEXT_PUBLIC_GA_MEASUREMENT_ID} />
      <StorefrontHeader
        categories={categories}
        cart={
          <Suspense fallback={<CartDrawer actions={cartActions} />}>
            <CartSlot />
          </Suspense>
        }
      />
      {/* Inline-size container: lets a page's full-width bands (`bleed`) measure the real width. */}
      <div className="@container flex-1">
        <div className="mx-auto w-full max-w-7xl px-4 py-8">{children}</div>
      </div>
      <StorefrontFooter categories={categories} whatsappHref={whatsappHref} />
      <FloatingWhatsAppButton href={whatsappHref} />
    </>
  );
}
