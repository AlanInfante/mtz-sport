import { and, eq, gte } from "drizzle-orm";
import { getDb } from "@/db/client";
import { order, payment } from "@/db/schema";
import { type RemotePaymentSummary, searchRecentPayments } from "@/server/checkout/mercadopago";
import { reportError } from "./errors.ts";
import { logger } from "./logger.ts";

// Nightly reconciliation: Mercado Pago <-> local state. The webhook is the fast path; this job is
// the safety net that notices when it failed or never arrived (an outage, a bug, a wrong secret).
// It looks at a rolling window instead of "since the last run": the overlap makes a missed night
// harmless, and re-checking is idempotent (it only reads and reports).

export const RECONCILE_WINDOW_HOURS = 48;

const PAID_STATUSES = new Set(["paid", "preparing", "ready", "out_for_delivery", "delivered"]);

export type MismatchKind =
  | "missing_payment"
  | "payment_not_approved"
  | "amount_mismatch"
  | "approved_but_order_unpaid"
  | "remote_approved_not_reflected"
  | "remote_payment_unknown_order";

export type Mismatch = {
  kind: MismatchKind;
  orderId: string | null;
  detail: string;
};

export type ReconciliationReport = {
  windowHours: number;
  ordersChecked: number;
  remotePaymentsChecked: number;
  remoteCheck: "ok" | "skipped" | "failed";
  remoteError?: string;
  mismatches: Mismatch[];
};

type Options = {
  windowHours?: number;
  /** Source of the remote side; defaults to Mercado Pago's payment search. */
  fetchRemote?: (hours: number) => Promise<RemotePaymentSummary[]>;
};

export async function reconcilePayments(options: Options = {}): Promise<ReconciliationReport> {
  const windowHours = options.windowHours ?? RECONCILE_WINDOW_HOURS;
  const fetchRemote = options.fetchRemote ?? searchRecentPayments;
  const since = new Date(Date.now() - windowHours * 3_600_000);
  const db = getDb();
  const mismatches: Mismatch[] = [];

  // --- Local side: every online order touched in the window against its payment row. ---------
  const rows = await db
    .select({
      orderId: order.id,
      status: order.status,
      totalCents: order.totalCents,
      currency: order.currency,
      paymentId: payment.id,
      paymentStatus: payment.status,
      paymentAmount: payment.amountCents,
      providerPaymentId: payment.providerPaymentId,
    })
    .from(order)
    .leftJoin(payment, and(eq(payment.orderId, order.id), eq(payment.provider, "mercadopago")))
    .where(and(eq(order.paymentMethod, "mercadopago"), gte(order.updatedAt, since)));

  const byOrder = new Map<string, (typeof rows)[number]>();
  for (const row of rows) {
    byOrder.set(row.orderId, row);
    const paidLocally = PAID_STATUSES.has(row.status);

    if (paidLocally && !row.paymentId) {
      mismatches.push({
        kind: "missing_payment",
        orderId: row.orderId,
        detail: `Order is ${row.status} but has no Mercado Pago payment row`,
      });
    } else if (paidLocally && row.paymentStatus !== "approved") {
      mismatches.push({
        kind: "payment_not_approved",
        orderId: row.orderId,
        detail: `Order is ${row.status} but its payment is ${row.paymentStatus}`,
      });
    } else if (paidLocally && row.paymentAmount !== row.totalCents) {
      mismatches.push({
        kind: "amount_mismatch",
        orderId: row.orderId,
        detail: `Order total ${row.totalCents} differs from the payment amount ${row.paymentAmount}`,
      });
    } else if (!paidLocally && row.status !== "cancelled" && row.paymentStatus === "approved") {
      mismatches.push({
        kind: "approved_but_order_unpaid",
        orderId: row.orderId,
        detail: `Payment is approved but the order is still ${row.status}`,
      });
    }
  }

  // --- Remote side: what Mercado Pago says it collected, against what we recorded. ----------
  let remote: RemotePaymentSummary[] = [];
  let remoteCheck: ReconciliationReport["remoteCheck"] = "ok";
  let remoteError: string | undefined;
  try {
    remote = await fetchRemote(windowHours);
  } catch (error) {
    remoteCheck = "failed";
    remoteError = error instanceof Error ? error.message : String(error);
    logger.error("reconciliation.remote_unavailable", error);
  }

  for (const remotePayment of remote) {
    if (remotePayment.status !== "approved" || !remotePayment.externalReference) continue;
    const local = byOrder.get(remotePayment.externalReference);
    if (!local) {
      // Not in the local window: either another app's payment or an order outside the window.
      const [found] = await db
        .select({ id: order.id, status: order.status })
        .from(order)
        .where(eq(order.id, remotePayment.externalReference))
        .limit(1);
      if (!found) {
        mismatches.push({
          kind: "remote_payment_unknown_order",
          orderId: null,
          detail: `Mercado Pago payment ${remotePayment.id} points at an order that does not exist`,
        });
      }
      continue;
    }
    if (!PAID_STATUSES.has(local.status) || local.paymentStatus !== "approved") {
      mismatches.push({
        kind: "remote_approved_not_reflected",
        orderId: local.orderId,
        detail: `Mercado Pago approved payment ${remotePayment.id} but the order is ${local.status} / payment ${local.paymentStatus ?? "missing"}`,
      });
    }
  }

  // The same order can trip several checks; report each order once, most specific first.
  const seen = new Set<string>();
  const unique = mismatches.filter((mismatch) => {
    const key = mismatch.orderId ?? mismatch.detail;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  const report: ReconciliationReport = {
    windowHours,
    ordersChecked: rows.length,
    remotePaymentsChecked: remote.length,
    remoteCheck,
    ...(remoteError ? { remoteError } : {}),
    mismatches: unique,
  };

  // Alert: one error log line per mismatch (searchable by order id) and one tracker event.
  for (const mismatch of unique) {
    logger.error("reconciliation.mismatch", undefined, {
      kind: mismatch.kind,
      order_id: mismatch.orderId,
      detail: mismatch.detail,
    });
  }
  if (unique.length > 0) {
    reportError(new Error(`Payment reconciliation found ${unique.length} mismatch(es)`), {
      event: "reconciliation.mismatch",
    });
  }
  return report;
}

async function main() {
  const hoursArg = process.argv.find((arg) => arg.startsWith("--hours="));
  const windowHours = hoursArg ? Number(hoursArg.split("=")[1]) : undefined;
  const report = await reconcilePayments(windowHours ? { windowHours } : {});
  console.log(JSON.stringify(report, null, 2));
  process.exit(report.mismatches.length > 0 ? 2 : 0);
}

if (process.argv[1]?.endsWith("reconciliation.ts")) {
  try {
    process.loadEnvFile();
  } catch {
    // CI provides real environment variables directly
  }
  main().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}
