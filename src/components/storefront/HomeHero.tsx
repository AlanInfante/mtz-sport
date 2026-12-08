import Image from "next/image";
import Link from "next/link";
import type { CSSProperties } from "react";

const HEADLINE = ["Suplementos", "para", "entrenar", "en", "serio"];

const FACTS = [
  { term: "Pagás como quieras", detail: "Mercado Pago o efectivo" },
  { term: "Te lo llevamos", detail: "Castelar y Zona Oeste" },
  { term: "O lo retirás", detail: "En el local, coordinado por WhatsApp" },
];

/**
 * First screen of the home: the headline rises word by word on the left (the page's one load-time
 * moment), the shop's own photo fills the right column, so both are on screen before any scroll.
 */
export function HomeHero() {
  return (
    <section
      aria-labelledby="hero-title"
      className="bleed -mt-8 overflow-hidden bg-inverse py-12 text-on-inverse sm:py-16"
    >
      <div className="grid items-stretch gap-12 lg:grid-cols-hero lg:gap-16">
        <div className="flex flex-col justify-center gap-8">
          <h1
            id="hero-title"
            className="text-5xl leading-none font-extrabold tracking-tighter text-balance sm:text-7xl xl:text-8xl"
          >
            {HEADLINE.map((word, index) => (
              <span key={word}>
                <span className="word-rise" style={{ "--i": index } as CSSProperties}>
                  {word}
                </span>{" "}
              </span>
            ))}
          </h1>
          <p
            className="max-w-xl animate-rise text-lg text-on-inverse-muted sm:text-xl"
            style={{ animationDelay: "400ms" }}
          >
            Creatina, proteínas, pre-entrenos y accesorios. Te lo llevamos en Castelar y Zona Oeste,
            o lo retirás en el local.
          </p>
          <div
            className="flex animate-rise flex-wrap items-center gap-6"
            style={{ animationDelay: "550ms" }}
          >
            <Link
              href="/productos"
              className="rounded-full bg-primary px-8 py-3 text-lg font-semibold text-primary-fg transition-transform hover:scale-105 active:scale-95"
            >
              Ver productos
            </Link>
            <Link
              href="/combos"
              className="text-lg font-semibold text-on-inverse underline decoration-primary decoration-2 underline-offset-8 hover:decoration-on-inverse"
            >
              Ver combos
            </Link>
          </div>

          {/* Phones skip this row: the ribbon above and the delivery section below say the same. */}
          <dl className="mt-4 hidden grid-cols-3 gap-8 border-t border-on-inverse/15 pt-8 sm:grid">
            {FACTS.map((fact) => (
              <div key={fact.term} className="flex flex-col gap-1">
                <dt className="font-bold">{fact.term}</dt>
                <dd className="text-sm text-on-inverse-muted">{fact.detail}</dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="relative aspect-4/3 w-full overflow-hidden rounded-card lg:aspect-auto lg:min-h-128">
          <Image
            src="/fotos/hero-sentadilla.jpg"
            alt="Un atleta de espaldas baja en una sentadilla con la barra cargada de discos, en blanco y negro"
            fill
            priority
            sizes="(min-width: 1280px) 520px, (min-width: 1024px) 42vw, 100vw"
            className="ken-burns object-cover object-center"
          />
        </div>
      </div>
    </section>
  );
}
