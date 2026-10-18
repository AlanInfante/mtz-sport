import { isAuthorizedCron, unauthorizedResponse } from "@/server/cron/auth";
import { logger, withRequestLogging } from "@/server/observability/logger";
import { reconcilePayments } from "@/server/observability/reconciliation";

// Vercel Cron calls this once a night (see vercel.json). Authorisation is checked BEFORE any work.
export async function GET(request: Request) {
  return withRequestLogging(
    "cron.reconcile_payments",
    async () => {
      if (!isAuthorizedCron(request)) return unauthorizedResponse();

      const report = await reconcilePayments();
      logger.annotate({
        orders_checked: report.ordersChecked,
        remote_payments_checked: report.remotePaymentsChecked,
        remote_check: report.remoteCheck,
        mismatches: report.mismatches.length,
      });
      return Response.json(
        { ok: true, clean: report.mismatches.length === 0, ...report },
        { headers: { "Cache-Control": "no-store" } },
      );
    },
    { requestId: request.headers.get("x-request-id") },
  );
}
