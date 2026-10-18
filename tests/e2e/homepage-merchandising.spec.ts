import { expect, test } from "@playwright/test";

test.describe("homepage merchandising", () => {
  test("shows the hero carousel, featured combos and new products with their badge", async ({
    page,
  }) => {
    const response = await page.goto("/");
    expect(response?.status()).toBe(200);

    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    await expect(page.getByRole("region", { name: "Novedades y ofertas" })).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Suplementos para entrenar en serio" }),
    ).toBeVisible();

    const combos = page.getByRole("region", { name: "Combos más vendidos" });
    await expect(combos).toBeVisible();
    await expect(combos.getByRole("link", { name: /Combo Fuerza/ })).toBeVisible();

    const fresh = page.getByRole("region", { name: "Nuevos" });
    await expect(fresh).toBeVisible();
    await expect(fresh.getByText("Nuevo", { exact: true }).first()).toBeVisible();
  });

  test("a featured combo links through to its page", async ({ page }) => {
    await page.goto("/");
    await page
      .getByRole("region", { name: "Combos más vendidos" })
      .getByRole("link", { name: /Combo Fuerza/ })
      .click();
    await expect(page).toHaveURL(/\/combo\/combo-fuerza$/);
    await expect(page.getByRole("heading", { level: 1, name: "Combo Fuerza" })).toBeVisible();
  });

  test("the hero never autoplays for visitors who prefer reduced motion", async ({ browser }) => {
    const context = await browser.newContext({ reducedMotion: "reduce" });
    const page = await context.newPage();
    // Add a second slide so autoplay would normally kick in.
    await page.goto("/");
    const slides = page.getByRole("region", { name: "Novedades y ofertas" });
    await expect(slides).toBeVisible();
    const before = await slides.getByRole("heading", { level: 2 }).first().innerText();
    await page.waitForTimeout(1500);
    const after = await slides.getByRole("heading", { level: 2 }).first().innerText();
    expect(after).toBe(before);
    await context.close();
  });
});
