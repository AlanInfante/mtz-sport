import type { Metadata } from "next";
import Link from "next/link";
import { Carousel } from "@/components/storefront/Carousel";
import { CategoryTiles } from "@/components/storefront/CategoryTiles";
import { ComboCard } from "@/components/storefront/ComboCard";
import { HomeHero } from "@/components/storefront/HomeHero";
import { LocalDeliverySection } from "@/components/storefront/LocalDeliverySection";
import { ProductCard } from "@/components/storefront/ProductCard";
import { ProteinCalculator } from "@/components/storefront/ProteinCalculator";
import { TestimonialSection } from "@/components/storefront/TestimonialSection";
import { getEnv } from "@/lib/env";
import { absoluteUrl } from "@/lib/site";
import { buildWhatsAppLink, GENERIC_GREETING } from "@/lib/whatsapp";
import { getActiveBanners } from "@/server/banners/queries";
import { getCategories, getNewProducts, getPublishedCombos } from "@/server/catalog/queries";
import { getPublishedTestimonials } from "@/server/testimonials/queries";

// SEO pages block on purpose: price, availability and JSON-LD must be in the server HTML even with
// JavaScript off (.claude/rules/seo-agent-readable.md). A <Suspense> streaming shell would send a
// skeleton for any page not prerendered at build time, so this route opts out of instant-navigation
// validation instead.
export const instant = false;

export function generateMetadata(): Metadata {
  return {
    title: { absolute: "MTZ Sport | Suplementos deportivos en Castelar y Zona Oeste" },
    description:
      "Creatina, proteínas, pre-entrenos y accesorios. Entrega en Castelar y Zona Oeste o retiro en el local. Pagá con Mercado Pago o en efectivo.",
    alternates: { canonical: absoluteUrl("/") },
  };
}

function Section({
  id,
  title,
  href,
  children,
}: {
  id: string;
  title: string;
  href?: { to: string; label: string };
  children: React.ReactNode;
}) {
  return (
    <section aria-labelledby={id} className="reveal flex flex-col gap-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h2 id={id} className="text-3xl font-extrabold tracking-tight sm:text-5xl sm:uppercase">
          {title}
        </h2>
        {href ? (
          <Link
            href={href.to}
            className="font-semibold text-primary-text underline-offset-4 hover:underline"
          >
            {href.label} →
          </Link>
        ) : null}
      </div>
      {children}
    </section>
  );
}

export default async function HomePage() {
  const [banners, featuredCombos, newProducts, categories, testimonials] = await Promise.all([
    getActiveBanners(),
    getPublishedCombos(true),
    getNewProducts(8),
    getCategories(),
    getPublishedTestimonials(),
  ]);
  const productCategories = categories.filter((category) => !category.isComboCategory);
  const proteinCategory = productCategories.find((category) => category.slug.startsWith("protein"));
  const whatsappHref = buildWhatsAppLink(getEnv().NEXT_PUBLIC_WHATSAPP_NUMBER, GENERIC_GREETING);

  return (
    <main className="flex flex-col gap-24">
      <HomeHero />

      {banners.length > 0 ? <Carousel slides={banners} /> : null}

      <Section id="categorias" title="Comprá por categoría">
        <CategoryTiles categories={productCategories} />
      </Section>

      {featuredCombos.length > 0 ? (
        <section
          aria-labelledby="combos-destacados"
          className="bleed bg-inverse py-16 text-on-inverse"
        >
          <div className="reveal grid gap-8 lg:grid-cols-3 lg:gap-12">
            <div className="flex flex-col items-start gap-6">
              <h2
                id="combos-destacados"
                className="text-3xl leading-tight font-extrabold tracking-tight sm:text-5xl sm:uppercase"
              >
                Combos más vendidos
              </h2>
              <p className="text-lg">
                Lo que se suele comprar junto, armado de antemano y más barato que por separado.
              </p>
              <Link
                href="/combos"
                className="rounded-lg bg-primary px-6 py-3 font-bold text-primary-fg uppercase transition-colors hover:bg-primary/85"
              >
                Ver todos los combos
              </Link>
            </div>
            <ul className="grid grid-cols-2 gap-4 lg:col-span-2">
              {featuredCombos.slice(0, 4).map((combo) => (
                <ComboCard key={combo.id} combo={combo} />
              ))}
            </ul>
          </div>
        </section>
      ) : null}

      {newProducts.length > 0 ? (
        <Section
          id="nuevos"
          title="Nuevos"
          href={{ to: "/productos", label: "Ver todos los productos" }}
        >
          <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {newProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </ul>
        </Section>
      ) : null}

      <section aria-labelledby="proteina" className="bleed bg-primary py-16 text-primary-fg">
        <div className="grid items-center gap-8 lg:grid-cols-2 lg:gap-12">
          <div className="flex flex-col gap-6">
            <h2
              id="proteina"
              className="text-3xl leading-tight font-extrabold tracking-tight sm:text-5xl sm:uppercase"
            >
              ¿Cuánta proteína necesitás?
            </h2>
            <p className="max-w-lg text-lg">
              Escribí tu peso y te decimos el rango diario que se recomienda para quien entrena
              fuerza. Después elegís cómo completarlo.
            </p>
          </div>
          <ProteinCalculator
            proteinHref={proteinCategory ? `/productos/${proteinCategory.slug}` : "/productos"}
          />
        </div>
      </section>

      <LocalDeliverySection whatsappHref={whatsappHref} />

      <TestimonialSection testimonials={testimonials} />
    </main>
  );
}
