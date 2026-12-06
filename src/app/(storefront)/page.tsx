import type { Metadata } from "next";
import Link from "next/link";
import { Carousel } from "@/components/storefront/Carousel";
import { ComboCard } from "@/components/storefront/ComboCard";
import { ProductCard } from "@/components/storefront/ProductCard";
import { TestimonialSection } from "@/components/storefront/TestimonialSection";
import { buttonVariants } from "@/components/ui/button";
import { absoluteUrl } from "@/lib/site";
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
    <section aria-labelledby={id} className="flex flex-col gap-4">
      <div className="flex items-end justify-between gap-4">
        <h2 id={id} className="text-3xl font-extrabold tracking-tight">
          {title}
        </h2>
        {href ? (
          <Link href={href.to} className="text-sm font-medium underline">
            {href.label}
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

  return (
    <main className="flex flex-col gap-14">
      {banners.length > 0 ? (
        <>
          <h1 className="sr-only">MTZ Sport — suplementos deportivos en Castelar y Zona Oeste</h1>
          <Carousel slides={banners} />
        </>
      ) : (
        <section className="flex flex-col items-start gap-6 py-12">
          <h1 className="max-w-2xl text-5xl font-extrabold leading-tight tracking-tight">
            Suplementos para entrenar en serio
          </h1>
          <p className="max-w-xl text-lg text-fg-muted">
            Creatina, proteínas, pre-entrenos y accesorios. Entrega en Castelar y Zona Oeste, o
            retirá en el local.
          </p>
          <Link href="/productos" className={buttonVariants({ size: "lg" })}>
            Ver productos
          </Link>
        </section>
      )}

      <Section id="categorias" title="Comprá por categoría">
        <ul className="flex flex-wrap gap-3">
          {categories
            .filter((category) => !category.isComboCategory)
            .map((category) => (
              <li key={category.id}>
                <Link
                  href={`/productos/${category.slug}`}
                  className="block rounded-xl border bg-card px-6 py-4 font-semibold hover:shadow-md"
                >
                  {category.name}
                </Link>
              </li>
            ))}
        </ul>
      </Section>

      {featuredCombos.length > 0 ? (
        <Section
          id="combos-destacados"
          title="Combos más vendidos"
          href={{ to: "/combos", label: "Ver todos los combos" }}
        >
          <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {featuredCombos.map((combo) => (
              <ComboCard key={combo.id} combo={combo} />
            ))}
          </ul>
        </Section>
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

      <TestimonialSection testimonials={testimonials} />
    </main>
  );
}
