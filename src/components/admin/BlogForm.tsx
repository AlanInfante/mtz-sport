"use client";

import { useState, useTransition } from "react";
import { MarkdownContent } from "@/components/storefront/MarkdownContent";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Result } from "@/lib/result";
import { slugify } from "@/lib/slug";

export type BlogFormValues = {
  title: string;
  slug: string;
  body: string;
  seoTitle: string;
  seoDescription: string;
  coverImageUrl: string;
  authorName: string;
  publishedAt: string;
};

const EMPTY: BlogFormValues = {
  title: "",
  slug: "",
  body: "",
  seoTitle: "",
  seoDescription: "",
  coverImageUrl: "",
  authorName: "MTZ Sport",
  publishedAt: "",
};

/** Markdown textarea with a live preview that updates on every keystroke (no reload). */
export function BlogForm({
  initial,
  submitLabel,
  onSubmit,
}: {
  initial?: BlogFormValues;
  submitLabel: string;
  onSubmit: (values: BlogFormValues) => Promise<Result<unknown>>;
}) {
  const [values, setValues] = useState<BlogFormValues>(initial ?? EMPTY);
  const [slugEdited, setSlugEdited] = useState(Boolean(initial));
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  const set = <K extends keyof BlogFormValues>(key: K, value: BlogFormValues[K]) =>
    setValues((current) => ({ ...current, [key]: value }));

  return (
    <form
      className="flex flex-col gap-6"
      onSubmit={(event) => {
        event.preventDefault();
        setMessage(null);
        startTransition(async () => {
          const result = await onSubmit(values);
          setMessage(
            result.ok
              ? { kind: "ok", text: "Guardado." }
              : { kind: "error", text: result.error.message },
          );
        });
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <Label htmlFor="post-title">Título</Label>
          <Input
            id="post-title"
            value={values.title}
            required
            onChange={(event) => {
              set("title", event.target.value);
              if (!slugEdited) set("slug", slugify(event.target.value));
            }}
          />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="post-slug">Slug (dirección en la web)</Label>
          <Input
            id="post-slug"
            value={values.slug}
            required
            onChange={(event) => {
              set("slug", event.target.value);
              setSlugEdited(true);
            }}
          />
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="flex flex-col gap-2">
          <Label htmlFor="post-body">Contenido (Markdown)</Label>
          <textarea
            id="post-body"
            rows={18}
            value={values.body}
            required
            onChange={(event) => set("body", event.target.value)}
            placeholder={
              "## Un subtítulo\n\nEscribí **negrita**, *cursiva* o una lista:\n\n- uno\n- dos"
            }
            className="w-full rounded-lg border border-input bg-transparent px-3 py-2 font-mono text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          />
          <p className="text-xs text-fg-muted">
            ## título · **negrita** · *cursiva* · - lista · [texto](https://enlace)
          </p>
        </div>
        <div className="flex flex-col gap-2">
          <h2 className="text-sm font-medium">Vista previa</h2>
          <div
            className="min-h-48 rounded-lg border bg-card p-4"
            aria-live="polite"
            data-testid="markdown-preview"
          >
            {values.body.trim() ? (
              <MarkdownContent>{values.body}</MarkdownContent>
            ) : (
              <p className="text-fg-muted">
                Acá vas a ver cómo queda el post a medida que escribís.
              </p>
            )}
          </div>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <Label htmlFor="post-seo-title">Título para Google (opcional)</Label>
          <Input
            id="post-seo-title"
            value={values.seoTitle}
            onChange={(event) => set("seoTitle", event.target.value)}
          />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="post-seo-description">Descripción para Google (opcional)</Label>
          <Input
            id="post-seo-description"
            value={values.seoDescription}
            onChange={(event) => set("seoDescription", event.target.value)}
          />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="post-cover">Imagen de portada (dirección)</Label>
          <Input
            id="post-cover"
            placeholder="https://…"
            value={values.coverImageUrl}
            onChange={(event) => set("coverImageUrl", event.target.value)}
          />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="post-author">Autor</Label>
          <Input
            id="post-author"
            value={values.authorName}
            onChange={(event) => set("authorName", event.target.value)}
          />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="post-published-at">Fecha de publicación</Label>
          <Input
            id="post-published-at"
            type="datetime-local"
            value={values.publishedAt}
            onChange={(event) => set("publishedAt", event.target.value)}
          />
          <p className="text-xs text-fg-muted">
            Sin fecha, el post queda como borrador y no se ve en la web.
          </p>
        </div>
      </div>

      {message ? (
        <p
          role={message.kind === "error" ? "alert" : "status"}
          className={message.kind === "error" ? "text-sm text-destructive" : "text-sm text-success"}
        >
          {message.text}
        </p>
      ) : null}
      <div>
        <Button type="submit" disabled={pending}>
          {pending ? "Guardando…" : submitLabel}
        </Button>
      </div>
    </form>
  );
}
