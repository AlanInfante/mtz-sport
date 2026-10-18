import { verifyWebhookSignature } from "@/server/checkout/mercadopago";
import { handleMercadoPagoNotification, InvalidNotification } from "@/server/checkout/webhook";

// Mercado Pago payment notifications. Order of operations matters:
//   1. read the RAW body (nothing parses or rewrites it before the signature is checked),
//   2. verify the HMAC signature — failure is a 400 and writes nothing,
//   3. only then treat the body as (untrusted) data and process it.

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
  const rawBody = await request.text();
  const url = new URL(request.url);

  const signed = verifyWebhookSignature({
    signatureHeader: request.headers.get("x-signature"),
    requestId: request.headers.get("x-request-id"),
    dataId: dataIdFrom(url, rawBody),
  });
  if (!signed) {
    return Response.json({ ok: false, error: "invalid_signature" }, { status: 400 });
  }

  let payload: unknown;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return Response.json({ ok: false, error: "invalid_json" }, { status: 400 });
  }

  try {
    const outcome = await handleMercadoPagoNotification(payload);
    return Response.json({ ok: true, outcome });
  } catch (error) {
    if (error instanceof InvalidNotification) {
      return Response.json({ ok: false, error: "invalid_notification" }, { status: 400 });
    }
    console.error("mercadopago webhook failed", error);
    // 5xx makes Mercado Pago retry; the unprocessed payment_event row lets the retry finish the job.
    return Response.json({ ok: false, error: "processing_failed" }, { status: 500 });
  }
}
