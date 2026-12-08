"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { type AddToCartAction, CART_UPDATED_EVENT, type CartItemType } from "./cart-types";

const MAX_PER_ADD = 20;

export function AddToCartButton({
  itemType,
  itemId,
  available,
  addToCart,
}: {
  itemType: CartItemType;
  itemId: string;
  available: number;
  addToCart: AddToCartAction;
}) {
  // The field holds the raw text so the shopper can clear it and type "12"; it is clamped to
  // [1, max] when the field loses focus and right before adding.
  const [quantityText, setQuantityText] = useState("1");
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [pending, startTransition] = useTransition();
  const outOfStock = available <= 0;
  const max = Math.max(1, Math.min(available, MAX_PER_ADD));
  const clamp = (text: string) => {
    const parsed = Math.trunc(Number(text));
    return Number.isFinite(parsed) ? Math.min(max, Math.max(1, parsed)) : 1;
  };

  if (outOfStock) {
    return (
      <p className="rounded-input bg-destructive/10 px-4 py-3 font-semibold text-destructive">
        Sin stock
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-end gap-3">
        <div className="flex flex-col gap-1">
          <Label htmlFor={`qty-${itemId}`}>Cantidad</Label>
          <Input
            id={`qty-${itemId}`}
            type="number"
            min={1}
            max={max}
            inputMode="numeric"
            value={quantityText}
            onChange={(event) => setQuantityText(event.target.value)}
            onBlur={() => setQuantityText(String(clamp(quantityText)))}
            className="h-12 w-24 text-lg"
          />
        </div>
        <Button
          size="lg"
          className="h-12 flex-1 rounded-full px-8 text-base font-bold"
          disabled={pending}
          onClick={() => {
            setMessage(null);
            const quantity = clamp(quantityText);
            setQuantityText(String(quantity));
            startTransition(async () => {
              const result = await addToCart({ itemType, itemId, quantity });
              if (!result.ok) {
                setMessage({ kind: "error", text: result.error.message });
                return;
              }
              setMessage({ kind: "ok", text: "Agregado al carrito" });
              window.dispatchEvent(new CustomEvent(CART_UPDATED_EVENT, { detail: { open: true } }));
            });
          }}
        >
          {pending ? "Agregando…" : "Agregar al carrito"}
        </Button>
      </div>
      {message ? (
        <p
          role={message.kind === "error" ? "alert" : "status"}
          className={message.kind === "error" ? "text-destructive" : "text-success"}
        >
          {message.text}
        </p>
      ) : null}
    </div>
  );
}
