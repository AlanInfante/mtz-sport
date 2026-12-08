import type { Metadata } from "next";
import Link from "next/link";
import { Carousel } from "@/components/storefront/Carousel";
import { type CategoryTile, CategoryTiles } from "@/components/storefront/CategoryTiles";
import { ComboCard } from "@/components/storefront/ComboCard";
import { HomeHero } from "@/components/storefront/HomeHero";
import { HomeMarquee } from "@/components/storefront/HomeMarquee";
import { LocalDeliverySection } from "@/components/storefront/LocalDeliverySection";
import { ProductCard } from "@/components/storefront/ProductCard";
import { ProteinCalculator } from "@/components/storefront/ProteinCalculator";
import { Rail } from "@/components/storefront/Rail";
import { absoluteUrl } from "@/lib/site";
import { getActiveBanners } from "@/server/banners/queries";
import {
  getCategories,
  getNewProducts,
  getPublishedCombos,
  getPublishedProducts,
  type ProductSummary,
} from "@/server/catalog/queries";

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
        <h2 id={id} className="text-4xl font-extrabold tracking-tight sm:text-5xl">
          {title}
        </h2>
        {href ? (
          <Link
            href={href.to}
            className="font-semibold text-fg underline decoration-primary decoration-2 underline-offset-8 hover:decoration-fg"
          >
            {href.label}
          </Link>
        ) : null}
      </div>
      {children}
    </section>
  );
}

/** One tile per product category, with what it really holds: count, lowest price and photos. */
function buildCategoryTiles(
  categories: { id: string; slug: string; name: string; isComboCategory: boolean }[],
  products: ProductSummary[],
): CategoryTile[] {
  return categories
    .filter((category) => !category.isComboCategory)
    .map((category) => {
      const own = products.filter((product) => product.categorySlug === category.slug);
      const cheapest = own.reduce<ProductSummary | null>(
        (best, product) => (!best || product.minPriceCents < best.minPriceCents ? product : best),
        null,
      );
      const images = [
        ...new Set(
          own.flatMap((product) => (product.primaryImageUrl ? [product.primaryImageUrl] : [])),
        ),
      ];
      return {
        id: category.id,
        slug: category.slug,
        name: category.name,
        productCount: own.length,
        fromPriceCents: cheapest ? cheapest.minPriceCents : null,
        currency: cheapest?.currency ?? "ARS",
        images,
      };
    });
}

export default async function HomePage() {
  const [banners, featuredCombos, newProducts, categories, products] = await Promise.all([
    getActiveBanners(),
    getPublishedCombos(true),
    getNewProducts(8),
    getCategories(),
    getPublishedProducts(),
  ]);
  const tiles = buildCategoryTiles(categories, products);
  const proteinCategory = tiles.find((tile) => tile.slug.startsWith("protein"));

  return (
    <main className="flex flex-col gap-32">
      {/* Hero and the moving band read as one opening block, with no gap between them. */}
      <div className="flex flex-col">
        <HomeHero />
        <HomeMarquee words={tiles.map((tile) => tile.name)} />
      </div>

      <Section id="categorias" title="Comprá por categoría">
        <CategoryTiles categories={tiles} />
      </Section>

      {banners.length > 0 ? <Carousel slides={banners} /> : null}

      {featuredCombos.length > 0 ? (
        <Section
          id="combos-destacados"
          title="Combos más vendidos"
          href={{ to: "/combos", label: "Ver todos los combos" }}
        >
          <Rail label="Combos más vendidos">
            {featuredCombos.map((combo) => (
              <ComboCard key={combo.id} combo={combo} />
            ))}
          </Rail>
        </Section>
      ) : null}

      <section aria-labelledby="proteina" className="bleed bg-primary py-24 text-primary-fg">
        <div className="reveal grid items-center gap-12 lg:grid-cols-2">
          <div className="flex flex-col gap-6">
            <h2
              id="proteina"
              className="text-4xl leading-none font-extrabold tracking-tight text-balance sm:text-6xl"
            >
              ¿Cuánta proteína necesitás?
            </h2>
            <p className="max-w-lg text-xl">
              Mové la barra con tu peso y te mostramos el rango diario que se recomienda para quien
              entrena fuerza.
            </p>
          </div>
          <ProteinCalculator
            proteinHref={proteinCategory ? `/productos/${proteinCategory.slug}` : "/productos"}
          />
        </div>
      </section>

      {newProducts.length > 0 ? (
        <Section
          id="nuevos"
          title="Nuevos"
          href={{ to: "/productos", label: "Ver todos los productos" }}
        >
          <Rail label="Productos nuevos">
            {newProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </Rail>
        </Section>
      ) : null}

      <LocalDeliverySection />
    </main>
  );
}
