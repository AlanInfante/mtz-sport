import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { OrderStatusControls } from "@/components/admin/OrderStatusControls";
import { OrderSummary } from "@/components/storefront/OrderSummary";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import {
  FULFILLMENT_LABEL,
  isOrderStatus,
  ORDER_STATUS_LABEL,
  PAYMENT_METHOD_LABEL,
} from "@/lib/order-status";
import { changeOrderStatus, markCashOrderPaid } from "@/server/orders/fulfillment";
import { getOrderForAdmin } from "@/server/orders/queries";
import { receiptAvailable } from "@/server/orders/receipt";

export const metadata: Metadata = { title: "Pedido" };

const when = new Intl.DateTimeFormat("es-AR", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: "America/Argentina/Buenos_Aires",
});

export default async function AdminOrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const detail = await getOrderForAdmin(id);
  if (!detail) notFound();
  const { order, lines, history, hasCommittedStock } = detail;

  const status = isOrderStatus(order.status) ? order.status : "pending_payment";
  const mode = order.fulfillmentMode === "local_delivery" ? "local_delivery" : "pickup";
  const method = order.paymentMethod === "cash" ? "cash" : "mercadopago";

  return (
    <section className="flex flex-col gap-8">
      <div className="flex flex-wrap items-center gap-4">
        <h1 className="text-3xl font-extrabold">Pedido de {order.customerName}</h1>
        <Badge variant={status === "cancelled" ? "destructive" : "secondary"}>
          {ORDER_STATUS_LABEL[status]}
        </Badge>
      </div>

      <div className="grid gap-8 lg:grid-cols-2">
        <div className="flex flex-col gap-8">
          <section aria-labelledby="cliente" className="rounded-lg border bg-card p-4">
            <h2 id="cliente" className="mb-2 text-lg font-semibold">
              Cliente
            </h2>
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
              <dt className="text-fg-muted">Teléfono</dt>
              <dd>{order.phone}</dd>
              {order.email ? (
                <>
                  <dt className="text-fg-muted">Email</dt>
                  <dd>{order.email}</dd>
                </>
              ) : null}
              <dt className="text-fg-muted">Entrega</dt>
              <dd>{FULFILLMENT_LABEL[mode]}</dd>
              {order.deliveryAddress ? (
                <>
                  <dt className="text-fg-muted">Dirección</dt>
                  <dd>{order.deliveryAddress}</dd>
                </>
              ) : null}
              <dt className="text-fg-muted">Pago</dt>
              <dd>{PAYMENT_METHOD_LABEL[method]}</dd>
              <dt className="text-fg-muted">Fecha</dt>
              <dd>{when.format(order.createdAt)}</dd>
            </dl>
            {order.notes ? (
              <p className="mt-3 whitespace-pre-line rounded-md bg-muted p-3 text-sm">
                {order.notes}
              </p>
            ) : null}
          </section>

          <section aria-labelledby="productos">
            <h2 id="productos" className="mb-2 text-lg font-semibold">
              Productos
            </h2>
            <OrderSummary lines={lines} totalCents={order.totalCents} currency={order.currency} />
          </section>
        </div>

        <div className="flex flex-col gap-8">
          <section aria-labelledby="acciones">
            <h2 id="acciones" className="mb-2 text-lg font-semibold">
              Acciones
            </h2>
            <OrderStatusControls
              orderId={order.id}
              status={status}
              mode={mode}
              paymentMethod={method}
              hasCommittedStock={hasCommittedStock}
              changeStatus={changeOrderStatus}
              markCashPaid={markCashOrderPaid}
            />
            {receiptAvailable(order.status) ? (
              <Link
                href={`/admin/pedidos/${order.id}/comprobante`}
                className={`${buttonVariants({ variant: "outline" })} mt-3`}
              >
                Ver comprobante
              </Link>
            ) : null}
          </section>

          <section aria-labelledby="historial">
            <h2 id="historial" className="mb-2 text-lg font-semibold">
              Historial
            </h2>
            {history.length === 0 ? (
              <p className="text-sm text-fg-muted">Todavía no hubo cambios manuales.</p>
            ) : (
              <ul className="flex flex-col gap-2 text-sm">
                {history.map((entry) => (
                  <li key={entry.id} className="rounded-md border p-3">
                    <span className="font-medium">{entry.action}</span>
                    <span className="block text-fg-muted">{when.format(entry.createdAt)}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <Link href="/admin/pedidos" className="text-sm underline">
            ← Volver a pedidos
          </Link>
        </div>
      </div>
    </section>
  );
}
