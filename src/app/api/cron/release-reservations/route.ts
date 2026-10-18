import { releaseExpiredReservations } from "@/server/checkout/reservation";
import { isAuthorizedCron, unauthorizedResponse } from "@/server/cron/auth";
import { logger, withRequestLogging } from "@/server/observability/logger";

// Vercel Cron calls this every 5 minutes. Idempotent: a second run finds nothing left to release.
export async function GET(request: Request) {
  return withRequestLogging(
    "cron.release_reservations",
    async () => {
      if (!isAuthorizedCron(request)) return unauthorizedResponse();

      const released = await releaseExpiredReservations();
      logger.annotate({ released });
      return Response.json({ ok: true, released }, { headers: { "Cache-Control": "no-store" } });
    },
    { requestId: request.headers.get("x-request-id") },
  );
}
