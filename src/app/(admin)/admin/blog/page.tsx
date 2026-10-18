import type { Metadata } from "next";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { listPostsForAdmin } from "@/server/blog/queries";

export const metadata: Metadata = { title: "Blog" };

const day = new Intl.DateTimeFormat("es-AR", {
  dateStyle: "short",
  timeZone: "America/Argentina/Buenos_Aires",
});

export default async function AdminBlogPage() {
  const posts = await listPostsForAdmin();
  const nowMs = Date.now();

  return (
    <section className="flex flex-col gap-6">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-3xl font-extrabold">Blog</h1>
        <Link href="/admin/blog/nuevo" className={buttonVariants()}>
          Nuevo post
        </Link>
      </div>

      {posts.length === 0 ? (
        <p className="text-fg-muted">
          Todavía no escribiste posts. Tocá "Nuevo post" para empezar.
        </p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Título</TableHead>
              <TableHead>Estado</TableHead>
              <TableHead>Fecha</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {posts.map((post) => {
              const state = !post.publishedAt
                ? "Borrador"
                : post.publishedAt.getTime() > nowMs
                  ? "Programado"
                  : "Publicado";
              return (
                <TableRow key={post.id}>
                  <TableCell className="font-medium">
                    <Link className="underline" href={`/admin/blog/${post.id}`}>
                      {post.title}
                    </Link>
                  </TableCell>
                  <TableCell>
                    <Badge variant={state === "Publicado" ? "default" : "secondary"}>{state}</Badge>
                  </TableCell>
                  <TableCell>{post.publishedAt ? day.format(post.publishedAt) : "—"}</TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      )}
    </section>
  );
}
