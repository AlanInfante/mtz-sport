import { createHash, timingSafeEqual } from "node:crypto";
import { getEnv } from "@/lib/env";

function digest(value: string) {
  return createHash("sha256").update(value).digest();
}

/**
 * True only for `Authorization: Bearer $CRON_SECRET`. Compared in constant time (on fixed-length
 * hashes) so response timing leaks nothing about the secret. Must run before any cron work.
 */
export function isAuthorizedCron(request: Request): boolean {
  const header = request.headers.get("authorization") ?? "";
  const expected = `Bearer ${getEnv().CRON_SECRET}`;
  return timingSafeEqual(digest(header), digest(expected));
}

export function unauthorizedResponse() {
  return Response.json({ ok: false, error: "unauthorized" }, { status: 401 });
}
