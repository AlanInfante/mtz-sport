"use client";

import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { type CartView, EMPTY_CART } from "@/lib/cart-view";
import { CartPanel } from "./CartPanel";
import { CART_UPDATED_EVENT, type CartActions } from "./cart-types";

/**
 * Header cart button + slide-over drawer. The first render uses `initialView`, read by the server
 * from the cart cookie; after that the list is fetched from the server again on open and whenever
 * something changes the cart, so it can never show a stale client-side price. Without
 * `initialView` (the Suspense fallback) the badge stays blank until the real count arrives —
 * never a misleading "0".
 */
export function CartDrawer({
  actions,
  initialView,
}: {
  actions: CartActions;
  initialView?: CartView;
}) {
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<CartView | null>(initialView ?? null);
  const hasInitialView = initialView !== undefined;

  const refresh = useCallback(async () => {
    setView(await actions.getCart());
  }, [actions]);

  useEffect(() => {
    if (!hasInitialView) void refresh();
    const onUpdated = (event: Event) => {
      void refresh();
      if ((event as CustomEvent<{ open?: boolean }>).detail?.open) setOpen(true);
    };
    window.addEventListener(CART_UPDATED_EVENT, onUpdated);
    return () => window.removeEventListener(CART_UPDATED_EVENT, onUpdated);
  }, [refresh, hasInitialView]);

  return (
    <Sheet
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) void refresh();
      }}
    >
      <SheetTrigger asChild>
        <Button
          className="h-10 gap-2 rounded-full bg-inverse-raised px-4 font-semibold text-on-inverse hover:bg-primary hover:text-primary-fg"
          aria-label={view ? `Abrir carrito (${view.itemCount} productos)` : "Abrir carrito"}
        >
          Carrito
          <span
            className="ml-1 inline-flex min-w-5 items-center justify-center rounded-full bg-on-inverse px-1.5 text-xs font-bold text-inverse"
            data-testid="cart-count"
          >
            {view?.itemCount ?? " "}
          </span>
        </Button>
      </SheetTrigger>
      <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-md">
        <SheetHeader>
          <SheetTitle>Tu carrito</SheetTitle>
          <SheetDescription>Los precios y el stock se confirman al pagar.</SheetDescription>
        </SheetHeader>
        <div className="px-4 pb-4">
          <CartPanel
            view={view ?? EMPTY_CART}
            actions={actions}
            onChange={setView}
            onNavigate={() => setOpen(false)}
          />
        </div>
      </SheetContent>
    </Sheet>
  );
}
