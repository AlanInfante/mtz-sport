import { releaseExpiredReservations } from "@/server/checkout/reservation";
import { isAuthorizedCron, unauthorizedResponse } from "@/server/cron/auth";

// Vercel Cron calls this every 5 minutes. Idempotent: a second run finds nothing left to release.
export async function GET(request: Request) {
  if (!isAuthorizedCron(request)) return unauthorizedResponse();

  const released = await releaseExpiredReservations();
  return Response.json({ ok: true, released }, { headers: { "Cache-Control": "no-store" } });
}
