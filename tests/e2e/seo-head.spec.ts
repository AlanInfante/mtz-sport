import { expect, test } from "@playwright/test";

const PUBLIC_PAGES = [
  "/",
  "/productos",
  "/producto/shaker-premium-ena",
  "/combo/combo-fuerza",
  "/blog",
];

test.describe("<head> of public pages (raw server HTML, no JavaScript)", () => {
  for (const path of PUBLIC_PAGES) {
    test(`${path} carries the Search Console meta tag and a non-blocking GA4 script`, async ({
      request,
    }) => {
      const html = await (await request.get(path)).text();
      const head = html.slice(0, html.indexOf("</head>"));

      expect(head).toMatch(/<meta name="google-site-verification" content="[^"]+"/);
      // async => downloads in parallel and never blocks parsing or the first render.
      expect(head).toMatch(
        /<script[^>]*\basync\b[^>]*src="https:\/\/www\.googletagmanager\.com\/gtag\/js\?id=G-[A-Z0-9]+"/,
      );
    });
  }

  test("the admin panel does not load analytics", async ({ request }) => {
    const html = await (await request.get("/admin/login")).text();
    expect(html).not.toContain("googletagmanager.com");
  });
});
