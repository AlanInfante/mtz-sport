import * as Sentry from "@sentry/nextjs";

// Runs once when the server boots. Validating env here makes a missing variable fail startup by
// name instead of surfacing as a broken payment call on the first request; then error tracking is
// switched on (only if a DSN is configured).
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { getEnv } = await import("./lib/env.ts");
    getEnv();
    const { initSentry } = await import("./sentry.server.config.ts");
    initSentry();
  }
}

// Reports unhandled errors thrown while rendering Server Components / running Server Actions.
export const onRequestError = Sentry.captureRequestError;
