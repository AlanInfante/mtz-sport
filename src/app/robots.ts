import type { MetadataRoute } from "next";
import { absoluteUrl } from "@/lib/site";

// The public storefront is crawlable. The admin panel and the API are not, and neither are the
// per-visitor pages (cart, checkout, order tracking), which are also marked noindex.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/admin/", "/api/", "/carrito", "/checkout", "/pedido/"],
      },
    ],
    sitemap: absoluteUrl("/sitemap.xml"),
  };
}
