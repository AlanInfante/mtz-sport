import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { BrandShelf } from "@/components/storefront/BrandShelf";
import { CatalogHeader } from "@/components/storefront/CatalogHeader";
import { absoluteUrl } from "@/lib/site";
import { getPublishedProducts } from "@/server/catalog/queries";

// Reads the live catalog for the brand shelves, so it renders on the server like the listings.
export const instant = false;

export function generateMetadata(): Metadata {
  return {
    title: "Sobre nosotros",
    description:
      "MTZ Sport es una tienda de suplementos deportivos de Castelar: Star Nutrition, ENA y Gentech, con entrega en Zona Oeste.",
    alternates: { canonical: absoluteUrl("/sobre-nosotros") },
  };
}

const WAYS = [
  {
    title: "Pagás como quieras",
    detail: "Con Mercado Pago al hacer el pedido, o en efectivo cuando lo recibís o lo retirás.",
  },
  {
    title: "Te lo llevamos o lo retirás",
    detail: "Entregamos en Castelar y Zona Oeste. Si preferís, lo pasás a buscar por el local.",
  },
  {
    title: "Hablás con nosotros",
    detail:
      "Cada pedido se coordina por WhatsApp, con una persona del local, no con un call center.",
  },
];

export default async function AboutPage() {
  const products = await getPublishedProducts();

  // One shelf per brand the shop really carries, in the order of how much of it there is.
  const brands = [...new Set(products.map((product) => product.brand))]
    .filter((brand): brand is string => Boolean(brand))
    .map((brand) => ({ brand, items: products.filter((product) => product.brand === brand) }))
    .filter((shelf) => shelf.items.some((product) => product.primaryImageUrl))
    .sort((a, b) => b.items.length - a.items.length);

  return (
    <main className="flex flex-col gap-24">
      <CatalogHeader
        title="Sobre nosotros"
        description="Somos MTZ Sport, una tienda de suplementos deportivos de Castelar. Vendemos las marcas que ya conocés y te las acercamos a tu casa en Zona Oeste."
      />

      <section aria-labelledby="quienes" className="reveal grid items-center gap-12 lg:grid-cols-2">
        <div className="relative aspect-4/3 overflow-hidden rounded-card">
          <Image
            src="/fotos/hero-sentadilla.jpg"
            alt="Un atleta de espaldas baja en una sentadilla con la barra cargada de discos, en blanco y negro"
            fill
            sizes="(min-width: 1024px) 600px, 100vw"
            className="object-cover"
          />
        </div>
        <div className="flex flex-col gap-6">
          <h2 id="quienes" className="text-4xl font-extrabold tracking-tight sm:text-6xl">
            Del barrio, para el que entrena.
          </h2>
          <p className="text-xl leading-relaxed">
            MTZ Sport es un local de Castelar. La idea es simple: que conseguir creatina, proteína o
            un pre-entreno en Zona Oeste no sea un trámite. Productos de marcas reconocidas, precios
            a la vista y alguien que te contesta cuando tenés una duda.
          </p>
          <p className="text-xl leading-relaxed">
            Si no sabés qué te conviene, preguntanos: te decimos qué sirve para lo que buscás y qué
            no hace falta.
          </p>
        </div>
      </section>

      {brands.length > 0 ? (
        <section aria-labelledby="marcas" className="flex flex-col gap-8">
          <h2 id="marcas" className="text-4xl font-extrabold tracking-tight sm:text-6xl">
            Las marcas que trabajamos.
          </h2>
          <div className="flex flex-col gap-4">
            {brands.map((shelf) => (
              <BrandShelf key={shelf.brand} brand={shelf.brand} products={shelf.items} />
            ))}
          </div>
        </section>
      ) : null}

      <section aria-labelledby="como" className="flex flex-col gap-8">
        <h2 id="como" className="text-4xl font-extrabold tracking-tight sm:text-6xl">
          Cómo trabajamos.
        </h2>
        <ul className="grid gap-4 md:grid-cols-3">
          {WAYS.map((way) => (
            <li key={way.title} className="reveal flex flex-col gap-3 rounded-card bg-card p-8">
              <h3 className="text-2xl font-bold">{way.title}</h3>
              <p className="text-lg">{way.detail}</p>
            </li>
          ))}
        </ul>
      </section>

      <section
        aria-labelledby="hablemos"
        className="bleed flex flex-col items-center gap-6 bg-inverse py-24 text-center text-on-inverse"
      >
        <h2 id="hablemos" className="text-4xl font-extrabold tracking-tight sm:text-6xl">
          ¿Tenés una duda? Escribinos.
        </h2>
        <div className="flex flex-wrap items-center justify-center gap-6">
          <Link
            href="/contacto"
            className="rounded-full bg-primary px-8 py-3 text-lg font-semibold text-primary-fg transition-transform hover:scale-105 active:scale-95"
          >
            Ir a contacto
          </Link>
        </div>
      </section>
    </main>
  );
}
