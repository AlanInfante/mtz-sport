import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { OrderSummary } from "@/components/storefront/OrderSummary";
import { buttonVariants } from "@/components/ui/button";
import {
  FULFILLMENT_LABEL,
  isOrderStatus,
  ORDER_STATUS_LABEL,
  PAYMENT_METHOD_LABEL,
  timelineFor,
} from "@/lib/order-status";
import { getOrderByPublicToken } from "@/server/checkout/order";

// Guest order tracking: the opaque token in the URL is the only credential, so the page is private,
// per-request and never indexed.
export const metadata: Metadata = {
  title: "Estado de tu pedido",
  robots: { index: false, follow: false },
};

async function OrderContent({ params }: { params: Promise<{ token: string }> }) {
  await connection();
  const { token } = await params;
  const found = await getOrderByPublicToken(token);
  if (!found) notFound();
  const { order, lines } = found;

  const status = isOrderStatus(order.status) ? order.status : "pending_payment";
  const mode = order.fulfillmentMode === "local_delivery" ? "local_delivery" : "pickup";
  const steps = timelineFor(mode);
  const currentIndex = steps.indexOf(status);

  return (
    <div className="flex max-w-2xl flex-col gap-8">
      <section aria-labelledby="estado">
        <h2 id="estado" className="mb-3 text-xl font-semibold">
          Estado
        </h2>
        <p className="text-2xl font-extrabold" data-testid="order-status">
          {ORDER_STATUS_LABEL[status]}
        </p>
        {status === "cancelled" ? (
          <p className="mt-2 text-fg-muted">
            Este pedido fue cancelado. Escribinos si tenés dudas.
          </p>
        ) : (
          <ol className="mt-4 flex flex-col gap-2">
            {steps.map((step, index) => (
              <li
                key={step}
                aria-current={index === currentIndex ? "step" : undefined}
                className={index <= currentIndex ? "font-semibold" : "text-fg-muted"}
              >
                {index <= currentIndex ? "✓ " : "○ "}
                {ORDER_STATUS_LABEL[step]}
              </li>
            ))}
          </ol>
        )}
      </section>

      <section aria-labelledby="detalle">
        <h2 id="detalle" className="mb-3 text-xl font-semibold">
          Tu pedido
        </h2>
        <OrderSummary lines={lines} totalCents={order.totalCents} currency={order.currency} />
      </section>

      <section aria-labelledby="entrega" className="rounded-lg border bg-card p-4 text-sm">
        <h2 id="entrega" className="mb-2 font-semibold">
          Entrega y pago
        </h2>
        <dl className="grid grid-cols-label-value gap-x-4 gap-y-1">
          <dt className="text-fg-muted">Modalidad</dt>
          <dd>{FULFILLMENT_LABEL[mode]}</dd>
          {order.deliveryAddress ? (
            <>
              <dt className="text-fg-muted">Dirección</dt>
              <dd>{order.deliveryAddress}</dd>
            </>
          ) : null}
          <dt className="text-fg-muted">Pago</dt>
          <dd>{PAYMENT_METHOD_LABEL[order.paymentMethod === "cash" ? "cash" : "mercadopago"]}</dd>
        </dl>
      </section>

      <Link href="/productos" className={buttonVariants({ variant: "outline" })}>
        Seguir comprando
      </Link>
    </div>
  );
}

export default function OrderPage({ params }: { params: Promise<{ token: string }> }) {
  return (
    <main className="flex flex-col gap-6">
      <h1 className="text-4xl font-extrabold tracking-tight">Estado de tu pedido</h1>
      <Suspense fallback={<p className="text-fg-muted">Cargando tu pedido…</p>}>
        <OrderContent params={params} />
      </Suspense>
    </main>
  );
}
