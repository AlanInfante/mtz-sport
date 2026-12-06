"use client";

import Image from "next/image";
import Link from "next/link";
import { useState, useTransition } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import type { CartView } from "@/lib/cart-view";
import { formatMoney } from "@/lib/money";
import { CART_UPDATED_EVENT, type CartActions } from "./cart-types";

/**
 * The cart contents with quantity controls. It never computes a price: every figure shown comes
 * from `view`, which is always the database's answer (initial server render, or a fresh
 * getCart() after each change).
 */
export function CartPanel({
  view,
  actions,
  onChange,
  onNavigate,
}: {
  view: CartView;
  actions: CartActions;
  onChange: (next: CartView) => void;
  onNavigate?: () => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const mutate = (run: () => ReturnType<CartActions["updateLine"]>) => {
    setError(null);
    startTransition(async () => {
      const result = await run();
      if (!result.ok) setError(result.error.message);
      onChange(await actions.getCart());
      window.dispatchEvent(new CustomEvent(CART_UPDATED_EVENT, { detail: { open: false } }));
    });
  };

  if (view.lines.length === 0) {
    return (
      <div className="flex flex-col items-start gap-4 p-4">
        <p className="text-lg font-semibold">Tu carrito está vacío</p>
        <p className="text-fg-muted">Elegí lo que necesitás y sumalo con un toque.</p>
        <Link href="/productos" onClick={onNavigate} className={buttonVariants()}>
          Ver catálogo
        </Link>
      </div>
    );
  }

  const blocked = view.lines.some((line) => !line.purchasable);

  return (
    <div className="flex flex-col gap-4">
      <ul className="flex flex-col gap-2">
        {view.lines.map((line) => (
          <li key={line.id} className="flex gap-3 rounded-input bg-card p-3">
            <div className="relative size-20 shrink-0 overflow-hidden rounded-lg bg-muted">
              {line.imageUrl ? (
                <Image src={line.imageUrl} alt="" fill sizes="80px" className="object-cover" />
              ) : null}
            </div>
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <Link href={line.href} onClick={onNavigate} className="font-semibold hover:underline">
                {line.name}
              </Link>
              {line.optionLabel ? (
                <p className="text-sm text-fg-muted">{line.optionLabel}</p>
              ) : null}
              <p className="text-sm">{formatMoney(line.unitPriceCents, line.currency)} c/u</p>
              {line.purchasable ? null : (
                <p role="alert" className="text-sm text-destructive">
                  {line.available > 0
                    ? `Solo quedan ${line.available}. Bajá la cantidad para continuar.`
                    : "Este producto ya no está disponible. Quitalo para continuar."}
                </p>
              )}
              <div className="mt-1 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="icon-sm"
                    aria-label={`Menos unidades de ${line.name}`}
                    disabled={pending || line.quantity <= 1}
                    onClick={() => mutate(() => actions.updateLine(line.id, line.quantity - 1))}
                  >
                    −
                  </Button>
                  <span className="min-w-6 text-center font-semibold" aria-live="polite">
                    {line.quantity}
                  </span>
                  <Button
                    variant="outline"
                    size="icon-sm"
                    aria-label={`Más unidades de ${line.name}`}
                    disabled={pending}
                    onClick={() => mutate(() => actions.updateLine(line.id, line.quantity + 1))}
                  >
                    +
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={pending}
                    onClick={() => mutate(() => actions.removeLine(line.id))}
                  >
                    Quitar
                  </Button>
                </div>
                <p className="font-extrabold">{formatMoney(line.lineTotalCents, line.currency)}</p>
              </div>
            </div>
          </li>
        ))}
      </ul>

      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}

      <div className="flex items-center justify-between rounded-input bg-inverse px-4 py-3 text-lg text-on-inverse">
        <span className="font-semibold">Total</span>
        <span className="text-2xl font-extrabold" data-testid="cart-total">
          {formatMoney(view.totalCents, view.currency)}
        </span>
      </div>
      {blocked ? (
        <div className="flex flex-col gap-2">
          <Button size="lg" disabled>
            Ir a pagar
          </Button>
          <p className="text-sm text-destructive">
            Resolvé los avisos de arriba para poder continuar con el pago.
          </p>
        </div>
      ) : (
        <Link href="/checkout" onClick={onNavigate} className={buttonVariants({ size: "lg" })}>
          Ir a pagar
        </Link>
      )}
    </div>
  );
}
