import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import HomePage from "../../src/app/(storefront)/page.tsx";
import { testimonial } from "../../src/db/schema.ts";
import { seedDatabase } from "../../src/db/seed.ts";
import { signInAsAdmin, startAuthServer, stopAuthServer } from "../support/admin-auth.ts";
import { clearRequestState } from "../support/cookie-jar.ts";
import { resetDb, testDb, testSql } from "../support/db.ts";

vi.mock("next/headers", () => import("../support/mock-next-headers.ts"));
vi.mock("next/cache", () => ({
  revalidateTag: vi.fn(),
  updateTag: vi.fn(),
  revalidatePath: vi.fn(),
  cacheTag: vi.fn(),
  cacheLife: vi.fn(),
}));
vi.mock("next/server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/server")>()),
  connection: async () => {},
}));

const valid = { customerName: "Sofía R.", quote: "Llegó rapidísimo y el sabor es genial." };

describe("admin testimonials and the homepage trust section", () => {
  beforeAll(async () => {
    await startAuthServer();
  });

  beforeEach(async () => {
    clearRequestState();
    await resetDb();
  });

  afterAll(async () => {
    stopAuthServer();
    await testSql.end();
  });

  it("shows published testimonials in sort_order and never an unpublished one", async () => {
    const { getPublishedTestimonials } = await import("../../src/server/testimonials/queries.ts");
    await testDb.insert(testimonial).values([
      { customerName: "Tercera", quote: "c", sortOrder: 7 },
      { customerName: "Primera", quote: "a", sortOrder: 0 },
      { customerName: "Oculta", quote: "x", sortOrder: 1, isPublished: false },
      { customerName: "Segunda", quote: "b", sortOrder: 3 },
    ]);

    const names = (await getPublishedTestimonials()).map((t) => t.customerName);

    expect(names).toEqual(["Primera", "Segunda", "Tercera"]);
  });

  it("renders the trust section on the home with published testimonials, and nothing when there are none", async () => {
    await seedDatabase(testDb); // seeds one published testimonial
    const withOne = renderToStaticMarkup(await HomePage());
    expect(withOne).toContain("Lo que dicen nuestros clientes");
    expect(withOne).toContain("Lucas M.");

    await testDb.update(testimonial).set({ isPublished: false });
    const none = renderToStaticMarkup(await HomePage());
    expect(none).not.toContain("Lo que dicen nuestros clientes");
    expect(none).not.toContain("Lucas M.");
  });

  it("lets the operator create, publish, hide, edit and delete testimonials", async () => {
    const m = await import("../../src/server/testimonials/mutations.ts");
    const { getPublishedTestimonials } = await import("../../src/server/testimonials/queries.ts");
    await signInAsAdmin();

    const created = await m.createTestimonial({ ...valid, sortOrder: 2 });
    if (!created.ok) throw new Error("setup failed");
    expect((await getPublishedTestimonials()).map((t) => t.customerName)).toEqual(["Sofía R."]);

    const hidden = await m.updateTestimonial(created.data.id, { ...valid, isPublished: false });
    expect(hidden.ok && hidden.data.isPublished).toBe(false);
    expect(await getPublishedTestimonials()).toHaveLength(0);

    const edited = await m.updateTestimonial(created.data.id, { ...valid, quote: "Nuevo texto" });
    expect(edited.ok && edited.data.quote).toBe("Nuevo texto");
    expect(await getPublishedTestimonials()).toHaveLength(1);

    expect((await m.deleteTestimonial(created.data.id)).ok).toBe(true);
    expect(await testDb.select().from(testimonial)).toHaveLength(0);
  });

  it("validates input", async () => {
    const m = await import("../../src/server/testimonials/mutations.ts");
    await signInAsAdmin();

    for (const bad of [
      { ...valid, customerName: " " },
      { ...valid, quote: "" },
      { ...valid, quote: "x".repeat(601) },
      { ...valid, photoUrl: "javascript:alert(1)" },
    ]) {
      expect(await m.createTestimonial(bad), JSON.stringify(bad)).toMatchObject({
        ok: false,
        error: { code: "validation" },
      });
    }
    expect(await testDb.select().from(testimonial)).toHaveLength(0);
  });

  it("returns the typed unauthorized error and writes nothing without an admin session", async () => {
    const m = await import("../../src/server/testimonials/mutations.ts");
    const { listTestimonialsForAdmin } = await import("../../src/server/testimonials/queries.ts");
    const [row] = await testDb
      .insert(testimonial)
      .values({ customerName: "X", quote: "y" })
      .returning();
    const id = row?.id ?? "";

    for (const result of [
      await m.createTestimonial(valid),
      await m.updateTestimonial(id, valid),
      await m.deleteTestimonial(id),
    ]) {
      expect(result).toMatchObject({ ok: false, error: { code: "unauthorized" } });
    }
    await expect(listTestimonialsForAdmin()).rejects.toMatchObject({ ok: false });
    expect(await testDb.select().from(testimonial)).toHaveLength(1);
  });
});
