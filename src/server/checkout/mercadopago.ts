import { createHmac, timingSafeEqual } from "node:crypto";
import { MercadoPagoConfig, Payment, Preference } from "mercadopago";
import { getEnv } from "@/lib/env";
import { absoluteUrl, SITE_NAME } from "@/lib/site";

// Thin Mercado Pago layer: Checkout Pro preferences, payment lookups and webhook signature
// verification. Card data never touches this system — the buyer pays on Mercado Pago's page.

function client() {
  return new MercadoPagoConfig({ accessToken: getEnv().MERCADOPAGO_ACCESS_TOKEN });
}

export type PreferenceInput = {
  orderId: string;
  publicToken: string;
  items: {
    id: string;
    title: string;
    quantity: number;
    unitPriceCents: number;
    currency: string;
  }[];
  payer: { name: string; email?: string; phone?: string };
  expiresAt: Date;
};

export type PreferenceResult = { preferenceId: string; initPoint: string };

/** Mercado Pago wants decimal pesos; this is the only place cents become a decimal. */
function toPesos(cents: number): number {
  return Math.round(cents) / 100;
}

export async function createPreference(input: PreferenceInput): Promise<PreferenceResult> {
  const success = absoluteUrl(`/checkout/exito?token=${input.publicToken}`);
  const failure = absoluteUrl(`/checkout/error?token=${input.publicToken}`);
  const isPublicHttps = success.startsWith("https://");

  const created = await new Preference(client()).create({
    body: {
      items: input.items.map((item) => ({
        id: item.id,
        title: item.title,
        quantity: item.quantity,
        unit_price: toPesos(item.unitPriceCents),
        currency_id: item.currency,
      })),
      external_reference: input.orderId,
      back_urls: { success, failure, pending: success },
      // Mercado Pago only honours auto_return / notifications for publicly reachable https URLs.
      ...(isPublicHttps ? { auto_return: "approved" as const } : {}),
      notification_url: absoluteUrl("/api/webhooks/mercadopago"),
      statement_descriptor: SITE_NAME.replace(/\s+/g, "").toUpperCase().slice(0, 16),
      payer: {
        name: input.payer.name,
        ...(input.payer.email ? { email: input.payer.email } : {}),
      },
      expires: true,
      expiration_date_to: input.expiresAt.toISOString(),
    },
  });

  if (!created.id || !created.init_point) {
    throw new Error("Mercado Pago did not return a preference id and init_point");
  }
  return { preferenceId: created.id, initPoint: created.init_point };
}

export type MercadoPagoPayment = {
  id: string;
  status: string;
  statusDetail: string | null;
  amountCents: number;
  currency: string;
  externalReference: string | null;
};

/** Fetches the REAL payment from Mercado Pago. The webhook body is never trusted for any of this. */
export async function fetchPayment(paymentId: string): Promise<MercadoPagoPayment> {
  const payment = await new Payment(client()).get({ id: paymentId });
  return {
    id: String(payment.id ?? paymentId),
    status: String(payment.status ?? "unknown"),
    statusDetail: payment.status_detail ?? null,
    amountCents: Math.round((payment.transaction_amount ?? 0) * 100),
    currency: payment.currency_id ?? "ARS",
    externalReference: payment.external_reference ?? null,
  };
}

/**
 * Verifies Mercado Pago's `x-signature` header (`ts=<unix>,v1=<hmac>`). The signed manifest is
 * `id:<data.id>;request-id:<x-request-id>;ts:<ts>;` hashed with HMAC-SHA256 and the webhook secret.
 * Must run before the body is treated as anything but untrusted bytes.
 */
export function verifyWebhookSignature(input: {
  signatureHeader: string | null;
  requestId: string | null;
  dataId: string | null;
  secret?: string;
}): boolean {
  const { signatureHeader, requestId, dataId } = input;
  if (!signatureHeader || !requestId || !dataId) return false;

  const parts = Object.fromEntries(
    signatureHeader.split(",").map((part) => {
      const [key, ...rest] = part.trim().split("=");
      return [key, rest.join("=")];
    }),
  );
  const ts = parts.ts;
  const received = parts.v1;
  if (!ts || !received) return false;

  const secret = input.secret ?? getEnv().MERCADOPAGO_WEBHOOK_SECRET;
  // Mercado Pago lowercases alphanumeric ids in the manifest.
  const manifest = `id:${dataId.toLowerCase()};request-id:${requestId};ts:${ts};`;
  const expected = createHmac("sha256", secret).update(manifest).digest("hex");

  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(received, "utf8");
  return a.length === b.length && timingSafeEqual(a, b);
}

export type RemotePaymentSummary = MercadoPagoPayment;

/**
 * Payments Mercado Pago changed in the last `hours` hours (newest first), across result pages.
 * Used by the nightly reconciliation to catch webhooks that never arrived.
 */
export async function searchRecentPayments(hours: number): Promise<RemotePaymentSummary[]> {
  const payments = new Payment(client());
  const found: RemotePaymentSummary[] = [];
  const pageSize = 100;
  const maxPages = 10;

  for (let page = 0; page < maxPages; page++) {
    const response = await payments.search({
      options: {
        sort: "date_last_updated",
        criteria: "desc",
        range: "date_last_updated",
        begin_date: `NOW-${Math.max(1, Math.ceil(hours))}HOURS`,
        end_date: "NOW",
        limit: pageSize,
        offset: page * pageSize,
      },
    });
    const results = response.results ?? [];
    for (const payment of results) {
      found.push({
        id: String(payment.id ?? ""),
        status: String(payment.status ?? "unknown"),
        statusDetail: payment.status_detail ?? null,
        amountCents: Math.round((payment.transaction_amount ?? 0) * 100),
        currency: payment.currency_id ?? "ARS",
        externalReference: payment.external_reference ?? null,
      });
    }
    if (results.length < pageSize) break;
  }
  return found;
}
