import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";

export default function HomePage() {
  return (
    <main className="flex flex-col items-start gap-6 py-12">
      <h1 className="max-w-2xl text-5xl font-extrabold leading-tight tracking-tight">
        Suplementos para entrenar en serio
      </h1>
      <p className="max-w-xl text-lg text-fg-muted">
        Creatina, proteínas, pre-entrenos y accesorios. Entrega en Castelar y Zona Oeste, o retirá
        en el local.
      </p>
      <Link href="/productos" className={buttonVariants({ size: "lg" })}>
        Ver productos
      </Link>
    </main>
  );
}
