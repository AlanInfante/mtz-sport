"use client";

import Link from "next/link";
import { useRef } from "react";
import type { MenuCategory } from "./ProductsMenu.tsx";

type NavPage = { href: string; label: string };

const linkClass =
  "flex h-10 items-center rounded-full px-2 text-sm font-semibold whitespace-nowrap text-on-inverse-muted transition-colors hover:text-on-inverse";

/**
 * The nav on a phone: every link in sight on one row under the logo, no menu button. "Productos"
 * is a native disclosure that drops its categories under the header on a tap, so it also works
 * without JavaScript; the script only closes it once the visitor picks one of its links.
 */
export function PhoneNav({ categories, pages }: { categories: MenuCategory[]; pages: NavPage[] }) {
  const productsRef = useRef<HTMLDetailsElement>(null);
  // Reading the URL here would block prerendering of every page (the header is in the layout),
  // so the panel closes on the tap that leaves it instead of on the route change.
  function closeOnLinkTap(event: React.MouseEvent) {
    if ((event.target as HTMLElement).closest("a") && productsRef.current) {
      productsRef.current.open = false;
    }
  }

  return (
    <nav aria-label="Principal en el teléfono" className="md:hidden">
      <ul className="mx-auto flex max-w-7xl items-center justify-between px-2 pb-2">
        <li>
          <Link href="/" className={linkClass}>
            Inicio
          </Link>
        </li>
        <li>
          <details ref={productsRef} className="group">
            <summary
              className={`${linkClass} cursor-pointer list-none gap-1 group-open:text-on-inverse`}
            >
              Productos
              <span
                aria-hidden="true"
                className="text-xs transition-transform group-open:rotate-180"
              >
                ▾
              </span>
            </summary>
            {/* Positioned against the sticky header, so it spans the full width under it. */}
            {/* biome-ignore lint/a11y/noStaticElementInteractions: delegates the links' own clicks */}
            {/* biome-ignore lint/a11y/useKeyWithClickEvents: links fire click on Enter too */}
            <div
              className="absolute inset-x-0 top-full bg-inverse px-4 pt-2 pb-4"
              onClick={closeOnLinkTap}
            >
              <ul className="grid grid-cols-2 gap-2">
                {categories.map((category) => (
                  <li key={category.slug}>
                    <Link
                      href={`/productos/${category.slug}`}
                      className="block rounded-input bg-inverse-raised px-4 py-3 font-semibold"
                    >
                      {category.name}
                    </Link>
                  </li>
                ))}
                <li>
                  <Link
                    href="/combos"
                    className="block rounded-input bg-primary px-4 py-3 font-semibold text-primary-fg"
                  >
                    Combos
                  </Link>
                </li>
                <li>
                  <Link
                    href="/productos"
                    className="block rounded-input px-4 py-3 font-semibold text-primary-text"
                  >
                    Ver todos ›
                  </Link>
                </li>
              </ul>
            </div>
          </details>
        </li>
        {pages.map((page) => (
          <li key={page.href}>
            <Link href={page.href} className={linkClass}>
              {page.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
