/** "Consultar por WhatsApp" for one product/combo: href is a prebuilt wa.me link with the real name. */
export function WhatsAppProductButton({ href }: { href: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex h-12 items-center justify-center rounded-lg bg-success px-6 font-bold text-success-fg transition-opacity hover:opacity-90"
    >
      Consultar por WhatsApp
    </a>
  );
}
