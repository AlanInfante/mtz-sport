"use client";

import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import type { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Result } from "@/lib/result";
import { categoryInputSchema } from "@/lib/schemas/catalog";
import { slugify } from "@/lib/slug";
import { zodResolver } from "@/lib/zod-resolver";

type FormValues = {
  name: string;
  slug: string;
  sortOrder: number;
  isComboCategory: boolean;
};

export function CategoryForm({
  initial,
  submitLabel,
  onSubmit,
  onDone,
}: {
  initial?: FormValues;
  submitLabel: string;
  onSubmit: (values: FormValues) => Promise<Result<unknown>>;
  onDone?: () => void;
}) {
  const [pending, startTransition] = useTransition();
  const [serverError, setServerError] = useState<string | null>(null);
  const [slugEdited, setSlugEdited] = useState(Boolean(initial));
  const {
    register,
    handleSubmit,
    setValue,
    reset,
    formState: { errors },
  } = useForm<FormValues, unknown, z.output<typeof categoryInputSchema>>({
    resolver: zodResolver<FormValues, z.output<typeof categoryInputSchema>>(categoryInputSchema),
    defaultValues: initial ?? { name: "", slug: "", sortOrder: 0, isComboCategory: false },
  });

  const submit = handleSubmit((values) => {
    setServerError(null);
    startTransition(async () => {
      const result = await onSubmit(values);
      if (!result.ok) {
        setServerError(result.error.message);
        return;
      }
      if (!initial) reset();
      setSlugEdited(Boolean(initial));
      onDone?.();
    });
  });

  return (
    <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2" noValidate>
      <div className="flex flex-col gap-2">
        <Label htmlFor="category-name">Nombre</Label>
        <Input
          id="category-name"
          {...register("name", {
            onChange: (event) => {
              if (!slugEdited) setValue("slug", slugify(event.target.value));
            },
          })}
          aria-invalid={errors.name ? true : undefined}
        />
        {errors.name ? <p className="text-sm text-destructive">{errors.name.message}</p> : null}
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="category-slug">Slug (dirección en la web)</Label>
        <Input
          id="category-slug"
          {...register("slug", { onChange: () => setSlugEdited(true) })}
          aria-invalid={errors.slug ? true : undefined}
        />
        {errors.slug ? <p className="text-sm text-destructive">{errors.slug.message}</p> : null}
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="category-order">Orden en el menú</Label>
        <Input
          id="category-order"
          type="number"
          min={0}
          {...register("sortOrder", { valueAsNumber: true })}
        />
      </div>
      <label className="flex items-center gap-2 self-end text-sm">
        <input type="checkbox" {...register("isComboCategory")} />
        Es la categoría de combos
      </label>
      {serverError ? (
        <p role="alert" className="text-sm text-destructive sm:col-span-2">
          {serverError}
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
