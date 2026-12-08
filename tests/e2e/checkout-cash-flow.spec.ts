import { expect, test } from "@playwright/test";
import postgres from "postgres";

// Critical flow #1: find a product, add it to the cart, check out paying cash, and follow the
// order on its private /pedido/[token] page.
test("buyer finds a product, pays cash and tracks the order", async ({ page }) => {
  await page.goto("/productos");
  await page.getByRole("link", { name: /Beta Alanina Star Nutrition/ }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: /Beta Alanina Star Nutrition/ }),
  ).toBeVisible();

  await page.getByRole("button", { name: "Agregar al carrito" }).click();
  const drawer = page.getByRole("dialog", { name: "Tu carrito" });
  await expect(drawer.getByTestId("cart-total")).toHaveText(/\$\s?27\.900/);
  await drawer.getByRole("link", { name: "Ir a pagar" }).click();

  await expect(page).toHaveURL(/\/checkout$/);
  await expect(page.getByRole("heading", { name: "Finalizar compra", level: 1 })).toBeVisible();

  await page.getByLabel("Nombre y apellido").fill("Ana Prueba");
  await page.getByLabel("Teléfono (WhatsApp)").fill("11 5555 0000");
  await page.getByLabel("Entrega en Castelar y Zona Oeste").check();
  await page.getByLabel("Dirección de entrega").fill("Calle Falsa 123, Castelar");
  await page.getByLabel("Efectivo").check();
  await page.getByRole("button", { name: "Confirmar pedido" }).click();

  await expect(page).toHaveURL(/\/checkout\/exito\?token=/);
  await expect(page.getByRole("heading", { name: "¡Gracias por tu compra!" })).toBeVisible();
  await expect(page.getByText("Pagás en efectivo cuando lo retirás o lo recibís")).toBeVisible();
  await expect(page.getByTestId("order-total")).toHaveText(/\$\s?27\.900/);

  await page.getByTestId("order-link").click();
  await expect(page).toHaveURL(/\/pedido\/[\w-]+$/);
  await expect(page.getByTestId("order-status")).toHaveText("Pendiente de pago");
  await expect(
    page.getByRole("main").getByText("Beta Alanina Star Nutrition").first(),
  ).toBeVisible();
  await expect(page.getByText("Calle Falsa 123, Castelar")).toBeVisible();

  // The cart is empty after checkout and the stock really left the shelf.
  await page.goto("/carrito");
  await expect(page.getByText("Tu carrito está vacío")).toBeVisible();
  const sql = postgres(process.env.DATABASE_URL ?? "", { max: 1, onnotice: () => {} });
  try {
    const [row] = await sql`select count(*)::int as n from reservation r
      join "order" o on o.id = r.order_id
      where o.customer_name = 'Ana Prueba' and r.committed_at is not null`;
    expect(row?.n).toBeGreaterThanOrEqual(1);
  } finally {
    await sql.end();
  }
});

test("checkout shows field errors and never creates an order from an empty cart", async ({
  page,
}) => {
  await page.goto("/checkout");
  await expect(page.getByText("Tu carrito está vacío")).toBeVisible();

  await page.goto("/producto/beta-alanina-star-nutrition");
  await page.getByRole("button", { name: "Agregar al carrito" }).click();
  await page
    .getByRole("dialog", { name: "Tu carrito" })
    .getByRole("link", { name: "Ir a pagar" })
    .click();
  await page.getByRole("button", { name: /Pagar con Mercado Pago|Confirmar pedido/ }).click();
  await expect(page.getByText("Ingresá tu nombre")).toBeVisible();
  await expect(page.getByText("Ingresá un teléfono válido")).toBeVisible();
  await expect(page).toHaveURL(/\/checkout$/);
});
