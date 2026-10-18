import { sql as dsql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "../../src/db/schema.ts";

const url = process.env.TEST_DATABASE_URL;
if (!url) throw new Error("TEST_DATABASE_URL is not set");

// Separate connection for test fixtures/assertions; the code under test uses its own pool.
export const testSql = postgres(url, { max: 4, onnotice: () => {} });
export const testDb = drizzle(testSql, { schema });

const TABLES = [
  "audit_log",
  "payment_event",
  "payment",
  "reservation",
  "order_line",
  '"order"',
  "cart_line",
  "cart",
  "combo_item",
  "combo",
  "variant",
  "product",
  "category",
  "banner",
  "testimonial",
  "blog_post",
  "customer",
  "admin_user",
];

/** Empties every business table so each test file starts from a known state. */
export async function resetDb() {
  await testDb.execute(dsql.raw(`truncate table ${TABLES.join(", ")} restart identity cascade`));
}
