"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { Result } from "@/lib/result";
import { BlogForm, type BlogFormValues } from "./BlogForm";

export type BlogEditorActions = {
  createBlogPost: (values: BlogFormValues) => Promise<Result<{ id: string }>>;
  updateBlogPost: (id: string, values: BlogFormValues) => Promise<Result<unknown>>;
  publishBlogPostNow: (id: string) => Promise<Result<unknown>>;
  unpublishBlogPost: (id: string) => Promise<Result<unknown>>;
};

export function BlogEditor({
  post,
  actions,
}: {
  post: { id: string; state: "draft" | "scheduled" | "published"; values: BlogFormValues } | null;
  actions: BlogEditorActions;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  if (!post) {
    return (
      <BlogForm
        submitLabel="Crear post"
        onSubmit={async (values) => {
          const result = await actions.createBlogPost(values);
          if (result.ok) router.push(`/admin/blog/${result.data.id}`);
          return result;
        }}
      />
    );
  }

  const labels = { draft: "Borrador", scheduled: "Programado", published: "Publicado" } as const;

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-center gap-4">
        <Badge variant={post.state === "published" ? "default" : "secondary"}>
          {labels[post.state]}
        </Badge>
        <Button
          variant={post.state === "draft" ? "default" : "outline"}
          disabled={pending}
          onClick={() => {
            setError(null);
            startTransition(async () => {
              const result = await (post.state === "draft"
                ? actions.publishBlogPostNow(post.id)
                : actions.unpublishBlogPost(post.id));
              if (!result.ok) setError(result.error.message);
              else router.refresh();
            });
          }}
        >
          {post.state === "draft" ? "Publicar ahora" : "Pasar a borrador"}
        </Button>
        {error ? (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        ) : null}
      </div>
      <BlogForm
        key={post.values.publishedAt}
        initial={post.values}
        submitLabel="Guardar cambios"
        onSubmit={(values) => actions.updateBlogPost(post.id, values)}
      />
    </div>
  );
}
