import { randomBytes } from "node:crypto";
import { expect, type Page, test } from "@playwright/test";
import { E2E_ADMIN } from "../support/e2e-users.ts";

async function loginAsAdmin(page: Page, next: string) {
  await page.goto(`/admin/login?next=${encodeURIComponent(next)}`);
  await page.getByLabel("Email").fill(E2E_ADMIN.email);
  await page.getByLabel("Contraseña").fill(E2E_ADMIN.password);
  await page.getByRole("button", { name: "Ingresar" }).click();
  await expect(page).toHaveURL(new RegExp(`${next.replace(/\//g, "\\/")}$`));
}

test("the Markdown editor renders a live preview while typing, without reloading", async ({
  page,
}) => {
  await loginAsAdmin(page, "/admin/blog/nuevo");
  const preview = page.getByTestId("markdown-preview");
  await expect(preview).toContainText("Acá vas a ver cómo queda el post");

  await page
    .getByLabel("Contenido (Markdown)")
    .fill("## Dosis diaria\n\nTomá **5 gramos** por día.");

  await expect(preview.getByRole("heading", { level: 2, name: "Dosis diaria" })).toBeVisible();
  await expect(preview.locator("strong")).toHaveText("5 gramos");
  await expect(page).toHaveURL(/\/admin\/blog\/nuevo$/);

  // Raw HTML typed by mistake (or on purpose) is shown as text, never executed.
  await page.getByLabel("Contenido (Markdown)").fill("<script>window.__pwned = true</script>");
  await expect(preview).toContainText("<script>");
  expect(
    await page.evaluate(() => (window as unknown as { __pwned?: boolean }).__pwned),
  ).toBeUndefined();
});

test("a post written in the admin is published and appears on the public blog", async ({
  page,
}) => {
  const suffix = randomBytes(3).toString("hex");
  const title = `E2E Post ${suffix}`;
  const slug = `e2e-post-${suffix}`;

  await loginAsAdmin(page, "/admin/blog/nuevo");
  await page.getByLabel("Título", { exact: true }).fill(title);
  await expect(page.getByLabel(/Slug/)).toHaveValue(slug);
  await page.getByLabel("Contenido (Markdown)").fill("## Un subtítulo\n\nContenido del post.");
  await page.getByRole("button", { name: "Crear post" }).click();

  await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
  await expect(page.getByText("Borrador", { exact: true })).toBeVisible();
  // Draft: invisible to the public.
  const draftResponse = await page.request.get(`/blog/${slug}`);
  expect(draftResponse.status()).toBe(404);

  await page.getByRole("button", { name: "Publicar ahora" }).click();
  await expect(page.getByRole("button", { name: "Pasar a borrador" })).toBeVisible();

  await expect
    .poll(async () => (await page.request.get(`/blog/${slug}`)).status(), { timeout: 15_000 })
    .toBe(200);
  await page.goto("/blog");
  await expect(page.getByRole("link", { name: new RegExp(title) })).toBeVisible();
  await page.goto(`/blog/${slug}`);
  await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
  await expect(page.getByRole("heading", { level: 2, name: "Un subtítulo" })).toBeVisible();
});
