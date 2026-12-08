import Image from "next/image";
import Link from "next/link";

type ShelfProduct = { id: string; slug: string; name: string; primaryImageUrl: string | null };

/** One brand the shop carries: its name and its products' pack shots, each a way into the product. */
export function BrandShelf({ brand, products }: { brand: string; products: ShelfProduct[] }) {
  const shown = products.filter((product) => product.primaryImageUrl).slice(0, 4);
  return (
    <div className="reveal grid items-center gap-6 rounded-card bg-card p-6 md:grid-cols-4 md:p-8">
      <div className="flex flex-col gap-1">
        <h3 className="text-3xl font-extrabold tracking-tight">{brand}</h3>
        <p className="text-fg-muted">
          {products.length} {products.length === 1 ? "producto" : "productos"} en la tienda
        </p>
      </div>
      <ul className="grid grid-cols-2 gap-4 sm:grid-cols-4 md:col-span-3">
        {shown.map((product) => (
          <li key={product.id}>
            <Link
              href={`/producto/${product.slug}`}
              className="group block overflow-hidden rounded-card"
              aria-label={product.name}
            >
              <span className="relative block aspect-square">
                <Image
                  src={product.primaryImageUrl ?? ""}
                  alt=""
                  fill
                  sizes="(min-width: 768px) 200px, 45vw"
                  className="object-cover transition-transform duration-500 group-hover:scale-105"
                />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
