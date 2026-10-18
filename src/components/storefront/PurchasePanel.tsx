"use client";

import { useState } from "react";
import { availabilityLabel } from "@/lib/availability";
import { formatMoney } from "@/lib/money";
import { AddToCartButton } from "./AddToCartButton";
import type { AddToCartAction, CartItemType } from "./cart-types";
import { WhatsAppProductButton } from "./WhatsAppProductButton";

export type PurchaseVariant = {
  id: string;
  label: string;
  priceCents: number;
  currency: string;
  available: number;
};

/**
 * Variant picker + price + availability + buy buttons. The first render (server HTML, no
 * JavaScript) already shows the default variant's real price and availability; selection only
 * swaps which one is shown. A combo is a single "variant" whose id is the combo id.
 */
export function PurchasePanel({
  itemType,
  variants,
  defaultVariantId,
  addToCart,
  whatsappHref,
}: {
  itemType: CartItemType;
  variants: PurchaseVariant[];
  defaultVariantId: string;
  addToCart: AddToCartAction;
  whatsappHref: string;
}) {
  const [selectedId, setSelectedId] = useState(defaultVariantId);
  const selected = variants.find((variant) => variant.id === selectedId) ?? variants[0];
  if (!selected) return null;

  return (
    <div className="flex flex-col gap-6">
      <div>
        <p className="text-4xl font-extrabold">
          {formatMoney(selected.priceCents, selected.currency)}
        </p>
        <p className={selected.available > 0 ? "text-success" : "font-semibold text-destructive"}>
          {availabilityLabel(selected.available)}
        </p>
      </div>

      {variants.length > 1 ? (
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 font-semibold">Presentación</legend>
          <div className="flex flex-wrap gap-2">
            {variants.map((variant) => (
              <label
                key={variant.id}
                className="flex cursor-pointer items-center gap-2 rounded-lg border px-4 py-2 has-[:checked]:border-fg has-[:checked]:bg-muted has-[:focus-visible]:ring-2"
              >
                <input
                  type="radio"
                  name="variant"
                  value={variant.id}
                  checked={variant.id === selected.id}
                  onChange={() => setSelectedId(variant.id)}
                  className="sr-only"
                />
                <span>{variant.label}</span>
                {variant.available <= 0 ? (
                  <span className="text-xs text-destructive">(sin stock)</span>
                ) : null}
              </label>
            ))}
          </div>
        </fieldset>
      ) : selected.label ? (
        <p className="font-semibold">{selected.label}</p>
      ) : null}

      <div className="flex flex-col gap-3">
        <AddToCartButton
          key={selected.id}
          itemType={itemType}
          itemId={selected.id}
          available={selected.available}
          addToCart={addToCart}
        />
        <WhatsAppProductButton href={whatsappHref} />
      </div>
    </div>
  );
}
