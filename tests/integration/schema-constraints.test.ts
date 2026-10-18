import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { seedDatabase } from "../../src/db/seed.ts";
import { resetDb, testDb, testSql } from "../support/db.ts";

async function constraintOf(promise: Promise<unknown>): Promise<string | undefined> {
  try {
    await promise;
  } catch (error) {
    const cause = (error as { cause?: { constraint_name?: string } }).cause ?? error;
    return (cause as { constraint_name?: string }).constraint_name;
  }
  return undefined;
}

describe("schema constraints", () => {
  beforeAll(async () => {
    await resetDb();
    await seedDatabase(testDb);
  });

  afterAll(async () => {
    await testSql.end();
  });

  it("seed inserts the minimum catalog, combos, banner, testimonial and post", async () => {
    const [counts] = await testSql`
      select
        (select count(*) from product)::int as products,
        (select count(*) from product p where exists (select 1 from variant v where v.product_id = p.id))::int as products_with_variant,
        (select count(*) from combo)::int as combos,
        (select count(*) from combo c where exists (select 1 from combo_item i where i.combo_id = c.id))::int as combos_with_items,
        (select count(*) from banner)::int as banners,
        (select count(*) from testimonial where is_published)::int as testimonials,
        (select count(*) from blog_post where published_at is not null)::int as posts`;
    expect(counts?.products).toBeGreaterThanOrEqual(12);
    expect(counts?.products_with_variant).toBe(counts?.products);
    expect(counts?.combos).toBeGreaterThanOrEqual(2);
    expect(counts?.combos_with_items).toBe(counts?.combos);
    expect(counts?.banners).toBeGreaterThanOrEqual(1);
    expect(counts?.testimonials).toBeGreaterThanOrEqual(1);
    expect(counts?.posts).toBeGreaterThanOrEqual(1);
  });

  it("seeding twice changes nothing", async () => {
    const before = await testSql`select count(*)::int as n from product`;
    await seedDatabase(testDb);
    const after = await testSql`select count(*)::int as n from product`;
    expect(after[0]?.n).toBe(before[0]?.n);
  });

  it("rejects a cart_line with neither variant_id nor combo_id", async () => {
    const [cart] = await testSql`
      insert into cart (session_token, expires_at) values ('t-none', now() + interval '1 day') returning id`;
    const name = await constraintOf(
      testDb.execute(sql`insert into cart_line (cart_id, quantity) values (${cart?.id}, 1)`),
    );
    expect(name).toBe("chk_cart_line_exactly_one_item");
  });

  it("rejects a cart_line with both variant_id and combo_id", async () => {
    const [cart] = await testSql`
      insert into cart (session_token, expires_at) values ('t-both', now() + interval '1 day') returning id`;
    const [variant] = await testSql`select id from variant limit 1`;
    const [combo] = await testSql`select id from combo limit 1`;
    const name = await constraintOf(
      testDb.execute(
        sql`insert into cart_line (cart_id, variant_id, combo_id, quantity) values (${cart?.id}, ${variant?.id}, ${combo?.id}, 1)`,
      ),
    );
    expect(name).toBe("chk_cart_line_exactly_one_item");
  });

  it("rejects stock_reserved above stock_quantity on a variant", async () => {
    const [variant] = await testSql`select id, stock_quantity from variant limit 1`;
    const name = await constraintOf(
      testDb.execute(
        sql`update variant set stock_reserved = ${(variant?.stock_quantity as number) + 1} where id = ${variant?.id}`,
      ),
    );
    expect(name).toBe("chk_variant_reserved_lte_stock");
  });
});
