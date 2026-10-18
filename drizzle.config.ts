import { defineConfig } from "drizzle-kit";

// Standalone CLI config — drizzle-kit does not inherit Next's env loading. Load before reading
// DIRECT_URL below. Wrapped in try/catch: CI sets real environment variables directly, with no
// .env file on disk.
try {
  process.loadEnvFile();
} catch {
  // no .env file present; CI provides real environment variables directly
}

export default defineConfig({
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: {
    // DIRECT_URL (unpooled) is reserved for migrations; falls back to DATABASE_URL only in local
    // dev if DIRECT_URL is not yet set, per §10 of the blueprint.
    url: process.env.DIRECT_URL ?? process.env.DATABASE_URL ?? "",
  },
  strict: true,
  verbose: true,
});
