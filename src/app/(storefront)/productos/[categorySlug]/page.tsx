import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { CatalogHeader } from "@/components/storefront/CatalogHeader";
import { CategoryNav } from "@/components/storefront/CategoryNav";
import { EmptyCatalog } from "@/components/storefront/EmptyCatalog";
import { ProductCard } from "@/components/storefront/ProductCard";
import { getEnv } from "@/lib/env";
import { absoluteUrl } from "@/lib/site";
import { buildWhatsAppLink } from "@/lib/whatsapp";
import { getCategories, getCategoryBySlug, getPublishedProducts } from "@/server/catalog/queries";

// SEO pages block on purpose: price, availability and JSON-LD must be in the server HTML even with
// JavaScript off (.claude/rules/seo-agent-readable.md). A <Suspense> streaming shell would send a
// skeleton for any page not prerendered at build time, so this route opts out of instant-navigation
// validation instead.
export const instant = false;

type Props = { params: Promise<{ categorySlug: string }> };

export async function generateStaticParams() {
  const categories = await getCategories();
  return categories.filter((c) => !c.isComboCategory).map((c) => ({ categorySlug: c.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { categorySlug } = await params;
  const category = await getCategoryBySlug(categorySlug);
  if (!category) return { title: "Categoría no encontrada" };
  return {
    title: `${category.name} en Castelar y Zona Oeste`,
    description: `Comprá ${category.name.toLowerCase()} con entrega en Castelar y Zona Oeste o retiro en el local.`,
    alternates: { canonical: absoluteUrl(`/productos/${category.slug}`) },
  };
}

export default async function CategoryPage({ params }: Props) {
  const { categorySlug } = await params;
  const category = await getCategoryBySlug(categorySlug);
  if (!category) notFound();
  if (category.isComboCategory) permanentRedirect("/combos");

  const [products, categories] = await Promise.all([
    getPublishedProducts(category.slug),
    getCategories(),
  ]);
  const whatsappHref = buildWhatsAppLink(
    getEnv().NEXT_PUBLIC_WHATSAPP_NUMBER,
    `Hola MTZ Sport! Quiero consultar por productos de ${category.name}`,
  );

  return (
    <main className="flex flex-col gap-8">
      <CatalogHeader
        title={category.name}
        description={`Todo lo que tenemos en ${category.name.toLowerCase()}, con entrega en Castelar y Zona Oeste o retiro en el local.`}
      />
      <CategoryNav categories={categories} activeSlug={category.slug} />
      {products.length === 0 ? (
        <EmptyCatalog
          message="Todavía no hay productos en esta categoría"
          whatsappHref={whatsappHref}
        />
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
