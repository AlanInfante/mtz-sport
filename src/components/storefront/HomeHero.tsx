import Image from "next/image";
import Link from "next/link";

const FACTS = [
  { term: "Pagás como quieras", detail: "Mercado Pago o efectivo" },
  { term: "Te lo llevamos", detail: "Castelar y Zona Oeste" },
  { term: "O lo retirás", detail: "En el local, coordinado por WhatsApp" },
];

/** First screen of the home: what the shop sells, where it delivers, and the way into the catalog. */
export function HomeHero() {
  return (
    <section aria-labelledby="hero-title" className="bleed -mt-8 bg-inverse text-on-inverse">
      <div className="grid items-center gap-8 py-12 lg:grid-cols-hero lg:gap-12 lg:py-16">
        <h1
          id="hero-title"
          className="animate-rise text-4xl leading-none font-extrabold tracking-tight sm:text-6xl sm:uppercase lg:col-span-2 lg:text-8xl"
        >
          Suplementos para
          <br className="hidden lg:block" /> entrenar{" "}
          <span className="text-primary-text">en serio</span>
        </h1>
        <div className="flex animate-rise flex-col items-start gap-8">
          <p className="max-w-xl text-lg sm:text-xl">
            Creatina, proteínas, pre-entrenos y accesorios. Te lo llevamos en Castelar y Zona Oeste,
            o lo retirás en el local.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/productos"
              className="rounded-lg bg-primary px-8 py-4 font-bold text-primary-fg uppercase transition-colors hover:bg-primary/85"
            >
              Ver productos
            </Link>
            <Link
              href="/combos"
              className="rounded-lg bg-inverse-raised px-8 py-4 font-bold uppercase transition-colors hover:bg-on-inverse hover:text-inverse"
            >
              Ver combos
            </Link>
          </div>
          <dl className="grid w-full gap-6 pt-4 sm:grid-cols-3">
            {FACTS.map((fact) => (
              <div key={fact.term} className="flex flex-col gap-1">
                <dt className="font-bold">{fact.term}</dt>
                <dd className="text-on-inverse-muted">{fact.detail}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div className="relative aspect-4/3 w-full overflow-hidden rounded-card">
          <Image
            src="/fotos/hero-sentadilla.jpg"
            alt="Un atleta de espaldas baja en una sentadilla con la barra cargada de discos, en blanco y negro"
            fill
            priority
            sizes="(min-width: 1024px) 40vw, 100vw"
            className="object-cover object-center"
          />
        </div>
      </div>
    </section>
  );
}
