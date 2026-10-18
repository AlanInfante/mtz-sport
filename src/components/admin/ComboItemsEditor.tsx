"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Result } from "@/lib/result";

type Option = { id: string; label: string; suggestedItemLabel: string };
type Item = { variantId: string; quantityLabel: string };

const selectClass =
  "h-9 w-full rounded-lg border border-input bg-transparent px-3 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50";

/** What the combo includes. Display only: these never touch the stock of the chosen products. */
export function ComboItemsEditor({
  initial,
  options,
  onSave,
}: {
  initial: Item[];
  options: Option[];
  onSave: (items: Item[]) => Promise<Result<unknown>>;
}) {
  const [items, setItems] = useState<Item[]>(initial);
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  const update = (index: number, patch: Partial<Item>) =>
    setItems((current) => current.map((item, i) => (i === index ? { ...item, ...patch } : item)));

  return (
    <section className="flex flex-col gap-4" aria-labelledby="combo-incluye">
      <h2 id="combo-incluye" className="text-xl font-semibold">
        Qué incluye el combo
      </h2>
      <p className="text-sm text-fg-muted">
        El stock del combo se maneja aparte: vender un combo no descuenta stock de estos productos.
      </p>

      {items.length === 0 ? (
        <p className="text-fg-muted">Todavía no agregaste productos.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {items.map((item, index) => (
            <li
              // biome-ignore lint/suspicious/noArrayIndexKey: rows are positional and reordered only by index
              key={index}
              className="grid gap-3 rounded-lg border p-4 sm:grid-cols-[1fr_1fr_auto]"
            >
              <div className="flex flex-col gap-1">
                <Label htmlFor={`combo-item-product-${index}`}>Producto</Label>
                <select
                  id={`combo-item-product-${index}`}
                  className={selectClass}
                  value={item.variantId}
                  onChange={(event) => {
                    const option = options.find((o) => o.id === event.target.value);
                    update(index, {
                      variantId: event.target.value,
                      quantityLabel: item.quantityLabel || option?.suggestedItemLabel || "",
                    });
                  }}
                >
                  <option value="">Elegí un producto…</option>
                  {options.map((option) => (
                    <option key={option.id} value={option.id}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex flex-col gap-1">
                <Label htmlFor={`combo-item-label-${index}`}>Cómo se muestra</Label>
                <Input
                  id={`combo-item-label-${index}`}
                  value={item.quantityLabel}
                  placeholder="1x Creatina 300g"
                  onChange={(event) => update(index, { quantityLabel: event.target.value })}
                />
              </div>
              <div className="flex items-end gap-1">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={index === 0}
                  aria-label="Subir"
                  onClick={() =>
                    setItems((current) => {
                      const next = [...current];
                      const [moved] = next.splice(index, 1);
                      if (moved) next.splice(index - 1, 0, moved);
                      return next;
                    })
                  }
                >
                  ↑
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setItems((current) => current.filter((_, i) => i !== index))}
                >
                  Quitar
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <Button
          type="button"
          variant="outline"
          onClick={() => setItems((current) => [...current, { variantId: "", quantityLabel: "" }])}
        >
          Agregar producto
        </Button>
        <Button
          type="button"
          disabled={pending}
          onClick={() => {
            setMessage(null);
            startTransition(async () => {
              const result = await onSave(items);
              setMessage(
                result.ok
                  ? { kind: "ok", text: "Productos del combo guardados." }
                  : { kind: "error", text: result.error.message },
              );
            });
          }}
        >
          {pending ? "Guardando…" : "Guardar productos del combo"}
        </Button>
      </div>
      {message ? (
        <p
          role={message.kind === "error" ? "alert" : "status"}
          className={message.kind === "error" ? "text-sm text-destructive" : "text-sm text-success"}
        >
          {message.text}
        </p>
      ) : null}
    </section>
  );
}
