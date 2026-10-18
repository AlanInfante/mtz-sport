import { expect, test } from "@playwright/test";
import { E2E_ADMIN, E2E_STRANGER } from "../support/e2e-users.ts";

async function signIn(page: import("@playwright/test").Page, email: string, password: string) {
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Contraseña").fill(password);
  await page.getByRole("button", { name: "Ingresar" }).click();
}

test.describe("admin login", () => {
  test("anonymous visitors are redirected to the login with the original route in next", async ({
    page,
  }) => {
    await page.goto("/admin/categorias");
    await expect(page).toHaveURL(/\/admin\/login\?next=%2Fadmin%2Fcategorias$/);
    await expect(page.getByRole("heading", { name: "Panel MTZ Sport" })).toBeVisible();
  });

  test("valid credentials create a session and return to the requested route", async ({ page }) => {
    await page.goto("/admin/login?next=/admin");
    await signIn(page, E2E_ADMIN.email, E2E_ADMIN.password);
    await expect(page).toHaveURL(/\/admin$/);
    await expect(page.getByRole("heading", { name: "Panel de administración" })).toBeVisible();
    await expect(page.getByText(E2E_ADMIN.email)).toBeVisible();
  });

  test("invalid credentials show the same error whether or not the email exists", async ({
    page,
  }) => {
    await page.goto("/admin/login");
    await signIn(page, E2E_ADMIN.email, "wrong-password");
    const wrongPassword = await page.getByRole("alert").innerText();

    await page.goto("/admin/login");
    await signIn(page, "nobody@mtzsport.test", "whatever");
    const unknownEmail = await page.getByRole("alert").innerText();

    expect(wrongPassword).toBe(unknownEmail);
    await expect(page).toHaveURL(/\/admin\/login/);
  });

  test("a valid session without an admin_user row is denied access to the panel", async ({
    page,
  }) => {
    await page.goto("/admin/login?next=/admin");
    await signIn(page, E2E_STRANGER.email, E2E_STRANGER.password);
    await expect(page.getByRole("heading", { name: "Acceso denegado" })).toBeVisible();

    // With Cache Components the response is already streaming when the layout rejects the user, so
    // Next.js keeps HTTP 200 and marks the page noindex; the panel itself is never rendered.
    await page.goto("/admin");
    await expect(page.getByRole("heading", { name: "Acceso denegado" })).toBeVisible();
    await expect(page.locator('meta[name="robots"][content*="noindex"]').first()).toBeAttached();
    await expect(page.getByRole("button", { name: "Cerrar sesión" })).toHaveCount(0);
    await expect(page.getByRole("heading", { name: "Panel de administración" })).toHaveCount(0);
  });
});
