import Image from "next/image";
import Link from "next/link";
import type { HeaderCategory } from "./StorefrontHeader";

/** Open-licence pictures used on the storefront; the licences ask for this credit line. */
const PHOTO_CREDITS = [
  { title: "Barbell row", by: "embhoo", licence: "CC BY 2.0" },
  { title: "Competition kettlebells 8-24 kilos", by: "Knuckles", licence: "CC BY-SA 3.0" },
  {
    title: "Castelar, Buenos Aires (Mapa localidad)",
    by: "Mikelelgediento",
    licence: "CC BY-SA 4.0",
  },
];

export function StorefrontFooter({
  categories,
  whatsappHref,
}: {
  categories: HeaderCategory[];
  whatsappHref: string;
}) {
  const productLinks = categories.filter((category) => !category.isComboCategory);
  return (
    <footer className="mt-16 bg-inverse text-on-inverse">
      <div className="mx-auto grid max-w-7xl gap-12 px-4 py-16 md:grid-cols-4">
        <div className="flex flex-col gap-4">
          <Image
            src="/brand/mtz-sports-logo.png"
            alt="MTZ Sport"
            width={388}
            height={412}
            className="h-24 w-auto self-start"
          />
          <p className="text-on-inverse-muted">
            Suplementos deportivos con entrega en Castelar y Zona Oeste, o retiro en el local.
          </p>
        </div>
        <nav aria-labelledby="footer-productos" className="flex flex-col gap-3">
          <h2 id="footer-productos" className="text-lg font-extrabold">
            Productos
          </h2>
          <ul className="flex flex-col gap-2 text-on-inverse-muted">
            {productLinks.map((category) => (
              <li key={category.slug}>
                <Link href={`/productos/${category.slug}`} className="hover:text-on-inverse">
                  {category.name}
                </Link>
              </li>
            ))}
            <li>
              <Link href="/combos" className="hover:text-on-inverse">
                Combos
              </Link>
            </li>
          </ul>
        </nav>
        <nav aria-labelledby="footer-tienda" className="flex flex-col gap-3">
          <h2 id="footer-tienda" className="text-lg font-extrabold">
            Tienda
          </h2>
          <ul className="flex flex-col gap-2 text-on-inverse-muted">
            <li>
              <Link href="/productos" className="hover:text-on-inverse">
                Catálogo completo
              </Link>
            </li>
            <li>
              <Link href="/carrito" className="hover:text-on-inverse">
                Tu carrito
              </Link>
            </li>
            <li>
              <Link href="/blog" className="hover:text-on-inverse">
                Blog
              </Link>
            </li>
          </ul>
        </nav>
        <div className="flex flex-col gap-3">
          <h2 className="text-lg font-extrabold">Cómo comprar</h2>
          <p className="text-on-inverse-muted">
            Pagás con Mercado Pago o en efectivo. Retirás en el local o coordinamos la entrega por
            WhatsApp.
          </p>
          <a
            href={whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            className="self-start rounded-lg bg-primary px-4 py-2 font-semibold text-primary-fg transition-colors hover:bg-primary/85"
          >
            Escribinos por WhatsApp
          </a>
        </div>
      </div>
      <div className="mx-auto max-w-7xl px-4 pb-12 text-sm text-on-inverse-muted">
        <p>MTZ Sport · Castelar, Buenos Aires</p>
        <p className="mt-2">
          Fotos:{" "}
          {PHOTO_CREDITS.map((credit, index) => (
            <span key={credit.title}>
              “{credit.title}”, {credit.by}, {credit.licence}
              {index < PHOTO_CREDITS.length - 1 ? " · " : ""}
            </span>
          ))}
          , vía Wikimedia Commons.
        </p>
      </div>
    </footer>
  );
}
