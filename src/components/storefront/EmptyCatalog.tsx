import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";

export function EmptyCatalog({ message }: { message: string }) {
  return (
    <div className="flex flex-col items-start gap-4 rounded-card bg-card p-8">
      <p className="text-lg font-semibold">{message}</p>
      <p className="text-fg-muted">
        Escribinos con el botón de WhatsApp y te ayudamos a encontrar lo que buscás.
      </p>
      <Link href="/productos" className={buttonVariants()}>
        Ver todos los productos
      </Link>
    </div>
  );
}
