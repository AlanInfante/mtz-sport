import Link from "next/link";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";

const NAV = [
  { href: "/admin", label: "Inicio" },
  { href: "/admin/categorias", label: "Categorías" },
  { href: "/admin/pedidos", label: "Pedidos" },
  { href: "/admin/productos", label: "Productos" },
  { href: "/admin/combos", label: "Combos" },
  { href: "/admin/banners", label: "Banners" },
  { href: "/admin/blog", label: "Blog" },
  { href: "/admin/testimonios", label: "Testimonios" },
];

export function AdminShell({
  email,
  signOut,
  children,
}: {
  email: string;
  signOut: () => Promise<void>;
  children: ReactNode;
}) {
  return (
    <div className="mx-auto flex min-h-screen max-w-7xl flex-col gap-6 p-6 md:flex-row">
      <aside className="flex shrink-0 flex-col gap-4 md:w-56">
        <p className="text-xl font-extrabold">MTZ Sport</p>
        <nav aria-label="Administración" className="flex flex-col gap-2">
          {NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              prefetch={false}
              className="rounded-md px-3 py-2 hover:bg-muted"
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <form action={signOut} className="mt-auto flex flex-col gap-2">
          <p className="truncate text-sm text-fg-muted">{email}</p>
          <Button type="submit" variant="outline">
            Cerrar sesión
          </Button>
        </form>
      </aside>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
