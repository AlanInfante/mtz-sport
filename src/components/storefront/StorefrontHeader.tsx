import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";

export type HeaderCategory = { slug: string; name: string; isComboCategory: boolean };

/** The three facts every visitor asks first, repeated in the running strip above the header. */
const ANNOUNCEMENTS = [
  "Entrega en Castelar y Zona Oeste",
  "Pagá con Mercado Pago o en efectivo",
  "Retiro en el local",
  "Consultas por WhatsApp",
];

function AnnouncementBar() {
  // The list is rendered twice so the -50% marquee loops without a gap; the copy is hidden from
  // assistive tech, which reads the first list once.
  return (
    <div className="overflow-hidden bg-primary text-primary-fg">
      <div className="flex w-max animate-marquee">
        {[false, true].map((copy) => (
          <ul
            key={String(copy)}
            aria-hidden={copy || undefined}
            className="flex shrink-0 items-center"
          >
            {ANNOUNCEMENTS.map((text) => (
              <li key={text} className="px-8 py-2 text-sm font-semibold whitespace-nowrap">
                {text}
              </li>
            ))}
          </ul>
        ))}
      </div>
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
  const links = [
    { href: "/productos", label: "Todos los productos" },
    ...categories
      .filter((category) => !category.isComboCategory)
      .map((category) => ({ href: `/productos/${category.slug}`, label: category.name })),
    { href: "/combos", label: "Combos" },
    { href: "/blog", label: "Blog" },
  ];

  return (
    <header className="bg-inverse text-on-inverse">
      <AnnouncementBar />
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-6 px-4 py-3">
        <Link href="/" className="flex items-center gap-3" aria-label="MTZ Sport, inicio">
          <Image
            src="/brand/mtz-sports-logo.png"
            alt=""
            width={388}
            height={412}
            priority
            className="h-14 w-auto"
          />
          <span className="hidden text-xl font-extrabold tracking-tight uppercase sm:block">
            MTZ <span className="text-primary-text">Sport</span>
          </span>
        </Link>
        <div className="flex items-center gap-4">
          <Link
            href="/productos"
            className="hidden rounded-lg bg-inverse-raised px-4 py-2 text-sm font-semibold transition-colors hover:bg-primary hover:text-primary-fg md:block"
          >
            Ver catálogo
          </Link>
          {cart}
        </div>
      </div>
      <nav aria-label="Categorías" className="bg-inverse-raised">
        <ul className="mx-auto flex max-w-7xl flex-wrap gap-x-1 px-4">
          {links.map((link) => (
            <li key={link.href} className="shrink-0">
              <Link
                href={link.href}
                className="block px-3 py-2 text-sm font-semibold md:py-3 text-on-inverse-muted transition-colors hover:text-on-inverse"
              >
                {link.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </header>
  );
}
