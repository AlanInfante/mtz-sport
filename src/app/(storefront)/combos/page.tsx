import type { Metadata } from "next";
import { CatalogHeader } from "@/components/storefront/CatalogHeader";
import { CategoryNav } from "@/components/storefront/CategoryNav";
import { ComboCard } from "@/components/storefront/ComboCard";
import { EmptyCatalog } from "@/components/storefront/EmptyCatalog";
import { getEnv } from "@/lib/env";
import { absoluteUrl } from "@/lib/site";
import { buildWhatsAppLink } from "@/lib/whatsapp";
import { getCategories, getPublishedCombos } from "@/server/catalog/queries";

// SEO pages block on purpose: price, availability and JSON-LD must be in the server HTML even with
// JavaScript off (.claude/rules/seo-agent-readable.md). A <Suspense> streaming shell would send a
// skeleton for any page not prerendered at build time, so this route opts out of instant-navigation
// validation instead.
export const instant = false;

export function generateMetadata(): Metadata {
  return {
    title: "Combos de suplementos",
    description:
      "Combos de creatina, proteína y accesorios a mejor precio, con entrega en Zona Oeste.",
    alternates: { canonical: absoluteUrl("/combos") },
  };
}

export default async function CombosPage() {
  const [combos, categories] = await Promise.all([getPublishedCombos(), getCategories()]);
  const whatsappHref = buildWhatsAppLink(
    getEnv().NEXT_PUBLIC_WHATSAPP_NUMBER,
    "Hola MTZ Sport! Quiero consultar por los combos.",
  );

  return (
    <main className="flex flex-col gap-8">
      <CatalogHeader
        title="Combos"
        description="Productos que se usan juntos, armados de antemano y más baratos que comprándolos por separado."
      />
      <CategoryNav categories={categories} />
      {combos.length === 0 ? (
        <EmptyCatalog message="Todavía no hay combos publicados." whatsappHref={whatsappHref} />
      ) : (
        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {combos.map((combo) => (
            <ComboCard key={combo.id} combo={combo} />
          ))}
        </ul>
      )}
    </main>
  );
}
