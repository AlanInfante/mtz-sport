"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Result } from "@/lib/result";

export type BannerFormValues = {
  imageUrl: string;
  headline: string;
  subtext: string;
  ctaText: string;
  ctaLink: string;
  sortOrder: number;
  activeFrom: string;
  activeTo: string;
  isActive: boolean;
};

export function BannerForm({
  initial,
  submitLabel,
  idPrefix = "banner",
  onSubmit,
  onDone,
}: {
  initial?: BannerFormValues;
  submitLabel: string;
  idPrefix?: string;
  onSubmit: (values: BannerFormValues) => Promise<Result<unknown>>;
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
            imageUrl: text("imageUrl"),
            headline: text("headline"),
            subtext: text("subtext"),
            ctaText: text("ctaText"),
            ctaLink: text("ctaLink"),
            sortOrder: Number(text("sortOrder") || 0),
            activeFrom: text("activeFrom"),
            activeTo: text("activeTo"),
            isActive: data.get("isActive") === "on",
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
      <div className="flex flex-col gap-2 sm:col-span-2">
        <Label htmlFor={`${idPrefix}-image`}>Imagen (dirección de la imagen)</Label>
        <Input
          id={`${idPrefix}-image`}
          name="imageUrl"
          placeholder="https://… o /banners/mi-imagen.webp"
          defaultValue={initial?.imageUrl}
          required
        />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor={`${idPrefix}-headline`}>Título</Label>
        <Input
          id={`${idPrefix}-headline`}
          name="headline"
          defaultValue={initial?.headline}
          required
        />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor={`${idPrefix}-subtext`}>Texto secundario (opcional)</Label>
        <Input id={`${idPrefix}-subtext`} name="subtext" defaultValue={initial?.subtext} />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor={`${idPrefix}-cta-text`}>Texto del botón (opcional)</Label>
        <Input id={`${idPrefix}-cta-text`} name="ctaText" defaultValue={initial?.ctaText} />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor={`${idPrefix}-cta-link`}>Link del botón</Label>
        <Input
          id={`${idPrefix}-cta-link`}
          name="ctaLink"
          placeholder="/combos"
          defaultValue={initial?.ctaLink}
        />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor={`${idPrefix}-from`}>Se muestra desde (opcional)</Label>
        <Input
          id={`${idPrefix}-from`}
          name="activeFrom"
          type="datetime-local"
          defaultValue={initial?.activeFrom}
        />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor={`${idPrefix}-to`}>Se muestra hasta (opcional)</Label>
        <Input
          id={`${idPrefix}-to`}
          name="activeTo"
          type="datetime-local"
          defaultValue={initial?.activeTo}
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
        <input type="checkbox" name="isActive" defaultChecked={initial?.isActive ?? true} />
        Activo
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
