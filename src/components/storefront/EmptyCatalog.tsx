import { buttonVariants } from "@/components/ui/button";

export function EmptyCatalog({ message, whatsappHref }: { message: string; whatsappHref: string }) {
  return (
    <div className="flex flex-col items-start gap-4 rounded-xl border bg-card p-8">
      <p className="text-lg font-semibold">{message}</p>
      <p className="text-fg-muted">Escribinos y te ayudamos a encontrar lo que buscás.</p>
      <a href={whatsappHref} target="_blank" rel="noopener noreferrer" className={buttonVariants()}>
        Consultar por WhatsApp
      </a>
    </div>
  );
}
