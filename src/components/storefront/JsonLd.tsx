import { serializeJsonLd } from "@/lib/seo";

/** Emits structured data in the server HTML. `data` is built from our own database values. */
export function JsonLd({ data }: { data: unknown }) {
  return (
    <script
      type="application/ld+json"
      // biome-ignore lint/security/noDangerouslySetInnerHtml: serializeJsonLd escapes "<" so the JSON can never terminate the script tag
      dangerouslySetInnerHTML={{ __html: serializeJsonLd(data) }}
    />
  );
}
