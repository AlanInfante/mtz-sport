import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { generateMetadata } from "../../src/app/layout.tsx";
import { GoogleAnalytics } from "../../src/components/storefront/GoogleAnalytics.tsx";
import { getEnv } from "../../src/lib/env.ts";

// next/font only works inside the Next.js compiler.
vi.mock("next/font/google", () => ({ Inter: () => ({ variable: "font-inter" }) }));

describe("Search Console verification and GA4", () => {
  it("exposes the Search Console verification token through the root metadata", () => {
    const metadata = generateMetadata();
    expect(metadata.verification?.google).toBe(getEnv().GOOGLE_SITE_VERIFICATION);
    expect(metadata.verification?.google).toBeTruthy();
  });

  it("builds the GA4 snippet from NEXT_PUBLIC_GA_MEASUREMENT_ID, loaded async (non-blocking)", () => {
    const id = getEnv().NEXT_PUBLIC_GA_MEASUREMENT_ID;
    const html = renderToStaticMarkup(createElement(GoogleAnalytics, { measurementId: id }));

    expect(html).toContain(`src="https://www.googletagmanager.com/gtag/js?id=${id}"`);
    expect(html).toMatch(/<script[^>]*\basync\b[^>]*googletagmanager/);
    expect(html).toContain(`gtag('config', '${id}')`);
    // The loader must never be parser-blocking.
    expect(html).not.toMatch(/<script src="https:\/\/www\.googletagmanager\.com[^>]*><\/script>/);
  });

  it("rejects a malformed measurement id before it can reach the page", async () => {
    vi.resetModules();
    vi.stubEnv("NEXT_PUBLIC_GA_MEASUREMENT_ID", "G-1');alert(1);//");
    try {
      const fresh = await import("../../src/lib/env.ts");
      expect(() => fresh.getEnv()).toThrow(/NEXT_PUBLIC_GA_MEASUREMENT_ID/);
    } finally {
      vi.unstubAllEnvs();
    }
  });
});
