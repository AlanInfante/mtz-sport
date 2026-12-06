import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { CheckoutForm } from "@/components/storefront/CheckoutForm";
import { buttonVariants } from "@/components/ui/button";
import { getEnv } from "@/lib/env";
import { formatMoney } from "@/lib/money";
import { buildWhatsAppLink, GENERIC_GREETING } from "@/lib/whatsapp";
import { getCartViewByToken } from "@/server/cart/cart";
import { CART_COOKIE_NAME } from "@/server/cart/constants";
import { placeOrderAction } from "./actions.ts";

export const metadata: Metadata = {
  title: "Finalizar compra",
  robots: { index: false, follow: false },
};

async function CheckoutContent() {
  await connection();
  const token = (await cookies()).get(CART_COOKIE_NAME)?.value;
  const view = await getCartViewByToken(token);
  const whatsappHref = buildWhatsAppLink(getEnv().NEXT_PUBLIC_WHATSAPP_NUMBER, GENERIC_GREETING);

  if (view.lines.length === 0) {
    return (
      <div className="flex flex-col items-start gap-4">
        <p className="text-lg font-semibold">Tu carrito está vacío</p>
        <Link href="/productos" className={buttonVariants()}>
          Ver catálogo
        </Link>
      </div>
    );
  }

  const blocked = view.lines.some((line) => !line.purchasable);

  return (
    <div className="grid gap-10 lg:grid-cols-checkout">
      <div className="flex flex-col gap-4">
        {blocked ? (
          <div
            role="alert"
            className="rounded-input bg-destructive/10 p-4 font-semibold text-destructive"
          >
            Algunos productos de tu carrito ya no están disponibles.{" "}
            <Link href="/carrito" className="underline">
              Revisá tu carrito
            </Link>
            .
          </div>
        ) : null}
        <CheckoutForm
          placeOrder={placeOrderAction}
          whatsappHref={whatsappHref}
          disabled={blocked}
        />
      </div>

      <aside aria-labelledby="resumen" className="h-fit rounded-card bg-card p-6">
        <h2 id="resumen" className="mb-4 text-xl font-semibold">
          Tu pedido
        </h2>
        <ul className="flex flex-col gap-3">
          {view.lines.map((line) => (
            <li key={line.id} className="flex justify-between gap-3 text-sm">
              <span>
                {line.quantity} × {line.name}
                {line.optionLabel ? (
                  <span className="block text-fg-muted">{line.optionLabel}</span>
                ) : null}
              </span>
              <span className="font-semibold">
                {formatMoney(line.lineTotalCents, line.currency)}
              </span>
            </li>
          ))}
        </ul>
        <p className="mt-4 flex justify-between rounded-input bg-inverse px-4 py-3 text-lg text-on-inverse">
          <span className="font-semibold">Total</span>
          <span className="text-2xl font-extrabold">
            {formatMoney(view.totalCents, view.currency)}
          </span>
        </p>
        <Link href="/carrito" className="mt-4 inline-block text-sm underline">
          Editar carrito
        </Link>
      </aside>
    </div>
  );
}

export default function CheckoutPage() {
  return (
    <main className="flex flex-col gap-6">
      <h1 className="text-4xl font-extrabold tracking-tight">Finalizar compra</h1>
      <Suspense fallback={<p className="text-fg-muted">Cargando…</p>}>
        <CheckoutContent />
      </Suspense>
    </main>
  );
}
