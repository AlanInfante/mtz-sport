import Image from "next/image";

/**
 * The store's one WhatsApp button: WhatsApp's logo, floating in the corner of every public page.
 * The layout renders it with a generic greeting. A product or combo page renders its own copy
 * (`forPage`) with that item's name in the message; while one is on the page, CSS hides the
 * layout's (see `[data-whatsapp-page]` in globals.css), so there is always exactly one.
 */
export function FloatingWhatsAppButton({ href, forPage }: { href: string; forPage?: boolean }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Escribinos por WhatsApp"
      data-testid="floating-whatsapp"
      {...(forPage ? { "data-whatsapp-page": "" } : { "data-whatsapp-global": "" })}
      className="fixed right-4 bottom-4 z-40 block size-16 rounded-full shadow-lg transition-transform hover:scale-110 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
    >
      <Image src="/brand/whatsapp.png" alt="" width={224} height={224} className="size-16" />
    </a>
  );
}
