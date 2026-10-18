"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Result } from "@/lib/result";

export function StockAdjuster({
  variantId,
  current,
  onAdjust,
}: {
  variantId: string;
  current: number;
  onAdjust: (
    variantId: string,
    newQuantity: number,
    reason?: string,
  ) => Promise<Result<{ previous: number; next: number }>>;
}) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  if (!open) {
    return (
      <Button variant="outline" size="sm" onClick={() => setOpen(true)}>
        Ajustar stock
      </Button>
    );
  }

  return (
    <form
      className="flex flex-wrap items-end gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        const quantity = Number(data.get("quantity"));
        if (!Number.isInteger(quantity) || quantity < 0) {
          setError("Ingresá un número entero, 0 o mayor.");
          return;
        }
        setError(null);
        startTransition(async () => {
          const result = await onAdjust(variantId, quantity, String(data.get("reason") ?? ""));
          if (!result.ok) {
            setError(result.error.message);
            return;
          }
          setOpen(false);
        });
      }}
    >
      <div className="flex flex-col gap-1">
        <Label htmlFor={`stock-qty-${variantId}`}>Stock real ahora</Label>
        <Input
          id={`stock-qty-${variantId}`}
          name="quantity"
          type="number"
          min={0}
          defaultValue={current}
          className="w-28"
          required
        />
      </div>
      <div className="flex flex-col gap-1">
        <Label htmlFor={`stock-reason-${variantId}`}>Motivo (opcional)</Label>
        <Input id={`stock-reason-${variantId}`} name="reason" placeholder="Conteo, ingreso…" />
      </div>
      <Button type="submit" size="sm" disabled={pending}>
        Guardar stock
      </Button>
      <Button type="button" variant="ghost" size="sm" onClick={() => setOpen(false)}>
        Cancelar
      </Button>
      {error ? (
        <p role="alert" className="basis-full text-sm text-destructive">
          {error}
        </p>
      ) : null}
    </form>
  );
}
