import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { absoluteUrl } from "@/lib/site";
import { getPublishedPosts } from "@/server/blog/queries";

export function generateMetadata(): Metadata {
  return {
    title: "Blog de suplementación y entrenamiento",
    description:
      "Guías simples sobre creatina, proteínas y suplementos para entrenar mejor. Escritas desde Castelar, Zona Oeste.",
    alternates: { canonical: absoluteUrl("/blog") },
  };
}

const day = new Intl.DateTimeFormat("es-AR", {
  dateStyle: "long",
  timeZone: "America/Argentina/Buenos_Aires",
});

export default async function BlogPage() {
  const posts = await getPublishedPosts();

  return (
    <main className="flex flex-col gap-6">
      <h1 className="text-4xl font-extrabold tracking-tight">Blog</h1>
      {posts.length === 0 ? (
        <p className="text-fg-muted">Estamos preparando las primeras notas. Volvé pronto.</p>
      ) : (
        <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {posts.map((post) => (
            <li key={post.id} className="flex">
              <Link
                href={`/blog/${post.slug}`}
                className="flex w-full flex-col overflow-hidden rounded-card bg-card transition-colors hover:bg-inverse hover:text-on-inverse"
              >
                {post.coverImageUrl ? (
                  <div className="relative aspect-video w-full bg-muted">
                    <Image
                      src={post.coverImageUrl}
                      alt=""
                      fill
                      sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
                      className="object-cover"
                    />
                  </div>
                ) : null}
                <div className="flex flex-col gap-2 p-5">
                  <h2 className="text-xl font-bold leading-snug">{post.title}</h2>
                  {post.excerpt ? <p className="text-fg-muted">{post.excerpt}</p> : null}
                  <p className="text-sm text-fg-muted">
                    {day.format(post.publishedAt)} · {post.authorName}
                  </p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
