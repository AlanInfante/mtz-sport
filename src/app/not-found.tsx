import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto flex max-w-xl flex-1 flex-col justify-center gap-4 p-6">
      <h1 className="text-3xl font-extrabold">No encontramos esa página</h1>
      <p className="text-fg-muted">
        Puede que el producto ya no esté disponible o que el link sea viejo.
      </p>
      <Link className="underline" href="/productos">
        Ver todos los productos
      </Link>
    </main>
  );
}
