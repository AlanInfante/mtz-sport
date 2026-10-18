import type { Metadata } from "next";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { getEnv } from "@/lib/env";
import { buildWhatsAppLink, GENERIC_GREETING } from "@/lib/whatsapp";

export const metadata: Metadata = {
  title: "No se pudo completar el pago",
  robots: { index: false, follow: false },
};

export default function CheckoutErrorPage() {
  const whatsappHref = buildWhatsAppLink(getEnv().NEXT_PUBLIC_WHATSAPP_NUMBER, GENERIC_GREETING);
  return (
    <main className="flex max-w-2xl flex-col gap-6">
      <h1 className="text-4xl font-extrabold tracking-tight">No se pudo completar el pago</h1>
      <p className="text-lg text-fg-muted">
        No se cobró nada. Podés intentar de nuevo con otro medio de pago, o elegir pagar en efectivo
        al retirar o recibir tu pedido. Tu carrito sigue como lo dejaste.
      </p>
      <div className="flex flex-wrap gap-3">
        <Link href="/checkout" className={buttonVariants({ size: "lg" })}>
          Volver al checkout
        </Link>
        <a
          href={whatsappHref}
          target="_blank"
          rel="noopener noreferrer"
          className={buttonVariants({ variant: "outline", size: "lg" })}
        >
          Consultar por WhatsApp
        </a>
      </div>
    </main>
  );
}
