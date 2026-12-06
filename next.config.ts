import { execSync } from "node:child_process";
import { withSentryConfig } from "@sentry/nextjs/config";
import type { NextConfig } from "next";

// React's dev build needs eval() to rebuild server call stacks; production never uses it, so the
// relaxation is development-only.
const devScriptEval = process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : "";

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  {
    key: "Content-Security-Policy",
    value: `default-src 'self'; img-src 'self' data: https://*.supabase.co https://*.google-analytics.com https://www.googletagmanager.com; connect-src 'self' https://*.supabase.co https://api.mercadopago.com https://*.google-analytics.com https://*.analytics.google.com https://www.googletagmanager.com; script-src 'self' 'unsafe-inline'${devScriptEval} https://www.googletagmanager.com; style-src 'self' 'unsafe-inline'; frame-src https://www.mercadopago.com.ar`,
  },
];

/** The deployed build's identity: CI / Vercel provide it; locally it is the current git commit. */
function resolveRelease(): string {
  const fromEnv =
    process.env.SENTRY_RELEASE || process.env.VERCEL_GIT_COMMIT_SHA || process.env.GITHUB_SHA;
  if (fromEnv) return fromEnv;
  try {
    return execSync("git rev-parse HEAD", { stdio: ["ignore", "pipe", "ignore"] })
      .toString()
      .trim();
  } catch {
    return "dev";
  }
}

const release = resolveRelease();
// Read back by src/lib/env.ts (getRelease) at runtime, so the SDK and the build agree.
process.env.SENTRY_RELEASE = release;

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  experimental: { authInterrupts: true },
  // Tailwind v4 is applied to every stylesheet by the scaffold's Turbopack loader
  // (@tailwindcss/turbopack) — the generated Next 16 setup, instead of @tailwindcss/postcss.
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  images: {
    remotePatterns: [{ protocol: "https", hostname: "*.supabase.co" }],
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

// Server-side error tracking only (no browser SDK, to keep the client bundle — and LCP — small).
// Source maps are uploaded only when a Sentry auth token is present (CI / Vercel production).
export default withSentryConfig(nextConfig, {
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,
  authToken: process.env.SENTRY_AUTH_TOKEN,
  release: { name: release },
  sourcemaps: { disable: !process.env.SENTRY_AUTH_TOKEN },
  telemetry: false,
  silent: true,
});
