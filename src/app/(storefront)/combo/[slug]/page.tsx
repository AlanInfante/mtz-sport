import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FloatingWhatsAppButton } from "@/components/storefront/FloatingWhatsAppButton";
import { JsonLd } from "@/components/storefront/JsonLd";
import { ProductGallery } from "@/components/storefront/ProductGallery";
import { PurchasePanel } from "@/components/storefront/PurchasePanel";
import { getEnv } from "@/lib/env";
import { formatMoney } from "@/lib/money";
import { buildBreadcrumbJsonLd, buildComboJsonLd } from "@/lib/seo";
import { absoluteUrl } from "@/lib/site";
import { buildWhatsAppLink, productInquiryMessage } from "@/lib/whatsapp";
import { getComboBySlug, getPublishedComboSlugs } from "@/server/catalog/queries";
import { addToCartAction } from "../../cart-actions.ts";

// SEO pages block on purpose: price, availability and JSON-LD must be in the server HTML even with
// JavaScript off (.claude/rules/seo-agent-readable.md). A <Suspense> streaming shell would send a
// skeleton for any page not prerendered at build time, so this route opts out of instant-navigation
// validation instead.
export const instant = false;

type Props = { params: Promise<{ slug: string }> };

export async function generateStaticParams() {
  const slugs = await getPublishedComboSlugs();
  return slugs.map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const combo = await getComboBySlug(slug);
  if (!combo) return { title: "Combo no encontrado" };

  const title = combo.seoTitle ?? `${combo.name} | Combo de suplementos`;
  const description =
    combo.seoDescription ??
    `${combo.name}: varios productos juntos a mejor precio, entrega en Zona Oeste.`;
  const url = absoluteUrl(`/combo/${combo.slug}`);
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      type: "website",
      title,
      description,
      url,
      images: combo.primaryImageUrl ? [combo.primaryImageUrl] : undefined,
    },
  };
}

export default async function ComboPage({ params }: Props) {
  const { slug } = await params;
  const combo = await getComboBySlug(slug);
  if (!combo) notFound();

  const images = combo.primaryImageUrl ? [combo.primaryImageUrl] : [];
  const whatsappHref = buildWhatsAppLink(
    getEnv().NEXT_PUBLIC_WHATSAPP_NUMBER,
    productInquiryMessage(combo.name),
  );

  return (
    <main className="flex flex-col gap-8">
      <JsonLd
        data={buildComboJsonLd({
          slug: combo.slug,
          name: combo.name,
          description: combo.description,
          image: combo.primaryImageUrl,
          priceCents: combo.priceCents,
          currency: combo.currency,
          available: combo.available,
        })}
      />
      <JsonLd
        data={buildBreadcrumbJsonLd([
          { name: "Inicio", path: "/" },
          { name: "Combos", path: "/combos" },
          { name: combo.name, path: `/combo/${combo.slug}` },
        ])}
      />

      <nav aria-label="Migas de pan" className="text-sm text-fg-muted">
        <Link href="/combos" className="hover:underline">
          Combos
        </Link>
      </nav>

      <div className="grid gap-8 lg:grid-cols-2">
        <ProductGallery name={combo.name} images={images} />

        <div className="flex flex-col gap-6">
          <h1 className="text-4xl leading-tight font-extrabold tracking-tight sm:text-5xl">
            {combo.name}
          </h1>

          {combo.savingsCents > 0 ? (
            <p className="font-semibold text-success">
              Ahorrás {formatMoney(combo.savingsCents, combo.currency)} llevando el combo
            </p>
          ) : null}

          <PurchasePanel
            itemType="combo"
            defaultVariantId={combo.id}
            variants={[
              {
                id: combo.id,
                label: "",
                priceCents: combo.priceCents,
                currency: combo.currency,
                available: combo.available,
              },
            ]}
            addToCart={addToCartAction}
          />

          {combo.items.length > 0 ? (
            <section aria-labelledby="incluye">
              <h2 id="incluye" className="mb-2 text-2xl font-extrabold">
                Incluye
              </h2>
              <ul className="list-disc pl-6 text-lg">
                {combo.items.map((item) => (
                  <li key={item.id}>{item.quantityLabel}</li>
                ))}
              </ul>
            </section>
          ) : null}

          <section
            aria-labelledby="entrega"
            className="rounded-card bg-inverse p-6 text-on-inverse"
          >
            <h2 id="entrega" className="mb-2 text-xl font-extrabold">
              Entrega
            </h2>
            <p className="text-fg-muted">
              Entregamos en Castelar y Zona Oeste, o podés retirar en el local. Pagás con Mercado
              Pago o en efectivo.
            </p>
          </section>
        </div>
      </div>
      <FloatingWhatsAppButton href={whatsappHref} forPage />
    </main>
  );
}
