import type { Metadata } from "next";
import { CatalogHeader } from "@/components/storefront/CatalogHeader";
import { CategoryNav } from "@/components/storefront/CategoryNav";
import { EmptyCatalog } from "@/components/storefront/EmptyCatalog";
import { ProductCard } from "@/components/storefront/ProductCard";
import { getEnv } from "@/lib/env";
import { absoluteUrl } from "@/lib/site";
import { buildWhatsAppLink, GENERIC_GREETING } from "@/lib/whatsapp";
import { getCategories, getPublishedProducts } from "@/server/catalog/queries";

// SEO pages block on purpose: price, availability and JSON-LD must be in the server HTML even with
// JavaScript off (.claude/rules/seo-agent-readable.md). A <Suspense> streaming shell would send a
// skeleton for any page not prerendered at build time, so this route opts out of instant-navigation
// validation instead.
export const instant = false;

export function generateMetadata(): Metadata {
  return {
    title: "Suplementos deportivos",
    description:
      "Creatina, proteínas, pre-entrenos y accesorios con entrega en Castelar y Zona Oeste.",
    alternates: { canonical: absoluteUrl("/productos") },
  };
}

export default async function ProductsPage() {
  const [products, categories] = await Promise.all([getPublishedProducts(), getCategories()]);
  const whatsappHref = buildWhatsAppLink(getEnv().NEXT_PUBLIC_WHATSAPP_NUMBER, GENERIC_GREETING);

  return (
    <main className="flex flex-col gap-8">
      <CatalogHeader
        title="Suplementos deportivos"
        description="Creatina, proteínas, pre-entrenos y accesorios. Elegí, pagá con Mercado Pago o en efectivo, y lo retirás o te lo llevamos en Zona Oeste."
      />
      <CategoryNav categories={categories} />
      {products.length === 0 ? (
        <EmptyCatalog message="Todavía no hay productos publicados." whatsappHref={whatsappHref} />
      ) : (
        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {products.map((product, index) => (
            <ProductCard key={product.id} product={product} priority={index < 2} />
          ))}
        </ul>
      )}
    </main>
  );
}
