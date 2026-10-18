import Image from "next/image";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { formatMoney } from "@/lib/money";

export type ProductCardData = {
  slug: string;
  name: string;
  brand: string | null;
  primaryImageUrl: string | null;
  isNew: boolean;
  minPriceCents: number;
  currency: string;
  inStock: boolean;
};

// One shared sizes hint for every catalog grid: 2 columns on phones, 3 on tablets, 4 on desktop.
// With `fill`, next/image serves a srcset sized to the real slot instead of the full-size file.
export const CATALOG_IMAGE_SIZES = "(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw";

export function CatalogImage({
  src,
  alt,
  priority = false,
}: {
  src: string | null;
  alt: string;
  priority?: boolean;
}) {
  if (!src) {
    return (
      <div
        role="img"
        aria-label={alt}
        className="flex size-full items-center justify-center bg-muted text-sm text-fg-muted"
      >
        Sin foto
      </div>
    );
  }
  return (
    <Image
      src={src}
      alt={alt}
      fill
      sizes={CATALOG_IMAGE_SIZES}
      priority={priority}
      className="object-cover"
    />
  );
}

export function ProductCard({
  product,
  priority = false,
}: {
  product: ProductCardData;
  priority?: boolean;
}) {
  return (
    <li className="flex">
      <Link
        href={`/producto/${product.slug}`}
        className="group flex w-full flex-col overflow-hidden rounded-xl border bg-card shadow-sm transition-shadow hover:shadow-md"
      >
        <div className="relative aspect-square w-full overflow-hidden bg-muted">
          <CatalogImage src={product.primaryImageUrl} alt={product.name} priority={priority} />
          {product.isNew ? (
            <Badge className="absolute left-3 top-3 bg-primary text-primary-foreground">
              Nuevo
            </Badge>
          ) : null}
        </div>
        <div className="flex flex-1 flex-col gap-1 p-4">
          {product.brand ? <p className="text-xs text-fg-muted">{product.brand}</p> : null}
          <h3 className="font-semibold leading-snug">{product.name}</h3>
          <p className="mt-auto pt-2 text-lg font-extrabold">
            <span className="text-sm font-normal text-fg-muted">Desde </span>
            {formatMoney(product.minPriceCents, product.currency)}
          </p>
          {product.inStock ? null : <p className="text-sm text-destructive">Sin stock</p>}
        </div>
      </Link>
    </li>
  );
}
