import type { Metadata } from "next";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatMoney } from "@/lib/money";
import {
  FULFILLMENT_LABEL,
  isOrderStatus,
  ORDER_STATUS_LABEL,
  ORDER_STATUSES,
  PAYMENT_METHOD_LABEL,
} from "@/lib/order-status";
import { listOrdersForAdmin } from "@/server/orders/queries";

export const metadata: Metadata = { title: "Pedidos" };

type SearchParams = Promise<{ estado?: string; pagina?: string }>;

function href(estado: string | null, pagina: number) {
  const params = new URLSearchParams();
  if (estado) params.set("estado", estado);
  if (pagina > 1) params.set("pagina", String(pagina));
  const query = params.toString();
  return query ? `/admin/pedidos?${query}` : "/admin/pedidos";
}

const dateFormat = new Intl.DateTimeFormat("es-AR", {
  day: "2-digit",
  month: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "America/Argentina/Buenos_Aires",
});

export default async function AdminOrdersPage({ searchParams }: { searchParams: SearchParams }) {
  const { estado, pagina } = await searchParams;
  const result = await listOrdersForAdmin({ status: estado, page: Number(pagina) || 1 });

  return (
    <section className="flex flex-col gap-6">
      <h1 className="text-3xl font-extrabold">Pedidos</h1>

      <nav aria-label="Filtrar por estado" className="flex flex-wrap gap-2">
        <Link
          href="/admin/pedidos"
          aria-current={result.status ? undefined : "page"}
          className="rounded-full border px-4 py-1.5 text-sm font-medium aria-[current=page]:bg-primary aria-[current=page]:text-primary-foreground"
        >
          Todos
        </Link>
        {ORDER_STATUSES.map((status) => (
          <Link
            key={status}
            href={href(status, 1)}
            aria-current={result.status === status ? "page" : undefined}
            className="rounded-full border px-4 py-1.5 text-sm font-medium aria-[current=page]:bg-primary aria-[current=page]:text-primary-foreground"
          >
            {ORDER_STATUS_LABEL[status]}
          </Link>
        ))}
      </nav>

      {result.orders.length === 0 ? (
        <p className="text-fg-muted">No hay pedidos para mostrar.</p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Fecha</TableHead>
              <TableHead>Cliente</TableHead>
              <TableHead>Entrega</TableHead>
              <TableHead>Pago</TableHead>
              <TableHead>Total</TableHead>
              <TableHead>Estado</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {result.orders.map((item) => (
              <TableRow key={item.id}>
                <TableCell>{dateFormat.format(item.createdAt)}</TableCell>
                <TableCell className="font-medium">
                  <Link className="underline" href={`/admin/pedidos/${item.id}`}>
                    {item.customerName}
                  </Link>
                  <span className="block text-sm text-fg-muted">{item.phone}</span>
                </TableCell>
                <TableCell>
                  {
                    FULFILLMENT_LABEL[
                      item.fulfillmentMode === "local_delivery" ? "local_delivery" : "pickup"
                    ]
                  }
                </TableCell>
                <TableCell>
                  {PAYMENT_METHOD_LABEL[item.paymentMethod === "cash" ? "cash" : "mercadopago"]}
                </TableCell>
                <TableCell>{formatMoney(item.totalCents, item.currency)}</TableCell>
                <TableCell>
                  <Badge variant={item.status === "cancelled" ? "destructive" : "secondary"}>
                    {isOrderStatus(item.status) ? ORDER_STATUS_LABEL[item.status] : item.status}
                  </Badge>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}

      <nav aria-label="Paginación" className="flex items-center justify-between text-sm">
        <span className="text-fg-muted">
          Página {result.page} de {result.pageCount} · {result.total} pedidos · {result.pageSize}{" "}
          por página
        </span>
        <span className="flex gap-3">
          {result.page > 1 ? (
            <Link className="underline" href={href(result.status, result.page - 1)}>
              ← Anterior
            </Link>
          ) : null}
          {result.page < result.pageCount ? (
            <Link className="underline" href={href(result.status, result.page + 1)}>
              Siguiente →
            </Link>
          ) : null}
        </span>
      </nav>
    </section>
  );
}
