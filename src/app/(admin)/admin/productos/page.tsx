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
import { formatMoney } from "@/lib/money";
import { listProductsForAdmin } from "@/server/catalog/admin-queries";

export const metadata: Metadata = { title: "Productos" };

export default async function AdminProductsPage() {
  const products = await listProductsForAdmin();

  return (
    <section className="flex flex-col gap-6">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-3xl font-extrabold">Productos</h1>
        <Link href="/admin/productos/nuevo" className={buttonVariants()}>
          Nuevo producto
        </Link>
      </div>

      {products.length === 0 ? (
        <p className="text-fg-muted">
          Todavía no cargaste productos. Tocá "Nuevo producto" para empezar.
        </p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Producto</TableHead>
              <TableHead>Categoría</TableHead>
              <TableHead>Variantes</TableHead>
              <TableHead>Desde</TableHead>
              <TableHead>Estado</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {products.map((item) => (
              <TableRow key={item.id}>
                <TableCell className="font-medium">
                  <Link className="underline" href={`/admin/productos/${item.id}`}>
                    {item.name}
                  </Link>
                </TableCell>
                <TableCell>{item.categoryName}</TableCell>
                <TableCell>{item.variantCount}</TableCell>
                <TableCell>
                  {item.minPriceCents === null ? "—" : formatMoney(item.minPriceCents)}
                </TableCell>
                <TableCell>
                  <Badge variant={item.isPublished ? "default" : "secondary"}>
                    {item.isPublished ? "Publicado" : "Borrador"}
                  </Badge>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </section>
  );
}
