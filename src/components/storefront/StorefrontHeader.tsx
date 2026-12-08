import Image from "next/image";
import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { PhoneNav } from "./PhoneNav.tsx";
import { ProductsMenu } from "./ProductsMenu.tsx";

export type HeaderCategory = { slug: string; name: string; isComboCategory: boolean };

/** The facts every visitor asks first; the ribbon under the nav shows them one at a time. */
const ANNOUNCEMENTS = [
  "Entrega en Castelar y Zona Oeste",
  "Pagá con Mercado Pago o en efectivo",
  "Retiro en el local, coordinado por WhatsApp",
];

/** The two pages after "Productos" in the nav. */
const PAGES = [
  { href: "/sobre-nosotros", label: "Sobre nosotros" },
  { href: "/contacto", label: "Contacto" },
];

function Ribbon() {
  return (
    <div className="bg-card text-fg">
      <Link
        href="/productos"
        className="mx-auto grid max-w-7xl place-items-center px-4 py-3 text-center text-sm"
      >
        {ANNOUNCEMENTS.map((text, index) => (
          <span key={text} className="ribbon-item" style={{ "--i": index } as CSSProperties}>
            {text}. <span className="text-primary-text">Ver productos ›</span>
          </span>
        ))}
      </Link>
    </div>
  );
}

export function StorefrontHeader({
  cart,
  categories,
}: {
  cart?: ReactNode;
  categories: HeaderCategory[];
}) {
  const productCategories = [
    ...categories
      .filter((category) => !category.isComboCategory)
      .map((category) => ({ slug: category.slug, name: category.name })),
  ];
  const linkClass =
    "block rounded-full px-4 py-2 text-sm font-medium text-on-inverse-muted transition-colors hover:text-on-inverse";

  return (
    <>
      {/* Thin, translucent and pinned: the page shows through it as it scrolls. */}
      <header className="sticky top-0 z-50 bg-inverse/85 text-on-inverse backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-6 px-4 py-2">
          <Link href="/" className="flex shrink-0 items-center" aria-label="MTZ Sport, inicio">
            <Image
              src="/brand/mtz-sports-logo.png"
              alt=""
              width={388}
              height={412}
              priority
              className="h-10 w-auto"
            />
          </Link>
          <nav aria-label="Principal" className="hidden md:block">
            <ul className="flex items-center gap-2">
              <li>
                <Link href="/" className={linkClass}>
                  Inicio
                </Link>
              </li>
              <ProductsMenu categories={productCategories} />
              {PAGES.map((page) => (
                <li key={page.href}>
                  <Link href={page.href} className={linkClass}>
                    {page.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <div className="flex items-center gap-2">{cart}</div>
        </div>
        <PhoneNav categories={productCategories} pages={PAGES} />
      </header>
      <Ribbon />
    </>
  );
}
