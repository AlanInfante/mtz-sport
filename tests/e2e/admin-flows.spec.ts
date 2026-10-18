import { randomBytes } from "node:crypto";
import { expect, type Page, test } from "@playwright/test";
import postgres from "postgres";
import { E2E_ADMIN } from "../support/e2e-users.ts";

async function loginAsAdmin(page: Page, next = "/admin") {
  await page.goto(`/admin/login?next=${encodeURIComponent(next)}`);
  await page.getByLabel("Email").fill(E2E_ADMIN.email);
  await page.getByLabel("Contraseña").fill(E2E_ADMIN.password);
  await page.getByRole("button", { name: "Ingresar" }).click();
  await expect(page).toHaveURL(new RegExp(`${next.replace(/\//g, "\\/")}$`));
}

function db() {
  return postgres(process.env.DATABASE_URL ?? "", { max: 1, onnotice: () => {} });
}

// Critical flow #2: the operator publishes a new product with a variant and sees it in the store.
test("admin creates a product with a variant, publishes it, and it shows up in the public catalog", async ({
  page,
}) => {
  const suffix = randomBytes(3).toString("hex");
  const name = `E2E Producto ${suffix}`;
  const slug = `e2e-producto-${suffix}`;

  await loginAsAdmin(page, "/admin/productos");
  await page.getByRole("link", { name: "Nuevo producto" }).click();
  await expect(page.getByRole("heading", { name: "Nuevo producto" })).toBeVisible();

  await page.getByLabel("Nombre", { exact: true }).fill(name);
  await expect(page.getByLabel(/Slug/)).toHaveValue(slug);
  await page.getByLabel("Categoría").selectOption({ label: "Creatina" });
  await page.getByRole("button", { name: "Crear producto" }).click();

  // Publishing without a variant is refused with a clear message.
  await expect(page.getByRole("heading", { name })).toBeVisible();
  await page.getByRole("button", { name: "Publicar" }).click();
  await expect(page.getByText(/al menos una variante/i)).toBeVisible();

  await page.getByLabel("SKU", { exact: true }).fill(`E2E-${suffix}`);
  await page.getByLabel("Presentación", { exact: true }).fill("500g");
  await page.getByLabel("Precio ($)").fill("12.500");
  await page.getByLabel("Stock inicial").fill("7");
  await page.getByRole("button", { name: "Agregar variante" }).click();
  await expect(page.getByText(/SKU E2E-.*7/)).toBeVisible();

  await page.getByRole("button", { name: "Publicar" }).click();
  await expect(page.getByRole("button", { name: "Despublicar" })).toBeVisible();

  // The catalog cache is invalidated on publish: the new product shows up within a request or two
  // (statically prerendered pages regenerate stale-while-revalidate), never after the 300s cycle.
  const card = page.getByRole("link", { name: new RegExp(name) });
  await expect
    .poll(
      async () => {
        await page.goto("/productos/creatina");
        return card.count();
      },
      { timeout: 15_000, intervals: [250, 500, 1000] },
    )
    .toBeGreaterThan(0);
  await page.goto(`/producto/${slug}`);
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
  await expect(page.getByText(/\$\s?12\.500/).first()).toBeVisible();
});

// Critical flow #3: mark a cash order paid, then issue the internal receipt.
test("admin marks a cash order paid and opens its receipt", async ({ page }) => {
  const sql = db();
  const customer = `Cliente E2E ${randomBytes(3).toString("hex")}`;
  try {
    const [created] = await sql`
      insert into "order" (public_token, customer_name, phone, fulfillment_mode, payment_method, status, total_cents)
      values (${randomBytes(12).toString("base64url")}, ${customer}, '1155550000', 'pickup', 'cash', 'pending_payment', 5000000)
      returning id`;
    await sql`
      insert into order_line (order_id, item_type, item_id, name_snapshot, unit_price_cents, currency, quantity)
      values (${created?.id}, 'variant', gen_random_uuid(), 'Whey Protein 1kg — Chocolate', 2500000, 'ARS', 2)`;
    await sql`
      insert into payment (order_id, provider, status, amount_cents, currency)
      values (${created?.id}, 'cash', 'pending', 5000000, 'ARS')`;

    await loginAsAdmin(page, "/admin/pedidos");
    await page.getByRole("link", { name: customer }).click();
    await expect(page.getByRole("heading", { name: `Pedido de ${customer}` })).toBeVisible();
    await expect(page.getByRole("link", { name: "Ver comprobante" })).toHaveCount(0);

    await page.getByRole("button", { name: "Marcar pagado" }).click();
    await expect(page.getByText("Pagado", { exact: true }).first()).toBeVisible();

    await page.getByRole("link", { name: "Ver comprobante" }).click();
    await expect(page.getByText("Comprobante interno")).toBeVisible();
    await expect(page.getByRole("cell", { name: "Whey Protein 1kg — Chocolate" })).toBeVisible();
    await expect(page.getByText(/\$\s?50\.000/).first()).toBeVisible();
    await expect(page.getByText("no es una factura")).toBeVisible();

    const [audit] = await sql`select action from audit_log
      where target_id = ${created?.id} and action = 'order.marked_paid_cash'`;
    expect(audit?.action).toBe("order.marked_paid_cash");
  } finally {
    await sql.end();
  }
});

test("order pages require an admin session", async ({ page }) => {
  await page.goto("/admin/pedidos");
  await expect(page).toHaveURL(/\/admin\/login\?next=%2Fadmin%2Fpedidos$/);
});
