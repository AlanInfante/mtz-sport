"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { centsToPesosInput, formatMoney, parsePesosToCents } from "@/lib/money";
import type { Result } from "@/lib/result";

export type VariantRowData = {
  id: string;
  sku: string;
  optionLabel: string;
  priceCents: number;
  currency: string;
  stockQuantity: number;
  stockReserved: number;
  isActive: boolean;
};

type VariantPayload = {
  sku: string;
  optionLabel: string;
  priceCents: number;
  stockQuantity?: number;
  isActive: boolean;
};

function VariantForm({
  initial,
  submitLabel,
  withStock,
  onSubmit,
  onDone,
}: {
  initial?: VariantRowData;
  submitLabel: string;
  withStock: boolean;
  onSubmit: (payload: VariantPayload) => Promise<Result<unknown>>;
  onDone?: () => void;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  return (
    <form
      className="grid gap-3 sm:grid-cols-5"
      onSubmit={(event) => {
        event.preventDefault();
        const form = event.currentTarget;
        const data = new FormData(form);
        const priceCents = parsePesosToCents(String(data.get("price") ?? ""));
        if (priceCents === null) {
          setError("Ingresá un precio válido, por ejemplo 28900 o 28.900,50");
          return;
        }
        const payload: VariantPayload = {
          sku: String(data.get("sku") ?? ""),
          optionLabel: String(data.get("optionLabel") ?? ""),
          priceCents,
          isActive: initial ? data.get("isActive") === "on" : true,
        };
        if (withStock) payload.stockQuantity = Number(data.get("stock") ?? 0);
        setError(null);
        startTransition(async () => {
          const result = await onSubmit(payload);
          if (!result.ok) {
            setError(result.error.message);
            return;
          }
          if (!initial) form.reset();
          onDone?.();
        });
      }}
    >
      <div className="flex flex-col gap-1">
        <Label htmlFor={`sku-${initial?.id ?? "new"}`}>SKU</Label>
        <Input id={`sku-${initial?.id ?? "new"}`} name="sku" defaultValue={initial?.sku} required />
      </div>
      <div className="flex flex-col gap-1">
        <Label htmlFor={`label-${initial?.id ?? "new"}`}>Presentación</Label>
        <Input
          id={`label-${initial?.id ?? "new"}`}
          name="optionLabel"
          placeholder="300g - Chocolate"
          defaultValue={initial?.optionLabel}
          required
        />
      </div>
      <div className="flex flex-col gap-1">
        <Label htmlFor={`price-${initial?.id ?? "new"}`}>Precio ($)</Label>
        <Input
          id={`price-${initial?.id ?? "new"}`}
          name="price"
          inputMode="decimal"
          defaultValue={initial ? centsToPesosInput(initial.priceCents) : ""}
          required
        />
      </div>
      {withStock ? (
        <div className="flex flex-col gap-1">
          <Label htmlFor={`stock-${initial?.id ?? "new"}`}>Stock inicial</Label>
          <Input
            id={`stock-${initial?.id ?? "new"}`}
            name="stock"
            type="number"
            min={0}
            defaultValue={0}
          />
        </div>
      ) : null}
      {initial ? (
        <label className="flex items-center gap-2 self-end text-sm">
          <input type="checkbox" name="isActive" defaultChecked={initial.isActive} />
          Activa
        </label>
      ) : null}
      <div className="flex items-end">
        <Button type="submit" disabled={pending}>
          {pending ? "Guardando…" : submitLabel}
        </Button>
      </div>
      {error ? (
        <p role="alert" className="text-sm text-destructive sm:col-span-5">
          {error}
        </p>
      ) : null}
    </form>
  );
}

function VariantItem({
  variant,
  onUpdate,
  onDelete,
  renderStock,
}: {
  variant: VariantRowData;
  onUpdate: (id: string, payload: VariantPayload) => Promise<Result<unknown>>;
  onDelete: (id: string) => Promise<Result<unknown>>;
  renderStock?: (variant: VariantRowData) => React.ReactNode;
}) {
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  if (editing) {
    return (
      <li className="rounded-lg border p-4">
        <VariantForm
          initial={variant}
          submitLabel="Guardar"
          withStock={false}
          onSubmit={(payload) => onUpdate(variant.id, payload)}
          onDone={() => setEditing(false)}
        />
        <Button variant="ghost" className="mt-2" onClick={() => setEditing(false)}>
          Cancelar
        </Button>
      </li>
    );
  }

  return (
    <li className="flex flex-col gap-2 rounded-lg border p-4 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <p className="font-medium">
          {variant.optionLabel}
          {variant.isActive ? "" : " (inactiva)"}
        </p>
        <p className="text-sm text-fg-muted">
          SKU {variant.sku} · {formatMoney(variant.priceCents, variant.currency)} · stock{" "}
          {variant.stockQuantity}
          {variant.stockReserved > 0 ? ` (${variant.stockReserved} reservadas)` : ""}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {renderStock?.(variant)}
        <Button variant="outline" size="sm" onClick={() => setEditing(true)}>
          Editar
        </Button>
        <Button
          variant="outline"
          size="sm"
          disabled={pending}
          onClick={() => {
            if (!window.confirm(`¿Borrar la variante "${variant.optionLabel}"?`)) return;
            setError(null);
            startTransition(async () => {
              const result = await onDelete(variant.id);
              if (!result.ok) setError(result.error.message);
            });
          }}
        >
          Borrar
        </Button>
      </div>
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
    </li>
  );
}

export function VariantsManager({
  variants,
  onCreate,
  onUpdate,
  onDelete,
  renderStock,
}: {
  variants: VariantRowData[];
  onCreate: (payload: VariantPayload) => Promise<Result<unknown>>;
  onUpdate: (id: string, payload: VariantPayload) => Promise<Result<unknown>>;
  onDelete: (id: string) => Promise<Result<unknown>>;
  renderStock?: (variant: VariantRowData) => React.ReactNode;
}) {
  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-xl font-semibold">Variantes (lo que realmente se vende)</h2>
      {variants.length === 0 ? (
        <p className="text-fg-muted">
          Este producto todavía no tiene variantes. Agregá al menos una para poder publicarlo.
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {variants.map((variant) => (
            <VariantItem
              key={variant.id}
              variant={variant}
              onUpdate={onUpdate}
              onDelete={onDelete}
              renderStock={renderStock}
            />
          ))}
        </ul>
      )}
      <div className="rounded-lg border bg-card p-4">
        <h3 className="mb-3 font-semibold">Agregar variante</h3>
        <VariantForm submitLabel="Agregar variante" withStock onSubmit={onCreate} />
      </div>
    </section>
  );
}
