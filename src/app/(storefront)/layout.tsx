import type { ReactNode } from "react";
import { StorefrontFooter, StorefrontHeader } from "@/components/storefront/StorefrontHeader";

export default function StorefrontLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <StorefrontHeader />
      <div className="mx-auto w-full max-w-7xl flex-1 px-4 py-8">{children}</div>
      <StorefrontFooter />
    </>
  );
}
