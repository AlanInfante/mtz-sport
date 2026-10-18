import { centsToDecimalString } from "./money.ts";
import { absoluteUrl, SITE_NAME } from "./site.ts";

// schema.org structured data helpers. Everything is built from real database values at render
// time, so price and availability can never drift from what the page shows.

const IN_STOCK = "https://schema.org/InStock";
const OUT_OF_STOCK = "https://schema.org/OutOfStock";

export function availabilityUrl(available: number): string {
  return available > 0 ? IN_STOCK : OUT_OF_STOCK;
}

type OfferInput = {
  url: string;
  sku?: string;
  priceCents: number;
  currency: string;
  available: number;
};

function buildOffer(input: OfferInput) {
  return {
    "@type": "Offer",
    url: input.url,
    ...(input.sku ? { sku: input.sku } : {}),
    price: centsToDecimalString(input.priceCents),
    priceCurrency: input.currency,
    availability: availabilityUrl(input.available),
    itemCondition: "https://schema.org/NewCondition",
    seller: { "@type": "Organization", name: SITE_NAME },
  };
}

export type ProductJsonLdInput = {
  slug: string;
  name: string;
  description: string | null;
  brand: string | null;
  images: string[];
  categoryName: string;
  variants: { sku: string; priceCents: number; currency: string; available: number }[];
};

/** The page's default variant: cheapest one that is in stock, otherwise the cheapest overall. */
export function defaultVariant<T extends { priceCents: number; available: number }>(
  variants: T[],
): T | undefined {
  const sorted = [...variants].sort((a, b) => a.priceCents - b.priceCents);
  return sorted.find((variant) => variant.available > 0) ?? sorted[0];
}

export function buildProductJsonLd(input: ProductJsonLdInput) {
  const url = absoluteUrl(`/producto/${input.slug}`);
  const offerVariant = defaultVariant(input.variants);
  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: input.name,
    url,
    ...(input.description ? { description: input.description } : {}),
    ...(input.images.length > 0 ? { image: input.images } : {}),
    ...(input.brand ? { brand: { "@type": "Brand", name: input.brand } } : {}),
    category: input.categoryName,
    ...(offerVariant ? { sku: offerVariant.sku } : {}),
    ...(offerVariant
      ? {
          offers: buildOffer({
            url,
            sku: offerVariant.sku,
            priceCents: offerVariant.priceCents,
            currency: offerVariant.currency,
            // The default variant is the cheapest in-stock one, so it is only out of stock when
            // every variant is.
            available: offerVariant.available,
          }),
        }
      : {}),
  };
}

export type ComboJsonLdInput = {
  slug: string;
  name: string;
  description: string | null;
  image: string | null;
  priceCents: number;
  currency: string;
  available: number;
};

export function buildComboJsonLd(input: ComboJsonLdInput) {
  const url = absoluteUrl(`/combo/${input.slug}`);
  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: input.name,
    url,
    ...(input.description ? { description: input.description } : {}),
    ...(input.image ? { image: [input.image] } : {}),
    category: "Combos",
    offers: buildOffer({
      url,
      priceCents: input.priceCents,
      currency: input.currency,
      available: input.available,
    }),
  };
}

export function buildBreadcrumbJsonLd(trail: { name: string; path: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: trail.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: absoluteUrl(item.path),
    })),
  };
}

/** Serialises JSON-LD for a <script> tag; "<" is escaped so content can never close the tag. */
export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

export function truncateForMeta(text: string | null | undefined, max = 155): string | undefined {
  if (!text) return undefined;
  const clean = text.replace(/\s+/g, " ").trim();
  return clean.length <= max ? clean : `${clean.slice(0, max - 1).trimEnd()}…`;
}
