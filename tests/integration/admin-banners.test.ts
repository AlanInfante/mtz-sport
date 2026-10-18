import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { banner } from "../../src/db/schema.ts";
import { parseArgentinaDateTime, toArgentinaInput } from "../../src/lib/schemas/banner.ts";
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

const valid = { imageUrl: "https://cdn.example.com/a.webp", headline: "Oferta" };
const hoursFromNow = (hours: number) => new Date(Date.now() + hours * 3_600_000);

describe("admin banners", () => {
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

  it("stops showing a banner whose active_to is in the past, without anyone deactivating it", async () => {
    const { getActiveBanners } = await import("../../src/server/banners/queries.ts");
    await testDb.insert(banner).values([
      { ...valid, headline: "Vigente" },
      { ...valid, headline: "Vencido", activeTo: hoursFromNow(-1) },
      { ...valid, headline: "Futuro", activeFrom: hoursFromNow(2) },
      { ...valid, headline: "Apagado", isActive: false },
      { ...valid, headline: "Hasta mañana", activeTo: hoursFromNow(24) },
    ]);

    const shown = (await getActiveBanners()).map((b) => b.headline).sort();

    expect(shown).toEqual(["Hasta mañana", "Vigente"]);
  });

  it("places a banner with sort_order 0 first in the carousel", async () => {
    const { getActiveBanners } = await import("../../src/server/banners/queries.ts");
    const { createBanner } = await import("../../src/server/banners/mutations.ts");
    await signInAsAdmin();
    await createBanner({ ...valid, headline: "Segundo", sortOrder: 5 });
    await createBanner({ ...valid, headline: "Tercero", sortOrder: 9 });
    await createBanner({ ...valid, headline: "Primero", sortOrder: 0 });

    const order = (await getActiveBanners()).map((b) => b.headline);

    expect(order).toEqual(["Primero", "Segundo", "Tercero"]);
  });

  it("creates, updates and deletes banners as an admin", async () => {
    const { createBanner, updateBanner, deleteBanner } = await import(
      "../../src/server/banners/mutations.ts"
    );
    await signInAsAdmin();

    const created = await createBanner({
      ...valid,
      ctaText: "Ver combos",
      ctaLink: "/combos",
      activeFrom: "2026-11-01T09:00",
      activeTo: "2026-11-30T23:59",
    });
    expect(created.ok).toBe(true);
    if (!created.ok) return;
    // Operators type Argentina time (UTC-3).
    expect(created.data.activeFrom?.toISOString()).toBe("2026-11-01T12:00:00.000Z");

    const updated = await updateBanner(created.data.id, { ...valid, headline: "Nuevo título" });
    expect(updated.ok && updated.data.headline).toBe("Nuevo título");
    expect((await deleteBanner(created.data.id)).ok).toBe(true);
    expect(await testDb.select().from(banner).where(eq(banner.id, created.data.id))).toHaveLength(
      0,
    );
  });

  it("validates images, links, dates and titles", async () => {
    const { createBanner } = await import("../../src/server/banners/mutations.ts");
    await signInAsAdmin();

    const bad = [
      { ...valid, imageUrl: "" },
      { ...valid, imageUrl: "javascript:alert(1)" },
      { ...valid, headline: "  " },
      { ...valid, ctaText: "Ir", ctaLink: "javascript:alert(1)" },
      { ...valid, ctaText: "Ir", ctaLink: "//evil.example.com" },
      { ...valid, ctaText: "Ir" },
      { ...valid, activeFrom: "2026-11-10T10:00", activeTo: "2026-11-01T10:00" },
      { ...valid, activeFrom: "no-es-una-fecha" },
    ];
    for (const input of bad) {
      expect(await createBanner(input), JSON.stringify(input)).toMatchObject({
        ok: false,
        error: { code: "validation" },
      });
    }
    expect(await testDb.select().from(banner)).toHaveLength(0);
  });

  it("returns the typed unauthorized error and writes nothing without an admin session", async () => {
    const { createBanner, updateBanner, deleteBanner } = await import(
      "../../src/server/banners/mutations.ts"
    );
    const { listBannersForAdmin } = await import("../../src/server/banners/queries.ts");
    const [existing] = await testDb.insert(banner).values(valid).returning();
    const id = existing?.id ?? "";

    expect(await createBanner(valid)).toMatchObject({ ok: false, error: { code: "unauthorized" } });
    expect(await updateBanner(id, { ...valid, headline: "X" })).toMatchObject({
      ok: false,
      error: { code: "unauthorized" },
    });
    expect(await deleteBanner(id)).toMatchObject({ ok: false, error: { code: "unauthorized" } });
    await expect(listBannersForAdmin()).rejects.toMatchObject({ ok: false });
    const rows = await testDb.select().from(banner);
    expect(rows).toHaveLength(1);
    expect(rows[0]?.headline).toBe("Oferta");
  });

  it("round-trips dates through the Argentina-time input format", () => {
    const date = parseArgentinaDateTime("2026-12-24T18:30");
    expect(date?.toISOString()).toBe("2026-12-24T21:30:00.000Z");
    expect(toArgentinaInput(date)).toBe("2026-12-24T18:30");
    expect(toArgentinaInput(null)).toBe("");
    expect(parseArgentinaDateTime("")).toBeNull();
    expect(parseArgentinaDateTime("garbage")).toBeNull();
  });
});
