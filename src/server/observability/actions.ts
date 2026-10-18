import { headers } from "next/headers";
import { withRequestLogging } from "./logger.ts";

/**
 * withRequestLogging for Server Actions: picks up an incoming `x-request-id` (set by the platform
 * or a proxy) when there is one, otherwise generates an id for this call.
 */
export async function withActionLogging<T>(event: string, handler: () => Promise<T>): Promise<T> {
  let requestId: string | null = null;
  try {
    requestId = (await headers()).get("x-request-id");
  } catch {
    // Not inside a request scope (scripts, tests): a fresh id is generated.
  }
  return withRequestLogging(event, handler, { requestId });
}
