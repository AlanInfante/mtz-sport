import { expect, type Page, test } from "@playwright/test";
import postgres from "postgres";

const PDP = "/producto/shaker-premium-ena";

// The cart total must always come from the database. These tests drive the real UI (drawer and
// /carrito) against the built app and a seeded database.

async function addShakerToCart(page: Page, path = PDP) {
  await page.goto(path);
  await page.getByRole("button", { name: "Agregar al carrito" }).click();
  await expect(page.getByRole("dialog", { name: "Tu carrito" })).toBeVisible();
}

test.describe("cart drawer", () => {
  test("adding a product opens the drawer with the real line and total", async ({ page }) => {
    await addShakerToCart(page);

    const drawer = page.getByRole("dialog", { name: "Tu carrito" });
    await expect(drawer.getByText("Shaker Premium ENA")).toBeVisible();
    await expect(drawer.getByTestId("cart-total")).toHaveText(/\$\s?8\.900/);
    await expect(page.getByTestId("cart-count")).toHaveText("1");
  });

  test("quantity controls recalculate the total on the server", async ({ page }) => {
    await addShakerToCart(page);
    const drawer = page.getByRole("dialog", { name: "Tu carrito" });

    await drawer.getByRole("button", { name: /Más unidades de Shaker/ }).click();
    await expect(drawer.getByTestId("cart-total")).toHaveText(/\$\s?17\.800/);
    await expect(page.getByTestId("cart-count")).toHaveText("2");
  });

  test("removing the last line shows the empty state with a catalog button", async ({ page }) => {
    await addShakerToCart(page);
    const drawer = page.getByRole("dialog", { name: "Tu carrito" });

    await drawer.getByRole("button", { name: "Quitar" }).click();

    await expect(drawer.getByText("Tu carrito está vacío")).toBeVisible();
    await expect(drawer.getByRole("link", { name: "Ver catálogo" })).toBeVisible();
    await expect(page.getByTestId("cart-count")).toHaveText("0");
  });

  test("the cart page lists the same lines and survives a reload", async ({ page }) => {
    await addShakerToCart(page);

    await page.goto("/carrito");
    await expect(page.getByRole("heading", { name: "Tu carrito", level: 1 })).toBeVisible();
    await expect(page.getByText("Shaker Premium ENA")).toBeVisible();
    await expect(page.getByTestId("cart-total")).toHaveText(/\$\s?8\.900/);

    await page.reload();
    await expect(page.getByText("Shaker Premium ENA")).toBeVisible();
  });

  test("an empty cart page offers the catalog", async ({ page }) => {
    await page.goto("/carrito");
    await expect(page.getByText("Tu carrito está vacío")).toBeVisible();
    await page.getByRole("link", { name: "Ver catálogo" }).click();
    await expect(page).toHaveURL(/\/productos$/);
  });

  test("a price changed in the database shows up in the cart, never a cached client price", async ({
    page,
  }) => {
    // Its own product, so the price edit cannot disturb tests running in parallel.
    await addShakerToCart(page, "/producto/pre-workout-wild-gentech");
    const sql = postgres(process.env.DATABASE_URL ?? "", { max: 1, onnotice: () => {} });
    try {
      await sql`update variant set price_cents = 1990000 where sku = 'CAF-200-90'`;
      await page.reload();
      await page.getByRole("button", { name: /Abrir carrito/ }).click();
      const drawer = page.getByRole("dialog", { name: "Tu carrito" });
      await expect(drawer.getByTestId("cart-total")).toHaveText(/\$\s?19\.900/);
    } finally {
      await sql`update variant set price_cents = 1890000 where sku = 'CAF-200-90'`;
      await sql.end();
    }
  });
});
