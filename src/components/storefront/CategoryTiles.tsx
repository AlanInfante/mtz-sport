import Image from "next/image";
import Link from "next/link";
import { formatMoney } from "@/lib/money";
import { KettlebellMark } from "./KettlebellMark";

export type CategoryTile = {
  id: string;
  slug: string;
  name: string;
  productCount: number;
  fromPriceCents: number | null;
  currency: string;
  images: string[];
};

// Tiles take turns between the brand's three fields, like a run of product panels.
const TONES = [
  { tile: "bg-inverse text-on-inverse", link: "text-on-inverse", mark: "text-primary" },
  { tile: "bg-primary text-primary-fg", link: "text-primary-fg", mark: "text-inverse" },
  { tile: "bg-card text-fg", link: "text-primary-text", mark: "text-primary" },
  { tile: "bg-inverse text-on-inverse", link: "text-on-inverse", mark: "text-primary" },
];

const TILT = ["-rotate-6", "rotate-0", "rotate-6"];

/**
 * One big panel per category: its name, what it costs from, a way in, and its own products fanned
 * out at the foot (they lift on hover). A category with no photos shows the brand kettlebell.
 */
export function CategoryTiles({ categories }: { categories: CategoryTile[] }) {
  return (
    <ul className="grid gap-4 md:grid-cols-2">
      {categories.map((category, index) => {
        const tone = TONES[index % TONES.length] ?? TONES[0];
        const pictures = category.images.slice(0, 3);
        const count = `${category.productCount} ${category.productCount === 1 ? "producto" : "productos"}`;
        return (
          <li key={category.id} className="reveal flex">
            <Link
              href={`/productos/${category.slug}`}
              className={`group relative flex min-h-96 w-full flex-col items-center overflow-hidden rounded-card px-6 pt-12 text-center sm:min-h-128 ${tone?.tile}`}
            >
              <h3 className="text-4xl font-extrabold tracking-tight sm:text-6xl">
                {category.name}
              </h3>
              <p className="mt-2 text-lg sm:text-xl">
                {category.fromPriceCents !== null
                  ? `${count}, desde ${formatMoney(category.fromPriceCents, category.currency)}`
                  : "Muy pronto"}
              </p>
              <span
                className={`mt-4 text-lg font-semibold underline decoration-2 underline-offset-8 ${tone?.link}`}
              >
                Ver productos
              </span>

              <div className="relative mt-auto flex h-48 w-full items-end justify-center sm:h-64">
                {pictures.length > 0 ? (
                  pictures.map((src, pictureIndex) => (
                    <div
                      key={src}
                      className={`relative -mx-4 aspect-square w-32 overflow-hidden rounded-card transition-transform duration-500 group-hover:-translate-y-4 sm:w-44 ${TILT[pictureIndex] ?? ""} ${pictureIndex === 1 ? "z-10 -translate-y-2" : "translate-y-4"}`}
                    >
                      <Image src={src} alt="" fill sizes="176px" className="object-cover" />
                    </div>
                  ))
                ) : (
                  <KettlebellMark
                    className={`w-40 translate-y-8 transition-transform duration-500 group-hover:-rotate-6 sm:w-56 ${tone?.mark}`}
                  />
                )}
              </div>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
