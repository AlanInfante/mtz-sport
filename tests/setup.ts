// Vitest does not inherit Next's env loading. Load .env once, before any test file runs, so
// DATABASE_URL / TEST_DATABASE_URL and every other variable in .env.example are available.
try {
  process.loadEnvFile();
} catch {
  // no .env file present; CI provides real environment variables directly
}

// Tests never touch the development database: point every app-level connection string at the
// disposable test Postgres (docker-compose.yml) so `getDb()` and friends hit it transparently.
if (process.env.TEST_DATABASE_URL) {
  process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
  process.env.DIRECT_URL = process.env.TEST_DATABASE_URL;
}
