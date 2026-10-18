"use client";

import { useState, useTransition } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { Result } from "@/lib/result";
import { TestimonialForm, type TestimonialFormValues } from "./TestimonialForm";

export function TestimonialRow({
  id,
  values,
  onUpdate,
  onDelete,
}: {
  id: string;
  values: TestimonialFormValues;
  onUpdate: (id: string, values: TestimonialFormValues) => Promise<Result<unknown>>;
  onDelete: (id: string) => Promise<Result<unknown>>;
}) {
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  if (editing) {
    return (
      <li className="rounded-lg border p-4">
        <TestimonialForm
          initial={values}
          idPrefix={`testimonial-${id}`}
          submitLabel="Guardar cambios"
          onSubmit={(next) => onUpdate(id, next)}
          onDone={() => setEditing(false)}
        />
        <Button variant="ghost" className="mt-2" onClick={() => setEditing(false)}>
          Cancelar
        </Button>
      </li>
    );
  }

  return (
    <li className="flex flex-col gap-3 rounded-lg border p-4 sm:flex-row sm:items-start sm:justify-between">
      <div className="flex flex-col gap-1">
        <p className="font-semibold">
          {values.customerName}{" "}
          <Badge variant={values.isPublished ? "default" : "secondary"}>
            {values.isPublished ? "Publicado" : "Oculto"}
          </Badge>
        </p>
        <p className="text-fg-muted">“{values.quote}”</p>
        <p className="text-xs text-fg-muted">Orden {values.sortOrder}</p>
      </div>
      <div className="flex items-center gap-2">
        <Button variant="outline" size="sm" onClick={() => setEditing(true)}>
          Editar
        </Button>
        <Button
          variant="outline"
          size="sm"
          disabled={pending}
          onClick={() => {
            if (!window.confirm(`¿Borrar el testimonio de ${values.customerName}?`)) return;
            setError(null);
            startTransition(async () => {
              const result = await onDelete(id);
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
