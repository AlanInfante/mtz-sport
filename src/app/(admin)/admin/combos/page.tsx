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
import { listCombosForAdmin } from "@/server/combos/admin-queries";

export const metadata: Metadata = { title: "Combos" };

export default async function AdminCombosPage() {
  const combos = await listCombosForAdmin();

  return (
    <section className="flex flex-col gap-6">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-3xl font-extrabold">Combos</h1>
        <Link href="/admin/combos/nuevo" className={buttonVariants()}>
          Nuevo combo
        </Link>
      </div>

      {combos.length === 0 ? (
        <p className="text-fg-muted">
          Todavía no cargaste combos. Tocá "Nuevo combo" para empezar.
        </p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Combo</TableHead>
              <TableHead>Precio</TableHead>
              <TableHead>Productos</TableHead>
              <TableHead>Stock</TableHead>
              <TableHead>Estado</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {combos.map((item) => (
              <TableRow key={item.id}>
                <TableCell className="font-medium">
                  <Link className="underline" href={`/admin/combos/${item.id}`}>
                    {item.name}
                  </Link>
                  {item.isFeatured ? (
                    <Badge variant="outline" className="ml-2">
                      Destacado
                    </Badge>
                  ) : null}
                </TableCell>
                <TableCell>{formatMoney(item.priceCents, item.currency)}</TableCell>
                <TableCell>{item.itemCount}</TableCell>
                <TableCell>{item.stockQuantity}</TableCell>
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
