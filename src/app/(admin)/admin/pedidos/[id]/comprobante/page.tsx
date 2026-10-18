import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { PrintButton } from "@/components/admin/PrintButton";
import { getReceipt } from "@/server/orders/receipt";

export const metadata: Metadata = { title: "Comprobante" };

const date = new Intl.DateTimeFormat("es-AR", {
  dateStyle: "long",
  timeZone: "America/Argentina/Buenos_Aires",
});

export default async function ReceiptPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const receipt = await getReceipt(id);
  if (!receipt) notFound();

  return (
    <article className="mx-auto flex max-w-xl flex-col gap-6 rounded-xl border bg-card p-8 print:border-0 print:p-0">
      <header className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold">MTZ Sport</h1>
          <p className="text-sm text-fg-muted">Comprobante interno</p>
        </div>
        <div className="text-right text-sm">
          <p className="font-semibold">N° {receipt.number}</p>
          <p className="text-fg-muted">{date.format(receipt.issuedAt)}</p>
        </div>
      </header>

      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
        <dt className="text-fg-muted">Cliente</dt>
        <dd>
          {receipt.customerName} · {receipt.phone}
        </dd>
        <dt className="text-fg-muted">Entrega</dt>
        <dd>
          {receipt.fulfillment}
          {receipt.deliveryAddress ? ` — ${receipt.deliveryAddress}` : ""}
        </dd>
        <dt className="text-fg-muted">Pago</dt>
        <dd>{receipt.paymentMethod}</dd>
      </dl>

      <table className="w-full text-sm">
        <thead>
          <tr className="border-b text-left">
            <th className="py-2 font-semibold">Producto</th>
            <th className="py-2 text-right font-semibold">Cant.</th>
            <th className="py-2 text-right font-semibold">Precio</th>
            <th className="py-2 text-right font-semibold">Subtotal</th>
          </tr>
        </thead>
        <tbody>
          {receipt.lines.map((line) => (
            <tr key={`${line.name}-${line.unitPrice}`} className="border-b">
              <td className="py-2">{line.name}</td>
              <td className="py-2 text-right">{line.quantity}</td>
              <td className="py-2 text-right">{line.unitPrice}</td>
              <td className="py-2 text-right">{line.lineTotal}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <p className="flex justify-between text-lg">
        <span className="font-semibold">Total</span>
        <span className="text-2xl font-extrabold">{receipt.total}</span>
      </p>
      <p className="text-xs text-fg-muted">Este comprobante es interno y no es una factura.</p>

      <div className="flex gap-3 print:hidden">
        <PrintButton />
        <Link href={`/admin/pedidos/${id}`} className="self-center text-sm underline">
          ← Volver al pedido
        </Link>
      </div>
    </article>
  );
}
