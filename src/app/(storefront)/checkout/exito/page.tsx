import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { AutoRefresh } from "@/components/storefront/AutoRefresh";
import { OrderSummary } from "@/components/storefront/OrderSummary";
import { buttonVariants } from "@/components/ui/button";
import { absoluteUrl } from "@/lib/site";
import { getOrderByPublicToken } from "@/server/checkout/order";

export const metadata: Metadata = {
  title: "¡Gracias por tu compra!",
  robots: { index: false, follow: false },
};

async function SuccessContent({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  await connection();
  const { token } = await searchParams;
  const found = token ? await getOrderByPublicToken(token) : null;

  if (!found) {
    return (
      <div className="flex flex-col items-start gap-4">
        <p className="text-lg">
          No encontramos ese pedido. Si pagaste, te vamos a avisar por WhatsApp.
        </p>
        <Link href="/productos" className={buttonVariants()}>
          Seguir comprando
        </Link>
      </div>
    );
  }

  const { order, lines } = found;
  const orderPath = `/pedido/${order.publicToken}`;
  const confirmingPayment =
    order.paymentMethod === "mercadopago" && order.status === "pending_payment";

  return (
    <div className="flex max-w-2xl flex-col gap-6">
      {confirmingPayment ? <AutoRefresh /> : null}
      <p className="text-lg">
        {order.paymentMethod === "cash"
          ? "Recibimos tu pedido. Pagás en efectivo cuando lo retirás o lo recibís."
          : confirmingPayment
            ? "Estamos confirmando tu pago con Mercado Pago. Puede demorar unos minutos; esta página se actualiza sola."
            : "¡Tu pago fue acreditado! Ya estamos preparando tu pedido."}
      </p>
      <OrderSummary lines={lines} totalCents={order.totalCents} currency={order.currency} />
      <div className="rounded-lg border bg-card p-4 text-sm">
        <p className="mb-1 font-semibold">Seguí tu pedido en cualquier momento con este link:</p>
        <Link href={orderPath} className="break-all underline" data-testid="order-link">
          {absoluteUrl(orderPath)}
        </Link>
        <p className="mt-2 text-fg-muted">
          Guardalo: es la única forma de ver el estado de tu pedido.
        </p>
      </div>
      <Link href="/productos" className={buttonVariants({ variant: "outline" })}>
        Seguir comprando
      </Link>
    </div>
  );
}

export default function CheckoutSuccessPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  return (
    <main className="flex flex-col gap-6">
      <h1 className="text-4xl font-extrabold tracking-tight">¡Gracias por tu compra!</h1>
      <Suspense fallback={<p className="text-fg-muted">Cargando tu pedido…</p>}>
        <SuccessContent searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
