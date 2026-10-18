// Vitest does not inherit Next's env loading. Load .env once, before any test file runs, so
// DATABASE_URL / TEST_DATABASE_URL and every other variable in .env.example are available.
try {
  process.loadEnvFile();
} catch {
  // no .env file present; CI provides real environment variables directly
}
