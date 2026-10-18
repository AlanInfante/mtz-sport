import { defineConfig, devices } from "@playwright/test";

// Standalone CLI config — the Playwright test runner does not inherit Next's env loading either.
try {
  process.loadEnvFile();
} catch {
  // no .env file present; CI provides real environment variables directly
}

export default defineConfig({
  testDir: "./tests/e2e",
  testIgnore: ["**/blueprints/**"],
  globalSetup: "./tests/e2e/global-setup.ts",
  fullyParallel: true,
  retries: 1,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  webServer: [
    {
      // Local stand-in for Supabase Auth (NEXT_PUBLIC_SUPABASE_URL points here during e2e).
      command: "pnpm exec tsx tests/support/run-fake-supabase.ts",
      port: 54330,
      reuseExistingServer: true,
    },
    {
      command: "pnpm build && pnpm start",
      url: "http://localhost:3000",
      reuseExistingServer: true,
      timeout: 180_000,
    },
  ],
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
});
