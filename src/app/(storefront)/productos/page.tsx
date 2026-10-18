import type { Metadata } from "next";
import { CategoryNav } from "@/components/storefront/CategoryNav";
import { EmptyCatalog } from "@/components/storefront/EmptyCatalog";
import { ProductCard } from "@/components/storefront/ProductCard";
import { getEnv } from "@/lib/env";
import { absoluteUrl } from "@/lib/site";
import { buildWhatsAppLink, GENERIC_GREETING } from "@/lib/whatsapp";
import { getCategories, getPublishedProducts } from "@/server/catalog/queries";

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
    <main className="flex flex-col gap-6">
      <h1 className="text-4xl font-extrabold tracking-tight">Suplementos deportivos</h1>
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
