"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Result } from "@/lib/result";

export type TestimonialFormValues = {
  customerName: string;
  quote: string;
  photoUrl: string;
  sortOrder: number;
  isPublished: boolean;
};

export function TestimonialForm({
  initial,
  submitLabel,
  idPrefix = "testimonial",
  onSubmit,
  onDone,
}: {
  initial?: TestimonialFormValues;
  submitLabel: string;
  idPrefix?: string;
  onSubmit: (values: TestimonialFormValues) => Promise<Result<unknown>>;
  onDone?: () => void;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  return (
    <form
      className="grid gap-4 sm:grid-cols-2"
      onSubmit={(event) => {
        event.preventDefault();
        const form = event.currentTarget;
        const data = new FormData(form);
        const text = (key: string) => String(data.get(key) ?? "");
        setError(null);
        startTransition(async () => {
          const result = await onSubmit({
            customerName: text("customerName"),
            quote: text("quote"),
            photoUrl: text("photoUrl"),
            sortOrder: Number(text("sortOrder") || 0),
            isPublished: data.get("isPublished") === "on",
          });
          if (!result.ok) {
            setError(result.error.message);
            return;
          }
          if (!initial) form.reset();
          onDone?.();
        });
      }}
    >
      <div className="flex flex-col gap-2">
        <Label htmlFor={`${idPrefix}-name`}>Nombre del cliente</Label>
        <Input
          id={`${idPrefix}-name`}
          name="customerName"
          defaultValue={initial?.customerName}
          required
        />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor={`${idPrefix}-photo`}>Foto (opcional, dirección de la imagen)</Label>
        <Input
          id={`${idPrefix}-photo`}
          name="photoUrl"
          placeholder="https://…"
          defaultValue={initial?.photoUrl}
        />
      </div>
      <div className="flex flex-col gap-2 sm:col-span-2">
        <Label htmlFor={`${idPrefix}-quote`}>Testimonio</Label>
        <textarea
          id={`${idPrefix}-quote`}
          name="quote"
          rows={3}
          defaultValue={initial?.quote}
          required
          className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor={`${idPrefix}-order`}>Orden (0 = primero)</Label>
        <Input
          id={`${idPrefix}-order`}
          name="sortOrder"
          type="number"
          min={0}
          defaultValue={initial?.sortOrder ?? 0}
        />
      </div>
      <label className="flex items-center gap-2 self-end text-sm">
        <input type="checkbox" name="isPublished" defaultChecked={initial?.isPublished ?? true} />
        Publicado (se ve en el inicio)
      </label>
      {error ? (
        <p role="alert" className="text-sm text-destructive sm:col-span-2">
          {error}
        </p>
      ) : null}
      <div className="sm:col-span-2">
        <Button type="submit" disabled={pending}>
          {pending ? "Guardando…" : submitLabel}
        </Button>
      </div>
    </form>
  );
}
