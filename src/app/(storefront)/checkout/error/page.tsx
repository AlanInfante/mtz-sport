import type { Metadata } from "next";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "No se pudo completar el pago",
  robots: { index: false, follow: false },
};

export default function CheckoutErrorPage() {
  return (
    <main className="flex max-w-2xl flex-col gap-6">
      <h1 className="text-4xl font-extrabold tracking-tight">No se pudo completar el pago</h1>
      <p className="text-lg text-fg-muted">
        No se cobró nada. Podés intentar de nuevo con otro medio de pago, o elegir pagar en efectivo
        al retirar o recibir tu pedido. Tu carrito sigue como lo dejaste. Si tenés dudas, escribinos
        con el botón de WhatsApp.
      </p>
      <div className="flex flex-wrap gap-3">
        <Link href="/checkout" className={buttonVariants({ size: "lg" })}>
          Volver al checkout
        </Link>
      </div>
    </main>
  );
}
