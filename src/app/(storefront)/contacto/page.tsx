import type { Metadata } from "next";
import Link from "next/link";
import { CatalogHeader } from "@/components/storefront/CatalogHeader";
import { DeliveryLabel } from "@/components/storefront/DeliveryLabel";
import { absoluteUrl } from "@/lib/site";

export function generateMetadata(): Metadata {
  return {
    title: "Contacto",
    description:
      "Escribinos por WhatsApp para consultas, pedidos y entregas de suplementos en Castelar y Zona Oeste.",
    alternates: { canonical: absoluteUrl("/contacto") },
  };
}

const QUESTIONS = [
  {
    title: "¿Hacen envíos?",
    answer: "Sí, a Castelar y Zona Oeste. Coordinamos el día y el horario por WhatsApp.",
  },
  {
    title: "¿Puedo retirar en el local?",
    answer: "Sí. Escribinos antes y te confirmamos cuándo pasar a buscarlo.",
  },
  {
    title: "¿Cómo pago?",
    answer: "Con Mercado Pago al comprar en la web, o en efectivo al recibirlo o retirarlo.",
  },
  {
    title: "¿Consultás por un pedido?",
    answer:
      "Tené a mano el número de pedido que te mostramos al comprar; así lo encontramos rápido.",
  },
];

export default function ContactPage() {
  return (
    <main className="flex flex-col gap-24">
      <CatalogHeader
        title="Contacto"
        description="La forma más rápida de hablar con nosotros es WhatsApp: consultas, pedidos, entregas y retiros."
      />

      <section
        aria-labelledby="whatsapp"
        className="grid items-center gap-8 lg:grid-cols-2 lg:gap-12"
      >
        <div className="reveal flex flex-col items-start gap-6">
          <h2 id="whatsapp" className="text-4xl font-extrabold tracking-tight sm:text-6xl">
            Escribinos por WhatsApp.
          </h2>
          <p className="text-xl leading-relaxed">
            Tocá el botón verde de WhatsApp, abajo a la derecha: te responde alguien del local.
            Contanos qué buscás, para qué entrenás o qué producto querés, y te ayudamos a armar el
            pedido.
          </p>
          <Link
            href="/productos"
            className="text-lg font-semibold text-primary-text underline-offset-4 hover:underline"
          >
            O mirá los productos primero ›
          </Link>
        </div>
        <div className="reveal">
          <DeliveryLabel />
        </div>
      </section>

      <section aria-labelledby="preguntas" className="flex flex-col gap-8">
        <h2 id="preguntas" className="text-4xl font-extrabold tracking-tight sm:text-6xl">
          Lo que más nos preguntan.
        </h2>
        <dl className="grid gap-4 md:grid-cols-2">
          {QUESTIONS.map((question) => (
            <div
              key={question.title}
              className="reveal flex flex-col gap-2 rounded-card bg-card p-8"
            >
              <dt className="text-2xl font-bold">{question.title}</dt>
              <dd className="text-lg">{question.answer}</dd>
            </div>
          ))}
        </dl>
      </section>
    </main>
  );
}
