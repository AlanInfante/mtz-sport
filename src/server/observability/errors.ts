import * as Sentry from "@sentry/nextjs";

// Error tracking facade. Sentry is initialised in src/sentry.server.config.ts only when a DSN is
// configured; without one these calls are harmless no-ops, so local development and tests never
// need a Sentry project.

export type ErrorContext = { requestId?: string; event?: string };

export function reportError(error: unknown, context: ErrorContext = {}): string | undefined {
  return Sentry.captureException(error, {
    tags: { ...(context.event ? { event: context.event } : {}) },
    extra: { request_id: context.requestId },
  });
}
