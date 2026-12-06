import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { JsonLd } from "@/components/storefront/JsonLd";
import { MarkdownContent } from "@/components/storefront/MarkdownContent";
import { buildBreadcrumbJsonLd, truncateForMeta } from "@/lib/seo";
import { absoluteUrl, SITE_NAME } from "@/lib/site";
import { getPostBySlug, getPublishedPostSlugs } from "@/server/blog/queries";

// SEO pages block on purpose: price, availability and JSON-LD must be in the server HTML even with
// JavaScript off (.claude/rules/seo-agent-readable.md). A <Suspense> streaming shell would send a
// skeleton for any page not prerendered at build time, so this route opts out of instant-navigation
// validation instead.
export const instant = false;

type Props = { params: Promise<{ slug: string }> };

export async function generateStaticParams() {
  const slugs = await getPublishedPostSlugs();
  return slugs.map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const post = await getPostBySlug(slug);
  if (!post) return { title: "Nota no encontrada" };

  const title = post.seoTitle ?? post.title;
  const description = post.seoDescription ?? truncateForMeta(post.body.replace(/[#*_>`-]/g, ""));
  const url = absoluteUrl(`/blog/${post.slug}`);
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      type: "article",
      title,
      description,
      url,
      publishedTime: post.publishedAt.toISOString(),
      modifiedTime: post.updatedAt.toISOString(),
      images: post.coverImageUrl ? [post.coverImageUrl] : undefined,
    },
  };
}

const day = new Intl.DateTimeFormat("es-AR", {
  dateStyle: "long",
  timeZone: "America/Argentina/Buenos_Aires",
});

export default async function BlogPostPage({ params }: Props) {
  const { slug } = await params;
  const post = await getPostBySlug(slug);
  if (!post) notFound();

  const url = absoluteUrl(`/blog/${post.slug}`);
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: post.title,
    url,
    mainEntityOfPage: url,
    datePublished: post.publishedAt.toISOString(),
    dateModified: post.updatedAt.toISOString(),
    author: { "@type": "Organization", name: post.authorName },
    publisher: { "@type": "Organization", name: SITE_NAME },
    ...(post.coverImageUrl ? { image: [post.coverImageUrl] } : {}),
    ...(post.seoDescription ? { description: post.seoDescription } : {}),
  };

  return (
    <main className="mx-auto flex max-w-3xl flex-col gap-6">
      <JsonLd data={jsonLd} />
      <JsonLd
        data={buildBreadcrumbJsonLd([
          { name: "Inicio", path: "/" },
          { name: "Blog", path: "/blog" },
          { name: post.title, path: `/blog/${post.slug}` },
        ])}
      />

      <nav aria-label="Migas de pan" className="text-sm text-fg-muted">
        <Link href="/blog" className="hover:underline">
          Blog
        </Link>
      </nav>

      <article className="flex flex-col gap-6">
        <header className="flex flex-col gap-2">
          <h1 className="text-4xl font-extrabold leading-tight tracking-tight">{post.title}</h1>
          <p className="text-sm text-fg-muted">
            <time dateTime={post.publishedAt.toISOString()}>{day.format(post.publishedAt)}</time> ·{" "}
            {post.authorName}
          </p>
        </header>
        {post.coverImageUrl ? (
          <div className="relative aspect-video w-full overflow-hidden rounded-card bg-muted">
            <Image
              src={post.coverImageUrl}
              alt=""
              fill
              sizes="(min-width: 768px) 768px, 100vw"
              priority
              className="object-cover"
            />
          </div>
        ) : null}
        <MarkdownContent>{post.body}</MarkdownContent>
      </article>
    </main>
  );
}
