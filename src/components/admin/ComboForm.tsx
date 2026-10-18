"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { centsToPesosInput, parsePesosToCents } from "@/lib/money";
import type { Result } from "@/lib/result";
import { slugify } from "@/lib/slug";

export type ComboFormValues = {
  name: string;
  slug: string;
  priceCents: number;
  primaryImageUrl: string;
  seoTitle: string;
  seoDescription: string;
  isFeatured: boolean;
};

export function ComboForm({
  initial,
  submitLabel,
  onSubmit,
}: {
  initial?: ComboFormValues;
  submitLabel: string;
  onSubmit: (values: ComboFormValues) => Promise<Result<unknown>>;
}) {
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [slug, setSlug] = useState(initial?.slug ?? "");
  const [slugEdited, setSlugEdited] = useState(Boolean(initial));

  return (
    <form
      className="grid gap-4 sm:grid-cols-2"
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        const priceCents = parsePesosToCents(String(data.get("price") ?? ""));
        if (priceCents === null) {
          setMessage({
            kind: "error",
            text: "Ingresá un precio válido, por ejemplo 84900 o 84.900,50",
          });
          return;
        }
        setMessage(null);
        startTransition(async () => {
          const result = await onSubmit({
            name: String(data.get("name") ?? ""),
            slug,
            priceCents,
            primaryImageUrl: String(data.get("primaryImageUrl") ?? ""),
            seoTitle: String(data.get("seoTitle") ?? ""),
            seoDescription: String(data.get("seoDescription") ?? ""),
            isFeatured: data.get("isFeatured") === "on",
          });
          setMessage(
            result.ok
              ? { kind: "ok", text: "Guardado." }
              : { kind: "error", text: result.error.message },
          );
        });
      }}
    >
      <div className="flex flex-col gap-2">
        <Label htmlFor="combo-name">Nombre</Label>
        <Input
          id="combo-name"
          name="name"
          defaultValue={initial?.name}
          required
          onChange={(event) => {
            if (!slugEdited) setSlug(slugify(event.target.value));
          }}
        />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="combo-slug">Slug (dirección en la web)</Label>
        <Input
          id="combo-slug"
          value={slug}
          onChange={(event) => {
            setSlug(event.target.value);
            setSlugEdited(true);
          }}
          required
        />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="combo-price">Precio del combo ($)</Label>
        <Input
          id="combo-price"
          name="price"
          inputMode="decimal"
          defaultValue={initial ? centsToPesosInput(initial.priceCents) : ""}
          required
        />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="combo-image">Foto (dirección de la imagen)</Label>
        <Input
          id="combo-image"
          name="primaryImageUrl"
          placeholder="https://…"
          defaultValue={initial?.primaryImageUrl}
        />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="combo-seo-title">Título para Google (opcional)</Label>
        <Input id="combo-seo-title" name="seoTitle" defaultValue={initial?.seoTitle} />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="combo-seo-description">Descripción para Google (opcional)</Label>
        <Input
          id="combo-seo-description"
          name="seoDescription"
          defaultValue={initial?.seoDescription}
        />
      </div>
      <label className="flex items-center gap-2 text-sm sm:col-span-2">
        <input type="checkbox" name="isFeatured" defaultChecked={initial?.isFeatured} />
        Mostrar en "Combos más vendidos" del inicio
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
