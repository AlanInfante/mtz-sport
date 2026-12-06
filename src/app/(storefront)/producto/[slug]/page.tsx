import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { JsonLd } from "@/components/storefront/JsonLd";
import { ProductGallery } from "@/components/storefront/ProductGallery";
import { PurchasePanel } from "@/components/storefront/PurchasePanel";
import { availabilityLabel } from "@/lib/availability";
import { getEnv } from "@/lib/env";
import { formatMoney } from "@/lib/money";
import {
  buildBreadcrumbJsonLd,
  buildProductJsonLd,
  defaultVariant,
  truncateForMeta,
} from "@/lib/seo";
import { absoluteUrl } from "@/lib/site";
import { buildWhatsAppLink, productInquiryMessage } from "@/lib/whatsapp";
import { getProductBySlug, getPublishedProductSlugs } from "@/server/catalog/queries";
import { addToCartAction } from "../../cart-actions.ts";

// SEO pages block on purpose: price, availability and JSON-LD must be in the server HTML even with
// JavaScript off (.claude/rules/seo-agent-readable.md). A <Suspense> streaming shell would send a
// skeleton for any page not prerendered at build time, so this route opts out of instant-navigation
// validation instead.
export const instant = false;

type Props = { params: Promise<{ slug: string }> };

export async function generateStaticParams() {
  const slugs = await getPublishedProductSlugs();
  return slugs.map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) return { title: "Producto no encontrado" };

  const title = product.seoTitle ?? `${product.name} en Castelar y Zona Oeste`;
  const description =
    product.seoDescription ??
    truncateForMeta(product.description) ??
    `Comprá ${product.name} con entrega en Castelar y Zona Oeste o retiro en el local.`;
  const url = absoluteUrl(`/producto/${product.slug}`);
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      type: "website",
      title,
      description,
      url,
      images: product.primaryImageUrl ? [product.primaryImageUrl] : undefined,
    },
  };
}

export default async function ProductPage({ params }: Props) {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) notFound();

  const variants = product.variants;
  const initial = defaultVariant(variants);
  if (!initial) notFound();

  const images = [product.primaryImageUrl, ...product.galleryUrls].filter((src): src is string =>
    Boolean(src),
  );
  const whatsappHref = buildWhatsAppLink(
    getEnv().NEXT_PUBLIC_WHATSAPP_NUMBER,
    productInquiryMessage(product.name),
  );

  return (
    <main className="flex flex-col gap-8">
      <JsonLd
        data={buildProductJsonLd({
          slug: product.slug,
          name: product.name,
          description: product.description,
          brand: product.brand,
          images,
          categoryName: product.categoryName,
          variants,
        })}
      />
      <JsonLd
        data={buildBreadcrumbJsonLd([
          { name: "Inicio", path: "/" },
          { name: "Productos", path: "/productos" },
          { name: product.categoryName, path: `/productos/${product.categorySlug}` },
          { name: product.name, path: `/producto/${product.slug}` },
        ])}
      />

      <nav aria-label="Migas de pan" className="text-sm text-fg-muted">
        <Link href="/productos" className="hover:underline">
          Productos
        </Link>
        {" / "}
        <Link href={`/productos/${product.categorySlug}`} className="hover:underline">
          {product.categoryName}
        </Link>
      </nav>

      <div className="grid gap-8 lg:grid-cols-2">
        <ProductGallery name={product.name} images={images} />

        <div className="flex flex-col gap-6">
          <div>
            <h1 className="text-3xl leading-tight font-extrabold tracking-tight sm:text-5xl">
              {product.name}
            </h1>
            <p className="mt-2 text-lg">
              {product.categoryName}
              {product.brand ? ` · ${product.brand}` : ""}
            </p>
          </div>

          <PurchasePanel
            itemType="variant"
            defaultVariantId={initial.id}
            variants={variants.map((variant) => ({
              id: variant.id,
              label: variant.optionLabel,
              priceCents: variant.priceCents,
              currency: variant.currency,
              available: variant.available,
            }))}
            addToCart={addToCartAction}
            whatsappHref={whatsappHref}
          />

          {product.description ? (
            <section aria-labelledby="descripcion">
              <h2 id="descripcion" className="mb-2 text-2xl font-extrabold">
                Descripción
              </h2>
              <p className="text-lg whitespace-pre-line">{product.description}</p>
            </section>
          ) : null}

          <section aria-labelledby="presentaciones">
            <h2 id="presentaciones" className="mb-2 text-2xl font-extrabold">
              Presentaciones y precios
            </h2>
            <ul className="flex flex-col gap-2">
              {variants.map((variant) => (
                <li
                  key={variant.id}
                  className="flex justify-between gap-4 rounded-input bg-card px-4 py-3"
                >
                  <span>
                    {variant.optionLabel}
                    <span className="block text-sm text-fg-muted">
                      {availabilityLabel(variant.available)}
                    </span>
                  </span>
                  <span className="font-semibold">
                    {formatMoney(variant.priceCents, variant.currency)}
                  </span>
                </li>
              ))}
            </ul>
          </section>

          <section
            aria-labelledby="entrega"
            className="rounded-card bg-inverse p-6 text-on-inverse"
          >
            <h2 id="entrega" className="mb-2 text-xl font-extrabold">
              Entrega en Castelar y Zona Oeste
            </h2>
            <p>
              Entregamos en Castelar y Zona Oeste, o podés retirar en el local. Pagás con Mercado
              Pago o en efectivo.
            </p>
          </section>
        </div>
      </div>
    </main>
  );
}
