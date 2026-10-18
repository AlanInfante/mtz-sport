import type { Metadata } from "next";
import { Inter } from "next/font/google";
import type { ReactNode } from "react";
import { getEnv } from "@/lib/env";
import { siteUrl } from "@/lib/site";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  weight: ["400", "500", "600", "800"],
  display: "swap",
});

export function generateMetadata(): Metadata {
  return {
    metadataBase: new URL(siteUrl()),
    title: { default: "MTZ Sport", template: "%s | MTZ Sport" },
    description: "Suplementos deportivos con entrega local en Castelar, Zona Oeste.",
    // Google Search Console ownership: <meta name="google-site-verification" content="…">.
    verification: { google: getEnv().GOOGLE_SITE_VERIFICATION },
  };
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="es" className={`${inter.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
