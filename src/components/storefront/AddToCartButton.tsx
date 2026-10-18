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
  const [quantity, setQuantity] = useState(1);
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [pending, startTransition] = useTransition();
  const outOfStock = available <= 0;
  const max = Math.max(1, Math.min(available, MAX_PER_ADD));

  if (outOfStock) {
    return (
      <p className="rounded-lg border border-destructive px-4 py-3 font-semibold text-destructive">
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
            value={quantity}
            onChange={(event) =>
              setQuantity(Math.min(max, Math.max(1, Number(event.target.value) || 1)))
            }
            className="w-24"
          />
        </div>
        <Button
          size="lg"
          disabled={pending}
          onClick={() => {
            setMessage(null);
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
