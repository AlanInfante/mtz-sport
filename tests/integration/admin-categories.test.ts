import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { category } from "../../src/db/schema.ts";
import { signInAsAdmin, startAuthServer, stopAuthServer } from "../support/admin-auth.ts";
import { clearRequestState } from "../support/cookie-jar.ts";
import { resetDb, testDb, testSql } from "../support/db.ts";

vi.mock("next/headers", () => import("../support/mock-next-headers.ts"));
vi.mock("next/cache", () => ({
  revalidateTag: vi.fn(),
  updateTag: vi.fn(),
  revalidatePath: vi.fn(),
}));
vi.mock("next/server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/server")>()),
  connection: async () => {},
}));

const validInput = { name: "Creatina", slug: "creatina", sortOrder: 1, isComboCategory: false };

describe("admin category CRUD", () => {
  beforeAll(async () => {
    await startAuthServer();
  });

  beforeEach(async () => {
    clearRequestState();
    await resetDb();
    vi.clearAllMocks();
  });

  afterAll(async () => {
    stopAuthServer();
    await testSql.end();
  });

  it("creates the category and revalidates the admin list so it shows without a manual reload", async () => {
    const { createCategory } = await import("../../src/server/catalog/mutations.ts");
    const { listCategoriesForAdmin } = await import("../../src/server/catalog/admin-queries.ts");
    await signInAsAdmin();

    const result = await createCategory(validInput);

    expect(result.ok).toBe(true);
    expect(revalidatePath).toHaveBeenCalledWith("/admin/categorias");
    const listed = await listCategoriesForAdmin();
    expect(listed.map((c) => c.slug)).toEqual(["creatina"]);
  });

  it("returns the typed unauthorized error and writes no row without an admin session", async () => {
    const { createCategory, updateCategory, deleteCategory } = await import(
      "../../src/server/catalog/mutations.ts"
    );
    const id = "33333333-3333-4333-8333-333333333333";

    for (const result of [
      await createCategory(validInput),
      await updateCategory(id, validInput),
      await deleteCategory(id),
    ]) {
      expect(result).toMatchObject({ ok: false, error: { code: "unauthorized" } });
    }
    expect(await testDb.select().from(category)).toHaveLength(0);
  });

  it("rejects an invalid slug and a duplicate slug with typed errors", async () => {
    const { createCategory } = await import("../../src/server/catalog/mutations.ts");
    await signInAsAdmin();

    expect(await createCategory({ ...validInput, slug: "Slug Con Espacios" })).toMatchObject({
      ok: false,
      error: { code: "validation" },
    });
    expect((await createCategory(validInput)).ok).toBe(true);
    expect(await createCategory(validInput)).toMatchObject({
      ok: false,
      error: { code: "conflict" },
    });
  });

  it("updates and deletes a category; refuses to delete one that still has products", async () => {
    const { createCategory, updateCategory, deleteCategory } = await import(
      "../../src/server/catalog/mutations.ts"
    );
    await signInAsAdmin();
    const created = await createCategory(validInput);
    if (!created.ok) throw new Error("setup failed");
    const id = created.data.id;

    const renamed = await updateCategory(id, { ...validInput, name: "Creatinas" });
    expect(renamed.ok && renamed.data.name).toBe("Creatinas");

    await testSql`insert into product (category_id, name, slug) values (${id}, 'P', 'p')`;
    expect(await deleteCategory(id)).toMatchObject({ ok: false, error: { code: "in_use" } });

    await testSql`delete from product where slug = 'p'`;
    expect((await deleteCategory(id)).ok).toBe(true);
    expect(await testDb.select().from(category).where(eq(category.id, id))).toHaveLength(0);
  });
});
