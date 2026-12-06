import Image from "next/image";
import Link from "next/link";

type Category = { id: string; slug: string; name: string };

/** "Comprá por categoría": one photo tile into the whole catalog, then one tile per category. */
export function CategoryTiles({ categories }: { categories: Category[] }) {
  return (
    <ul className="grid grid-cols-2 gap-4 lg:grid-cols-4">
      <li className="col-span-2 row-span-2">
        <Link
          href="/productos"
          className="group relative flex aspect-video h-full min-h-64 items-end overflow-hidden rounded-card bg-inverse lg:aspect-auto"
        >
          <Image
            src="/mundo/barbell-row.jpg"
            alt=""
            fill
            sizes="(min-width: 1024px) 50vw, 100vw"
            className="object-cover transition-transform duration-500 group-hover:scale-105"
          />
          <span className="absolute inset-0 bg-overlay/45" />
          <span className="relative flex flex-col gap-1 p-6 text-on-overlay">
            <span className="text-3xl font-extrabold tracking-tight uppercase sm:text-4xl">
              Todo el catálogo
            </span>
            <span className="font-semibold">Ver todos los productos →</span>
          </span>
        </Link>
      </li>
      {categories.map((category) => (
        <li key={category.id} className="flex">
          <Link
            href={`/productos/${category.slug}`}
            className="flex min-h-32 w-full flex-col justify-between gap-4 rounded-card bg-card p-6 transition-colors hover:bg-primary hover:text-primary-fg lg:min-h-48"
          >
            <span className="text-xl font-extrabold tracking-tight break-words uppercase sm:text-2xl lg:text-3xl">
              {category.name}
            </span>
            <span className="font-semibold">Ver productos →</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
