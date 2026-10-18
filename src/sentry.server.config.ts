import * as Sentry from "@sentry/nextjs";
import { getEnv, getRelease } from "./lib/env.ts";

/**
 * Server-side error tracking. Only active when SENTRY_DSN is set. Every event carries the build's
 * git SHA as its `release`, so an error can be traced to the exact deploy that produced it.
 *
 * Privacy: nothing about the visitor is collected — no cookies, headers, request bodies, query
 * strings, user info, local variables or database payloads. Customer data and credentials must
 * never leave the system through an error report; the request_id in the structured logs is the
 * link back to what happened.
 */
export function sentryOptions() {
  const env = getEnv();
  return {
    dsn: env.SENTRY_DSN,
    release: getRelease(),
    environment: env.SENTRY_ENVIRONMENT ?? env.NODE_ENV,
    tracesSampleRate: 0,
    dataCollection: {
      userInfo: false,
      cookies: false,
      httpHeaders: false,
      httpBodies: [],
      urlQueryParams: false,
      databaseQueryData: false,
      queues: false,
      stackFrameVariables: false,
    },
  } satisfies Parameters<typeof Sentry.init>[0];
}

export function initSentry(): boolean {
  const options = sentryOptions();
  if (!options.dsn) return false;
  Sentry.init(options);
  return true;
}
