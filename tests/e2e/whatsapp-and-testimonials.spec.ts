import { randomBytes } from "node:crypto";
import { expect, type Page, test } from "@playwright/test";
import { E2E_ADMIN } from "../support/e2e-users.ts";

const NUMBER = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER ?? "";

function waLink(href: string | null) {
  const url = new URL(href ?? "https://invalid.example");
  return { host: url.host, path: url.pathname, text: url.searchParams.get("text") ?? "" };
}

async function loginAsAdmin(page: Page, next: string) {
  await page.goto(`/admin/login?next=${encodeURIComponent(next)}`);
  await page.getByLabel("Email").fill(E2E_ADMIN.email);
  await page.getByLabel("Contraseña").fill(E2E_ADMIN.password);
  await page.getByRole("button", { name: "Ingresar" }).click();
  await expect(page).toHaveURL(new RegExp(`${next.replace(/\//g, "\\/")}$`));
}

test.describe("WhatsApp buttons", () => {
  for (const path of ["/", "/productos", "/producto/shaker-600ml", "/combos", "/blog"]) {
    test(`the floating button is on ${path} and opens wa.me with a greeting`, async ({ page }) => {
      await page.goto(path);
      const button = page.getByRole("link", { name: "Escribinos por WhatsApp" });
      await expect(button).toBeVisible();

      const link = waLink(await button.getAttribute("href"));
      expect(link.host).toBe("wa.me");
      expect(link.path).toBe(`/${NUMBER}`);
      expect(link.text).toMatch(/^Hola MTZ Sport/);
      await expect(button).toHaveAttribute("target", "_blank");
      await expect(button).toHaveAttribute("rel", /noopener/);
    });
  }

  test("a product page prefills the product's real name", async ({ page }) => {
    await page.goto("/producto/creatina-monohidratada-300g");
    const link = waLink(
      await page.getByRole("link", { name: "Consultar por WhatsApp" }).getAttribute("href"),
    );
    expect(link.path).toBe(`/${NUMBER}`);
    expect(link.text).toContain("Creatina Monohidratada 300g");
  });

  test("a combo page prefills the combo's real name, not generic text", async ({ page }) => {
    await page.goto("/combo/combo-fuerza");
    const link = waLink(
      await page.getByRole("link", { name: "Consultar por WhatsApp" }).getAttribute("href"),
    );
    expect(link.text).toContain("Combo Fuerza");
    expect(link.text).not.toBe("Hola MTZ Sport! Quiero hacer una consulta.");
  });

  test("the admin panel has no floating WhatsApp button", async ({ page }) => {
    await page.goto("/admin/login");
    await expect(page.getByTestId("floating-whatsapp")).toHaveCount(0);
  });
});

test.describe("testimonials", () => {
  test("the home shows the seeded published testimonial", async ({ page }) => {
    await page.goto("/");
    const section = page.getByRole("region", { name: "Lo que dicen nuestros clientes" });
    await expect(section).toBeVisible();
    await expect(section.getByText("Lucas M.")).toBeVisible();
  });

  test("an operator publishes a testimonial and hides it again; hidden ones never show", async ({
    page,
  }) => {
    const suffix = randomBytes(3).toString("hex");
    const name = `Cliente E2E ${suffix}`;
    const quote = `Excelente servicio ${suffix}`;

    await loginAsAdmin(page, "/admin/testimonios");
    await page.getByLabel("Nombre del cliente").first().fill(name);
    await page.getByLabel("Testimonio", { exact: true }).first().fill(quote);
    await page.getByLabel("Orden (0 = primero)").first().fill("0");
    await page.getByRole("button", { name: "Crear testimonio" }).click();
    await expect(page.getByText(quote).first()).toBeVisible();

    // Published: shows on the home (cache refreshes within a request or two).
    await expect
      .poll(
        async () => {
          await page.goto("/");
          return page.getByText(quote).count();
        },
        { timeout: 15_000, intervals: [250, 500, 1000] },
      )
      .toBeGreaterThan(0);

    // Hide it from the admin and confirm it disappears.
    await page.goto("/admin/testimonios");
    const row = page.getByRole("listitem").filter({ hasText: quote });
    await row.getByRole("button", { name: "Editar" }).click();
    await page
      .getByRole("listitem")
      .filter({ hasText: "Guardar cambios" })
      .getByLabel(/Publicado/)
      .uncheck();
    await page.getByRole("button", { name: "Guardar cambios" }).click();
    await expect(
      page.getByRole("listitem").filter({ hasText: quote }).getByText("Oculto"),
    ).toBeVisible();

    await expect
      .poll(
        async () => {
          await page.goto("/");
          return page.getByText(quote).count();
        },
        { timeout: 15_000, intervals: [250, 500, 1000] },
      )
      .toBe(0);
  });
});
