import Link from "next/link";
import type { ReactNode } from "react";

const NAV = [
  { href: "/productos", label: "Productos" },
  { href: "/combos", label: "Combos" },
];

export function StorefrontHeader({ cart }: { cart?: ReactNode }) {
  return (
    <header className="border-b bg-surface">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-4">
        <Link href="/" className="text-xl font-extrabold tracking-tight">
          MTZ Sport
        </Link>
        <nav aria-label="Principal" className="flex items-center gap-6">
          {NAV.map((item) => (
            <Link key={item.href} href={item.href} className="font-medium hover:underline">
              {item.label}
            </Link>
          ))}
          {cart}
        </nav>
      </div>
    </header>
  );
}

export function StorefrontFooter() {
  return (
    <footer className="mt-16 border-t bg-surface">
      <div className="mx-auto max-w-7xl px-4 py-8 text-sm text-fg-muted">
        <p className="font-semibold text-fg">MTZ Sport</p>
        <p>Suplementos deportivos. Entrega en Castelar y Zona Oeste, o retirá en el local.</p>
      </div>
    </footer>
  );
}
