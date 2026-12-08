const STATEMENT =
  "Elegís lo que necesitás. Pagás con Mercado Pago o en efectivo. Coordinamos por WhatsApp, y lo retirás en Castelar o te lo llevamos a tu casa en Zona Oeste.";

/**
 * How buying works, said once in large type that lights up word by word as it crosses the screen,
 * then who you talk to and how to ask.
 */
export function LocalDeliverySection() {
  return (
    <section aria-labelledby="entrega" className="flex flex-col gap-8">
      <h2 id="entrega" className="reveal text-4xl font-extrabold tracking-tight sm:text-5xl">
        Comprar es así de simple
      </h2>
      <p className="max-w-5xl text-2xl leading-snug font-bold tracking-tight sm:text-4xl">
        {STATEMENT.split(" ").map((word, index) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: fixed copy whose words can repeat
          <span key={index}>
            <span className="scroll-light">{word}</span>{" "}
          </span>
        ))}
      </p>
      <p className="reveal max-w-2xl border-l-4 border-primary pl-6 text-xl leading-snug text-fg-muted">
        Somos de Castelar. Hablás directo con nosotros, sin intermediarios, y acordamos el día y el
        horario que te quedan cómodos. Escribinos con el botón verde de WhatsApp.
      </p>
    </section>
  );
}
