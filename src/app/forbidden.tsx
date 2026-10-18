import Link from "next/link";

export default function Forbidden() {
  return (
    <main className="mx-auto flex max-w-xl flex-col gap-4 p-6">
      <h1 className="text-3xl font-extrabold">Acceso denegado</h1>
      <p className="text-fg-muted">Tu cuenta no tiene permisos para ver esta sección.</p>
      <Link className="underline" href="/">
        Volver al inicio
      </Link>
    </main>
  );
}
