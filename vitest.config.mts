import path from "node:path";
import { defineConfig } from "vitest/config";

// Standalone CLI config — Vitest does not inherit Next's env loading. The setup file below
// (tests/setup.ts) calls process.loadEnvFile() so DATABASE_URL / TEST_DATABASE_URL and friends
// are available to every test in this run.
export default defineConfig({
  test: {
    environment: "node",
    globals: false,
    setupFiles: ["./tests/setup.ts"],
    globalSetup: ["./tests/global-setup.ts"],
    // Integration tests share one Postgres and truncate it, so files must not run concurrently.
    fileParallelism: false,
    include: ["tests/unit/**/*.test.ts", "tests/integration/**/*.test.ts", "src/**/*.test.ts"],
    exclude: ["blueprints/**", "node_modules/**", ".next/**", "tests/e2e/**"],
    testTimeout: 15000,
  },
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "./src"),
    },
  },
});
