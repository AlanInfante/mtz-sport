"use client";

import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Result } from "@/lib/result";
import { type ProductData, productInputSchema } from "@/lib/schemas/catalog";
import { slugify } from "@/lib/slug";
import { zodResolver } from "@/lib/zod-resolver";

export type ProductFormValues = {
  categoryId: string;
  name: string;
  slug: string;
  description: string;
  brand: string;
  primaryImageUrl: string;
  seoTitle: string;
  seoDescription: string;
  isNew: boolean;
};

const EMPTY: ProductFormValues = {
  categoryId: "",
  name: "",
  slug: "",
  description: "",
  brand: "",
  primaryImageUrl: "",
  seoTitle: "",
  seoDescription: "",
  isNew: false,
};

const fieldClass =
  "h-9 w-full rounded-lg border border-input bg-transparent px-3 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50";

export function ProductForm({
  categories,
  initial,
  submitLabel,
  onSubmit,
}: {
  categories: { id: string; name: string }[];
  initial?: ProductFormValues;
  submitLabel: string;
  onSubmit: (values: ProductData) => Promise<Result<unknown>>;
}) {
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<{ kind: "error" | "ok"; text: string } | null>(null);
  const [slugEdited, setSlugEdited] = useState(Boolean(initial));
  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<ProductFormValues, unknown, ProductData>({
    resolver: zodResolver<ProductFormValues, ProductData>(productInputSchema),
    defaultValues: initial ?? EMPTY,
  });

  const submit = handleSubmit((values) => {
    setMessage(null);
    startTransition(async () => {
      const result = await onSubmit(values);
      setMessage(
        result.ok
          ? { kind: "ok", text: "Guardado." }
          : { kind: "error", text: result.error.message },
      );
    });
  });

  return (
    <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2" noValidate>
      <div className="flex flex-col gap-2">
        <Label htmlFor="product-name">Nombre</Label>
        <Input
          id="product-name"
          {...register("name", {
            onChange: (event) => {
              if (!slugEdited) setValue("slug", slugify(event.target.value));
            },
          })}
        />
        {errors.name ? <p className="text-sm text-destructive">{errors.name.message}</p> : null}
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="product-slug">Slug (dirección en la web)</Label>
        <Input id="product-slug" {...register("slug", { onChange: () => setSlugEdited(true) })} />
        {errors.slug ? <p className="text-sm text-destructive">{errors.slug.message}</p> : null}
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="product-category">Categoría</Label>
        <select id="product-category" className={fieldClass} {...register("categoryId")}>
          <option value="">Elegí una categoría…</option>
          {categories.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name}
            </option>
          ))}
        </select>
        {errors.categoryId ? (
          <p className="text-sm text-destructive">{errors.categoryId.message}</p>
        ) : null}
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="product-brand">Marca</Label>
        <Input id="product-brand" {...register("brand")} />
      </div>
      <div className="flex flex-col gap-2 sm:col-span-2">
        <Label htmlFor="product-description">Descripción</Label>
        <textarea
          id="product-description"
          rows={4}
          className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          {...register("description")}
        />
      </div>
      <div className="flex flex-col gap-2 sm:col-span-2">
        <Label htmlFor="product-image">Foto principal (dirección de la imagen)</Label>
        <Input id="product-image" placeholder="https://…" {...register("primaryImageUrl")} />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="product-seo-title">Título para Google (opcional)</Label>
        <Input id="product-seo-title" {...register("seoTitle")} />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="product-seo-description">Descripción para Google (opcional)</Label>
        <Input id="product-seo-description" {...register("seoDescription")} />
      </div>
      <label className="flex items-center gap-2 text-sm sm:col-span-2">
        <input type="checkbox" {...register("isNew")} />
        Mostrar la etiqueta "Nuevo"
      </label>
      {message ? (
        <p
          role={message.kind === "error" ? "alert" : "status"}
          className={
            message.kind === "error"
              ? "text-sm text-destructive sm:col-span-2"
              : "text-sm text-success sm:col-span-2"
          }
        >
          {message.text}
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
