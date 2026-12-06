import Image from "next/image";

const STEPS = [
  {
    title: "Armás el pedido acá",
    detail: "Elegís productos o combos y pagás con Mercado Pago, o elegís pagar en efectivo.",
  },
  {
    title: "Coordinamos por WhatsApp",
    detail: "Te escribimos para acordar el día y el horario que te quedan cómodos.",
  },
  {
    title: "Lo retirás o te lo llevamos",
    detail: "Retiro en el local de Castelar o entrega en tu casa en Zona Oeste.",
  },
];

/** The shop's local promise, shown on the map of the place it delivers to. */
export function LocalDeliverySection({ whatsappHref }: { whatsappHref: string }) {
  return (
    <section aria-labelledby="entrega" className="reveal grid gap-8 lg:grid-cols-2 lg:gap-12">
      <div className="grid grid-cols-2 gap-4">
        <div className="relative aspect-3/4 overflow-hidden rounded-card bg-inverse">
          <Image
            src="/mundo/castelar-buenos-aires-mapa-localidad.png"
            alt="Mapa del partido de Morón con la localidad de Castelar marcada en rojo"
            fill
            sizes="(min-width: 1024px) 20vw, 50vw"
            className="object-contain p-4"
          />
        </div>
        <div className="relative aspect-3/4 overflow-hidden rounded-card">
          <Image
            src="/mundo/competition-kettlebells-8-24-kilos.jpg"
            alt="Pesas rusas de competición de colores, de 8 a 24 kilos, sobre el pasto"
            fill
            sizes="(min-width: 1024px) 20vw, 50vw"
            className="object-cover"
          />
        </div>
      </div>
      <div className="flex flex-col justify-center gap-8">
        <h2
          id="entrega"
          className="text-3xl leading-tight font-extrabold tracking-tight sm:text-5xl"
        >
          Desde Castelar a Zona Oeste
        </h2>
        <p className="text-lg">
          Somos de Castelar. Hablás directo con nosotros y coordinamos la entrega en tu zona, sin
          intermediarios.
        </p>
        <dl className="flex flex-col gap-6">
          {STEPS.map((step) => (
            <div key={step.title} className="flex flex-col gap-1 border-l-4 border-primary pl-4">
              <dt className="text-xl font-bold">{step.title}</dt>
              <dd className="text-fg-muted">{step.detail}</dd>
            </div>
          ))}
        </dl>
        <a
          href={whatsappHref}
          target="_blank"
          rel="noopener noreferrer"
          className="self-start rounded-lg bg-success px-6 py-3 font-bold text-success-fg transition-opacity hover:opacity-90"
        >
          Consultar por WhatsApp
        </a>
      </div>
    </section>
  );
}
