// Playwright global setup: make sure the database the app under test uses (DATABASE_URL) has the
// seeded catalog and the admin_user mirror row for the e2e admin identity.
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "../../src/db/schema.ts";
import { seedDatabase } from "../../src/db/seed.ts";
import { E2E_ADMIN } from "../support/e2e-users.ts";

export default async function globalSetup() {
  try {
    process.loadEnvFile();
  } catch {
    // CI provides real environment variables directly
  }
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");
  const client = postgres(url, { max: 1, onnotice: () => {} });
  try {
    const db = drizzle(client, { schema });
    await seedDatabase(db);
    // Checkout tests really consume stock; top up the variants they buy so reruns stay green.
    await client`update variant set stock_quantity = 50, stock_reserved = 0
                  where sku in ('SHK-600-LIM', 'SHK-600-NEG', 'CAF-200-90', 'BETA-200', 'CRE-MONO-300')`;
    await db
      .insert(schema.adminUser)
      .values({ id: E2E_ADMIN.id, email: E2E_ADMIN.email, name: "E2E Admin" })
      .onConflictDoNothing({ target: schema.adminUser.id });
  } finally {
    await client.end();
  }
}
