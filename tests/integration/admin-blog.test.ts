import { eq } from "drizzle-orm";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { MarkdownContent } from "../../src/components/storefront/MarkdownContent.tsx";
import { blogPost } from "../../src/db/schema.ts";
import { signInAsAdmin, startAuthServer, stopAuthServer } from "../support/admin-auth.ts";
import { clearRequestState } from "../support/cookie-jar.ts";
import { resetDb, testDb, testSql } from "../support/db.ts";

vi.mock("next/headers", () => import("../support/mock-next-headers.ts"));
vi.mock("next/cache", () => ({
  revalidateTag: vi.fn(),
  updateTag: vi.fn(),
  revalidatePath: vi.fn(),
  cacheTag: vi.fn(),
  cacheLife: vi.fn(),
}));
vi.mock("next/server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/server")>()),
  connection: async () => {},
}));

const post = {
  title: "Cómo tomar creatina",
  slug: "como-tomar-creatina",
  body: "## Dosis\n\n5g por día.",
};

describe("admin blog", () => {
  beforeAll(async () => {
    await startAuthServer();
  });

  beforeEach(async () => {
    clearRequestState();
    await resetDb();
  });

  afterAll(async () => {
    stopAuthServer();
    await testSql.end();
  });

  it("lists a published post publicly and keeps a draft out (null published_at = draft)", async () => {
    const m = await import("../../src/server/blog/mutations.ts");
    const q = await import("../../src/server/blog/queries.ts");
    await signInAsAdmin();

    const draft = await m.createBlogPost(post);
    if (!draft.ok) throw new Error("setup failed");
    expect(draft.data.publishedAt).toBeNull();
    expect(await q.getPublishedPosts()).toHaveLength(0);
    expect(await q.getPostBySlug(post.slug)).toBeNull();

    expect((await m.publishBlogPostNow(draft.data.id)).ok).toBe(true);
    const listed = await q.getPublishedPosts();
    expect(listed.map((p) => p.slug)).toEqual([post.slug]);
    expect((await q.getPostBySlug(post.slug))?.body).toContain("5g por día");

    expect((await m.unpublishBlogPost(draft.data.id)).ok).toBe(true);
    expect(await q.getPublishedPosts()).toHaveLength(0);
  });

  it("keeps scheduled (future-dated) posts out until their time comes", async () => {
    const m = await import("../../src/server/blog/mutations.ts");
    const q = await import("../../src/server/blog/queries.ts");
    await signInAsAdmin();

    await m.createBlogPost({ ...post, publishedAt: "2099-01-01T10:00" });
    await m.createBlogPost({
      title: "Ya publicado",
      slug: "ya-publicado",
      body: "Hola",
      publishedAt: "2020-01-01T10:00",
    });

    expect((await q.getPublishedPosts()).map((p) => p.slug)).toEqual(["ya-publicado"]);
    expect(await q.getPostBySlug(post.slug)).toBeNull();
  });

  it("orders the public list newest first", async () => {
    const m = await import("../../src/server/blog/mutations.ts");
    const q = await import("../../src/server/blog/queries.ts");
    await signInAsAdmin();
    await m.createBlogPost({
      title: "Viejo",
      slug: "viejo",
      body: "x",
      publishedAt: "2024-01-01T10:00",
    });
    await m.createBlogPost({
      title: "Nuevo",
      slug: "nuevo",
      body: "x",
      publishedAt: "2025-06-01T10:00",
    });

    expect((await q.getPublishedPosts()).map((p) => p.slug)).toEqual(["nuevo", "viejo"]);
  });

  it("updates and deletes posts, rejecting duplicate slugs and invalid input", async () => {
    const m = await import("../../src/server/blog/mutations.ts");
    await signInAsAdmin();
    const first = await m.createBlogPost(post);
    if (!first.ok) throw new Error("setup failed");

    const renamed = await m.updateBlogPost(first.data.id, { ...post, title: "Otro título" });
    expect(renamed.ok && renamed.data.title).toBe("Otro título");
    expect(await m.createBlogPost(post)).toMatchObject({ ok: false, error: { code: "conflict" } });

    for (const bad of [
      { ...post, slug: "Slug Malo" },
      { ...post, body: "   " },
      { ...post, title: "" },
      { ...post, coverImageUrl: "javascript:alert(1)" },
      { ...post, slug: "otro", publishedAt: "no-es-fecha" },
    ]) {
      expect(await m.createBlogPost(bad), JSON.stringify(bad)).toMatchObject({
        ok: false,
        error: { code: "validation" },
      });
    }

    expect((await m.deleteBlogPost(first.data.id)).ok).toBe(true);
    expect(await testDb.select().from(blogPost).where(eq(blogPost.id, first.data.id))).toHaveLength(
      0,
    );
  });

  it("returns the typed unauthorized error and writes nothing without an admin session", async () => {
    const m = await import("../../src/server/blog/mutations.ts");
    const { listPostsForAdmin } = await import("../../src/server/blog/queries.ts");
    const [existing] = await testDb
      .insert(blogPost)
      .values({ ...post })
      .returning();
    const id = existing?.id ?? "";

    for (const result of [
      await m.createBlogPost({ ...post, slug: "nuevo" }),
      await m.updateBlogPost(id, post),
      await m.publishBlogPostNow(id),
      await m.unpublishBlogPost(id),
      await m.deleteBlogPost(id),
    ]) {
      expect(result).toMatchObject({ ok: false, error: { code: "unauthorized" } });
    }
    await expect(listPostsForAdmin()).rejects.toMatchObject({ ok: false });
    expect(await testDb.select().from(blogPost)).toHaveLength(1);
  });
});

describe("Markdown rendering is safe", () => {
  const render = (markdown: string) =>
    renderToStaticMarkup(createElement(MarkdownContent, null, markdown));

  it("never injects raw HTML: tags are shown as text", () => {
    const html = render('hola <script>alert(1)</script> <img src=x onerror="alert(2)">');
    expect(html).not.toContain("<script");
    expect(html).not.toContain("<img");
    expect(html).toContain("&lt;script&gt;");
  });

  it("drops javascript: links and marks external ones nofollow/noopener", () => {
    const html = render(
      "[malo](javascript:alert(1)) [bueno](https://example.com) [interno](/combos)",
    );
    expect(html).not.toContain("javascript:");
    expect(html).toContain('href="https://example.com"');
    expect(html).toContain("noopener");
    expect(html).toContain('href="/combos"');
  });

  it("demotes # headings to h2 so the page keeps a single h1", () => {
    const html = render("# Título\n\n## Sub\n\ntexto **fuerte**");
    expect(html).not.toContain("<h1");
    expect(html).toContain("<h2>Título</h2>");
    expect(html).toContain("<strong>fuerte</strong>");
  });
});
