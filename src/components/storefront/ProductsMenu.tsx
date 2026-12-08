import Link from "next/link";

export type MenuCategory = { slug: string; name: string };

/**
 * "Productos" in the desktop nav: the link goes to the whole catalog, and resting the mouse on it
 * (or tabbing into it) drops a panel with every category and the combos. Pure CSS, so it works
 * without JavaScript; the panel's links stay reachable by keyboard through :focus-within.
 */
export function ProductsMenu({ categories }: { categories: MenuCategory[] }) {
  return (
    <li className="group relative">
      <Link
        href="/productos"
        className="flex items-center gap-1 rounded-full px-4 py-2 text-sm font-medium text-on-inverse-muted transition-colors group-hover:text-on-inverse group-focus-within:text-on-inverse"
      >
        Productos
        <span
          aria-hidden="true"
          className="text-xs transition-transform duration-200 group-hover:rotate-180 group-focus-within:rotate-180"
        >
          ▾
        </span>
      </Link>
      {/* The top padding bridges the gap, so the panel stays open while the mouse moves down. */}
      <div className="invisible absolute top-full left-1/2 -translate-x-1/2 translate-y-1 pt-3 opacity-0 transition-all duration-200 group-focus-within:visible group-focus-within:translate-y-0 group-focus-within:opacity-100 group-hover:visible group-hover:translate-y-0 group-hover:opacity-100">
        <div className="grid w-xl grid-cols-2 gap-2 rounded-card bg-inverse p-4 text-on-inverse shadow-2xl ring-1 ring-inverse-raised">
          <ul className="flex flex-col">
            {categories.map((category) => (
              <li key={category.slug}>
                <Link
                  href={`/productos/${category.slug}`}
                  className="block rounded-input px-4 py-3 text-lg font-semibold transition-colors hover:bg-inverse-raised"
                >
                  {category.name}
                </Link>
              </li>
            ))}
            <li>
              <Link
                href="/productos"
                className="block rounded-input px-4 py-3 font-semibold text-primary-text transition-colors hover:bg-inverse-raised"
              >
                Ver todos los productos ›
              </Link>
            </li>
          </ul>
          <Link
            href="/combos"
            className="flex flex-col justify-end gap-2 rounded-card bg-primary p-6 text-primary-fg transition-transform hover:scale-105"
          >
            <span className="text-3xl font-extrabold tracking-tight">Combos</span>
            <span>Productos que se usan juntos, más baratos que por separado.</span>
            <span className="font-semibold">Ver combos ›</span>
          </Link>
        </div>
      </div>
    </li>
  );
}
