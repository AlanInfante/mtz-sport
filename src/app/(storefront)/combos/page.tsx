import type { Metadata } from "next";
import { CategoryNav } from "@/components/storefront/CategoryNav";
import { ComboCard } from "@/components/storefront/ComboCard";
import { EmptyCatalog } from "@/components/storefront/EmptyCatalog";
import { getEnv } from "@/lib/env";
import { absoluteUrl } from "@/lib/site";
import { buildWhatsAppLink } from "@/lib/whatsapp";
import { getCategories, getPublishedCombos } from "@/server/catalog/queries";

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
    <main className="flex flex-col gap-6">
      <h1 className="text-4xl font-extrabold tracking-tight">Combos</h1>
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
