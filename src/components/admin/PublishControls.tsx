"use client";

import { useState, useTransition } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { Result } from "@/lib/result";

export function PublishControls({
  isPublished,
  onPublish,
  onUnpublish,
}: {
  isPublished: boolean;
  onPublish: () => Promise<Result<unknown>>;
  onUnpublish: () => Promise<Result<unknown>>;
}) {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  return (
    <div className="flex flex-wrap items-center gap-4">
      <Badge variant={isPublished ? "default" : "secondary"}>
        {isPublished ? "Publicado" : "Borrador"}
      </Badge>
      <Button
        disabled={pending}
        variant={isPublished ? "outline" : "default"}
        onClick={() => {
          setError(null);
          startTransition(async () => {
            const result = await (isPublished ? onUnpublish() : onPublish());
            if (!result.ok) setError(result.error.message);
          });
        }}
      >
        {isPublished ? "Despublicar" : "Publicar"}
      </Button>
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}
