"use client";

import { useState, useTransition } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { Result } from "@/lib/result";
import { BannerForm, type BannerFormValues } from "./BannerForm";

export function BannerRow({
  id,
  values,
  status,
  onUpdate,
  onDelete,
}: {
  id: string;
  values: BannerFormValues;
  status: { label: string; variant: "default" | "secondary" | "destructive" };
  onUpdate: (id: string, values: BannerFormValues) => Promise<Result<unknown>>;
  onDelete: (id: string) => Promise<Result<unknown>>;
}) {
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  if (editing) {
    return (
      <li className="rounded-lg border p-4">
        <BannerForm
          initial={values}
          idPrefix={`banner-${id}`}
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
    <li className="flex flex-col gap-3 rounded-lg border p-4 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <p className="font-semibold">
          {values.headline} <Badge variant={status.variant}>{status.label}</Badge>
        </p>
        <p className="text-sm text-fg-muted">
          Orden {values.sortOrder}
          {values.activeFrom ? ` · desde ${values.activeFrom.replace("T", " ")}` : ""}
          {values.activeTo ? ` · hasta ${values.activeTo.replace("T", " ")}` : ""}
        </p>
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
            if (!window.confirm(`¿Borrar el banner "${values.headline}"?`)) return;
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
