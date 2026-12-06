import { invalidateCatalog } from "@/server/catalog/cache";
import { verifyWebhookSignature } from "@/server/checkout/mercadopago";
import { handleMercadoPagoNotification, InvalidNotification } from "@/server/checkout/webhook";
import { reportError } from "@/server/observability/errors";
import { currentRequestId, logger, withRequestLogging } from "@/server/observability/logger";

// Mercado Pago payment notifications. Order of operations matters:
//   1. read the RAW body (nothing parses or rewrites it before the signature is checked),
//   2. verify the HMAC signature — failure is a 400 and writes nothing,
//   3. only then treat the body as (untrusted) data and process it.
// Logging never includes the payload itself, only ids and the outcome.

function dataIdFrom(url: URL, rawBody: string): string | null {
  const fromQuery = url.searchParams.get("data.id");
  if (fromQuery) return fromQuery;
  try {
    const id = (JSON.parse(rawBody) as { data?: { id?: unknown } }).data?.id;
    return id === undefined || id === null ? null : String(id);
  } catch {
    return null;
  }
}

export async function POST(request: Request) {
  return withRequestLogging(
    "mercadopago.webhook",
    async () => {
      const rawBody = await request.text();
      const url = new URL(request.url);

      const signed = verifyWebhookSignature({
        signatureHeader: request.headers.get("x-signature"),
        requestId: request.headers.get("x-request-id"),
        dataId: dataIdFrom(url, rawBody),
      });
      if (!signed) {
        logger.annotate({ rejected: "invalid_signature" });
        return Response.json({ ok: false, error: "invalid_signature" }, { status: 400 });
      }

      let payload: unknown;
      try {
        payload = JSON.parse(rawBody);
      } catch {
        logger.annotate({ rejected: "invalid_json" });
        return Response.json({ ok: false, error: "invalid_json" }, { status: 400 });
      }

      try {
        const outcome = await handleMercadoPagoNotification(payload);
        logger.annotate({ notification: outcome });
        // A processed payment can commit, retake or release held stock: refresh the catalog.
        if (outcome === "processed") invalidateCatalog();
        return Response.json({ ok: true, outcome });
      } catch (error) {
        if (error instanceof InvalidNotification) {
          logger.annotate({ rejected: "invalid_notification" });
          return Response.json({ ok: false, error: "invalid_notification" }, { status: 400 });
        }
        // 5xx makes Mercado Pago retry; the unprocessed payment_event row lets the retry finish
        // the job. Log and report here because the exception is turned into a 500 response.
        logger.error("mercadopago.webhook.processing_failed", error);
        reportError(error, { requestId: currentRequestId(), event: "mercadopago.webhook" });
        return Response.json({ ok: false, error: "processing_failed" }, { status: 500 });
      }
    },
    { requestId: request.headers.get("x-request-id") },
  );
}
