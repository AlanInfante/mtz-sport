import { devices, expect, test } from "@playwright/test";

const PDP = "/producto/creatina-monohidrato-star-nutrition";
const LCP_BUDGET_MS = 2500;

// Device emulation without defaultBrowserType (Playwright forbids switching it inside a describe).
const { defaultBrowserType: _browser, ...pixel5 } = devices["Pixel 5"];

test.describe("public catalog without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("PLP lists published products with real prices in the raw HTML", async ({ page }) => {
    const response = await page.goto("/productos");
    expect(response?.status()).toBe(200);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByText("Creatina Monohidrato Star Nutrition")).toBeVisible();
    await expect(page.getByText(/\$\s?28\.900/).first()).toBeVisible();
  });

  test("PDP carries price, availability and Product JSON-LD in the server HTML", async ({
    page,
    request,
  }) => {
    const html = await (await request.get(PDP)).text();
    const match = html.match(/<script type="application\/ld\+json">(.*?)<\/script>/s);
    expect(match).not.toBeNull();
    const blocks = [...html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs)].map(
      (m) => JSON.parse(m[1] ?? "{}"),
    );
    const productLd = blocks.find((b) => b["@type"] === "Product");
    expect(productLd.offers.priceCurrency).toBe("ARS");
    expect(productLd.offers.price).toBe("28900.00");
    expect(productLd.offers.availability).toMatch(/schema\.org\/(InStock|OutOfStock)$/);

    await page.goto(PDP);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Creatina Monohidrato Star Nutrition",
    );
    await expect(page.getByText(/\$\s?28\.900/).first()).toBeVisible();
    await expect(page.getByText("Disponible").first()).toBeVisible();
  });
});

test.describe("HTTP status codes", () => {
  test("unknown product, combo and category slugs respond with a real 404", async ({ request }) => {
    for (const path of ["/producto/no-existe", "/combo/no-existe", "/productos/no-existe"]) {
      const response = await request.get(path);
      expect(response.status(), path).toBe(404);
    }
  });

  test("existing public pages respond 200", async ({ request }) => {
    for (const path of [
      "/",
      "/productos",
      "/productos/creatina",
      "/combos",
      "/combo/combo-fuerza",
    ]) {
      expect((await request.get(path)).status(), path).toBe(200);
    }
  });
});

test.describe("image optimisation", () => {
  test("catalog images go through next/image with responsive srcset and sizes", async ({
    page,
  }) => {
    for (const path of ["/productos", PDP]) {
      await page.goto(path);
      const images = page.locator("main img");
      const count = await images.count();
      expect(count, `${path} has images`).toBeGreaterThan(0);
      for (let i = 0; i < count; i++) {
        const image = images.nth(i);
        await expect(image).toHaveAttribute("src", /^\/_next\/image\?/);
        await expect(image).toHaveAttribute("srcset", /\/_next\/image\?.* \d+w/);
        await expect(image).toHaveAttribute("sizes", /.+/);
        await expect(image).toHaveAttribute("alt", /.*/);
      }
    }
  });
});

// Simulated mid-range phone on slow 4G (same profile Lighthouse uses): Pixel 5 viewport, 4x CPU
// slowdown, 1.6 Mbps down / 150 ms RTT.
test.describe("Core Web Vitals budget", () => {
  test.use({ ...pixel5 });

  test(`PDP LCP stays under ${LCP_BUDGET_MS}ms on a simulated mobile profile`, async ({
    page,
    context,
  }) => {
    await page.addInitScript(() => {
      (window as unknown as { __lcp: number }).__lcp = 0;
      new PerformanceObserver((list) => {
        const entries = list.getEntries();
        const last = entries[entries.length - 1];
        if (last) (window as unknown as { __lcp: number }).__lcp = last.startTime;
      }).observe({ type: "largest-contentful-paint", buffered: true });
    });

    const cdp = await context.newCDPSession(page);
    await cdp.send("Network.enable");
    await cdp.send("Network.emulateNetworkConditions", {
      offline: false,
      latency: 150,
      downloadThroughput: (1.6 * 1024 * 1024) / 8,
      uploadThroughput: (750 * 1024) / 8,
    });
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });

    await page.goto(PDP, { waitUntil: "load" });
    await page.waitForTimeout(500);
    const lcp = await page.evaluate(() => (window as unknown as { __lcp: number }).__lcp);

    expect(lcp, "an LCP entry was recorded").toBeGreaterThan(0);
    expect(lcp).toBeLessThan(LCP_BUDGET_MS);
  });
});
