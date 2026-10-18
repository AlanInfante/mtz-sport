"use client";

import { useState } from "react";
import type { CartView } from "@/lib/cart-view";
import { CartPanel } from "./CartPanel";
import type { CartActions } from "./cart-types";

/** /carrito body: the same panel as the drawer, seeded with the server-rendered cart. */
export function CartPageContent({ initial, actions }: { initial: CartView; actions: CartActions }) {
  const [view, setView] = useState(initial);
  return (
    <div className="max-w-2xl">
      <CartPanel view={view} actions={actions} onChange={setView} />
    </div>
  );
}
