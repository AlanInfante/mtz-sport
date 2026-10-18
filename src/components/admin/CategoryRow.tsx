"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { TableCell, TableRow } from "@/components/ui/table";
import type { Result } from "@/lib/result";
import { CategoryForm } from "./CategoryForm";

type Values = { name: string; slug: string; sortOrder: number; isComboCategory: boolean };

export function CategoryRow({
  category,
  productCount,
  onUpdate,
  onDelete,
}: {
  category: Values & { id: string };
  productCount: number;
  onUpdate: (id: string, values: Values) => Promise<Result<unknown>>;
  onDelete: (id: string) => Promise<Result<unknown>>;
}) {
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  if (editing) {
    return (
      <TableRow>
        <TableCell colSpan={5}>
          <CategoryForm
            initial={category}
            submitLabel="Guardar cambios"
            onSubmit={(values) => onUpdate(category.id, values)}
            onDone={() => setEditing(false)}
          />
          <Button variant="ghost" className="mt-2" onClick={() => setEditing(false)}>
            Cancelar
          </Button>
        </TableCell>
      </TableRow>
    );
  }

  return (
    <TableRow>
      <TableCell className="font-medium">
        {category.name}
        {category.isComboCategory ? " (combos)" : ""}
      </TableCell>
      <TableCell>{category.slug}</TableCell>
      <TableCell>{category.sortOrder}</TableCell>
      <TableCell>{productCount}</TableCell>
      <TableCell className="space-x-2 text-right">
        <Button variant="outline" size="sm" onClick={() => setEditing(true)}>
          Editar
        </Button>
        <Button
          variant="outline"
          size="sm"
          disabled={pending}
          onClick={() => {
            if (!window.confirm(`¿Borrar la categoría "${category.name}"?`)) return;
            setError(null);
            startTransition(async () => {
              const result = await onDelete(category.id);
              if (!result.ok) setError(result.error.message);
            });
          }}
        >
          Borrar
        </Button>
        {error ? (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        ) : null}
      </TableCell>
    </TableRow>
  );
}
