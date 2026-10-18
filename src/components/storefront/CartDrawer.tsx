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
 * Header cart button + slide-over drawer. The list is always fetched from the server (on mount, on
 * open and whenever something changes the cart), so it can never show a stale client-side price.
 */
export function CartDrawer({ actions }: { actions: CartActions }) {
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<CartView>(EMPTY_CART);

  const refresh = useCallback(async () => {
    setView(await actions.getCart());
  }, [actions]);

  useEffect(() => {
    void refresh();
    const onUpdated = (event: Event) => {
      void refresh();
      if ((event as CustomEvent<{ open?: boolean }>).detail?.open) setOpen(true);
    };
    window.addEventListener(CART_UPDATED_EVENT, onUpdated);
    return () => window.removeEventListener(CART_UPDATED_EVENT, onUpdated);
  }, [refresh]);

  return (
    <Sheet
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) void refresh();
      }}
    >
      <SheetTrigger asChild>
        <Button variant="outline" aria-label={`Abrir carrito (${view.itemCount} productos)`}>
          Carrito
          <span
            className="ml-1 inline-flex min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-xs font-bold text-primary-foreground"
            data-testid="cart-count"
          >
            {view.itemCount}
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
            view={view}
            actions={actions}
            onChange={setView}
            onNavigate={() => setOpen(false)}
          />
        </div>
      </SheetContent>
    </Sheet>
  );
}
