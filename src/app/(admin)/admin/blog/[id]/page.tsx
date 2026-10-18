import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import { BlogEditor, type BlogEditorActions } from "@/components/admin/BlogEditor";
import { toArgentinaInput } from "@/lib/schemas/banner";
import {
  createBlogPost,
  publishBlogPostNow,
  unpublishBlogPost,
  updateBlogPost,
} from "@/server/blog/mutations";
import { getPostForAdmin } from "@/server/blog/queries";

export const metadata: Metadata = { title: "Post" };

const actions: BlogEditorActions = {
  createBlogPost: createBlogPost as BlogEditorActions["createBlogPost"],
  updateBlogPost,
  publishBlogPostNow,
  unpublishBlogPost,
};

export default async function AdminBlogPostPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  if (id === "nuevo") {
    return (
      <section className="flex flex-col gap-6">
        <h1 className="text-3xl font-extrabold">Nuevo post</h1>
        <BlogEditor post={null} actions={actions} />
      </section>
    );
  }

  if (!z.uuid().safeParse(id).success) notFound();
  const post = await getPostForAdmin(id);
  if (!post) notFound();
  const nowMs = Date.now();
  const state = !post.publishedAt
    ? "draft"
    : post.publishedAt.getTime() > nowMs
      ? "scheduled"
      : "published";

  return (
    <section className="flex flex-col gap-6">
      <h1 className="text-3xl font-extrabold">{post.title}</h1>
      <BlogEditor
        post={{
          id: post.id,
          state,
          values: {
            title: post.title,
            slug: post.slug,
            body: post.body,
            seoTitle: post.seoTitle ?? "",
            seoDescription: post.seoDescription ?? "",
            coverImageUrl: post.coverImageUrl ?? "",
            authorName: post.authorName,
            publishedAt: toArgentinaInput(post.publishedAt),
          },
        }}
        actions={actions}
      />
    </section>
  );
}
