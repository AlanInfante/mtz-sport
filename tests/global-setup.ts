// Runs once before the whole vitest run: bring the disposable test database up to the current
// schema by applying the generated migrations in ./drizzle (the same files `pnpm db:migrate` uses).
import path from "node:path";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";

export default async function setup() {
  try {
    process.loadEnvFile();
  } catch {
    // CI provides real environment variables directly
  }
  const url = process.env.TEST_DATABASE_URL;
  if (!url) throw new Error("TEST_DATABASE_URL is not set (run `pnpm test:db:up` and check .env)");
  const client = postgres(url, { max: 1, onnotice: () => {} });
  try {
    await migrate(drizzle(client), { migrationsFolder: path.resolve(process.cwd(), "drizzle") });
  } finally {
    await client.end();
  }
}
