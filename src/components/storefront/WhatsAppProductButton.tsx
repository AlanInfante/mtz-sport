import { buttonVariants } from "@/components/ui/button";

/** "Consultar por WhatsApp" for one product/combo: href is a prebuilt wa.me link with the real name. */
export function WhatsAppProductButton({ href }: { href: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={buttonVariants({ variant: "outline", size: "lg" })}
    >
      Consultar por WhatsApp
    </a>
  );
}
