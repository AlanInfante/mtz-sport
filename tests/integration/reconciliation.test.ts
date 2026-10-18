import { eq } from "drizzle-orm";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET as reconcileCron } from "../../src/app/api/cron/reconcile-payments/route.ts";
import { order, payment } from "../../src/db/schema.ts";
import { setLogSink } from "../../src/server/observability/logger.ts";
import { reconcilePayments } from "../../src/server/observability/reconciliation.ts";
import { resetDb, testDb, testSql } from "../support/db.ts";
import { makeOrder } from "../support/factories.ts";

const mp = vi.hoisted(() => ({ search: vi.fn(), get: vi.fn(), create: vi.fn() }));
vi.mock("mercadopago", () => ({
  MercadoPagoConfig: class {
    constructor(readonly options: unknown) {}
  },
  Preference: class {
    create = mp.create;
  },
  Payment: class {
    get = mp.get;
    search = mp.search;
  },
}));
vi.mock("@sentry/nextjs", () => ({
  captureException: vi.fn(() => "evt"),
  captureRequestError: vi.fn(),
  init: vi.fn(),
}));

const paidOnline = (overrides: Record<string, unknown> = {}) =>
  makeOrder({
    status: "paid",
    paymentMethod: "mercadopago",
    payment: { status: "approved", providerPaymentId: "9001" },
    ...overrides,
  });

const noRemote = async () => [];
let lines: string[] = [];

afterAll(async () => {
  await testSql.end();
});

describe("payment reconciliation", () => {
  beforeEach(async () => {
    lines = [];
    setLogSink((line) => lines.push(line));
    mp.search.mockReset();
    mp.search.mockResolvedValue({ results: [] });
    await resetDb();
  });

  afterEach(() => setLogSink(null));

  it("reports zero mismatches over consistent data", async () => {
    await paidOnline();
    await paidOnline({ status: "delivered" });
    await makeOrder({ status: "pending_payment", paymentMethod: "mercadopago" });
    await makeOrder({ status: "cancelled", paymentMethod: "mercadopago" });
    await makeOrder({ status: "paid", paymentMethod: "cash" }); // cash is never reconciled online

    const report = await reconcilePayments({ fetchRemote: noRemote });

    expect(report.mismatches).toEqual([]);
    expect(report.remoteCheck).toBe("ok");
    expect(report.ordersChecked).toBe(4);
  });

  it("reports exactly one mismatch for a paid order whose payment row was deleted", async () => {
    const intact = await paidOnline();
    const broken = await paidOnline();
    await testDb.delete(payment).where(eq(payment.orderId, broken.id));

    const report = await reconcilePayments({ fetchRemote: noRemote });

    expect(report.mismatches).toHaveLength(1);
    expect(report.mismatches[0]).toMatchObject({ kind: "missing_payment", orderId: broken.id });
    expect(report.mismatches.some((m) => m.orderId === intact.id)).toBe(false);
  });

  it("flags a paid order whose payment is not approved, and an amount that does not match", async () => {
    const notApproved = await paidOnline({
      payment: { status: "pending", providerPaymentId: "1" },
    });
    const wrongAmount = await paidOnline({
      payment: { status: "approved", providerPaymentId: "2", amountCents: 5 },
    });

    const kinds = Object.fromEntries(
      (await reconcilePayments({ fetchRemote: noRemote })).mismatches.map((m) => [
        m.orderId,
        m.kind,
      ]),
    );

    expect(kinds).toEqual({
      [notApproved.id]: "payment_not_approved",
      [wrongAmount.id]: "amount_mismatch",
    });
  });

  it("flags an approved payment whose order never became paid (a lost webhook)", async () => {
    const stuck = await makeOrder({
      status: "pending_payment",
      paymentMethod: "mercadopago",
      payment: { status: "approved", providerPaymentId: "55" },
    });

    const report = await reconcilePayments({ fetchRemote: noRemote });

    expect(report.mismatches).toEqual([
      expect.objectContaining({ kind: "approved_but_order_unpaid", orderId: stuck.id }),
    ]);
  });

  it("catches a payment Mercado Pago approved that the webhook never delivered", async () => {
    const waiting = await makeOrder({
      status: "pending_payment",
      paymentMethod: "mercadopago",
      payment: { status: "pending" },
    });

    const report = await reconcilePayments({
      fetchRemote: async () => [
        {
          id: "777",
          status: "approved",
          statusDetail: "accredited",
          amountCents: 100000,
          currency: "ARS",
          externalReference: waiting.id,
        },
        // Not approved: irrelevant.
        {
          id: "778",
          status: "rejected",
          statusDetail: null,
          amountCents: 1,
          currency: "ARS",
          externalReference: waiting.id,
        },
        // A payment that points at no order we know about.
        {
          id: "779",
          status: "approved",
          statusDetail: null,
          amountCents: 1,
          currency: "ARS",
          externalReference: "99999999-9999-4999-8999-999999999999",
        },
      ],
    });

    expect(report.remotePaymentsChecked).toBe(3);
    expect(report.mismatches.map((m) => m.kind).sort()).toEqual([
      "remote_approved_not_reflected",
      "remote_payment_unknown_order",
    ]);
  });

  it("ignores orders outside the window and keeps working when Mercado Pago is down", async () => {
    const old = await paidOnline();
    await testDb.delete(payment).where(eq(payment.orderId, old.id));
    await testDb
      .update(order)
      .set({ updatedAt: new Date(Date.now() - 5 * 24 * 3_600_000) })
      .where(eq(order.id, old.id));
    const recent = await paidOnline();
    await testDb.delete(payment).where(eq(payment.orderId, recent.id));

    const report = await reconcilePayments({
      fetchRemote: async () => {
        throw new Error("mercadopago unreachable");
      },
    });

    expect(report.remoteCheck).toBe("failed");
    expect(report.remoteError).toContain("unreachable");
    expect(report.mismatches.map((m) => m.orderId)).toEqual([recent.id]);
  });

  it("alerts: one error log line per mismatch, searchable by order id", async () => {
    const broken = await paidOnline();
    await testDb.delete(payment).where(eq(payment.orderId, broken.id));

    await reconcilePayments({ fetchRemote: noRemote });

    const alerts = lines
      .map((line) => JSON.parse(line) as Record<string, unknown>)
      .filter((entry) => entry.event === "reconciliation.mismatch");
    expect(alerts).toHaveLength(1);
    expect(alerts[0]).toMatchObject({
      level: "error",
      kind: "missing_payment",
      order_id: broken.id,
    });
  });
});

describe("GET /api/cron/reconcile-payments", () => {
  const request = (secret?: string) =>
    new Request("http://localhost/api/cron/reconcile-payments", {
      headers: secret ? { authorization: `Bearer ${secret}` } : {},
    });

  beforeEach(async () => {
    setLogSink(() => {}); // the route logs to stdout; keep the test output readable
    mp.search.mockReset();
    mp.search.mockResolvedValue({ results: [] });
    await resetDb();
  });

  afterEach(() => setLogSink(null));

  it("reports zero mismatches over clean data and exactly one after a payment row is deleted", async () => {
    const target = await paidOnline();

    const clean = await reconcileCron(request(process.env.CRON_SECRET));
    expect(clean.status).toBe(200);
    expect(await clean.json()).toMatchObject({ ok: true, clean: true, mismatches: [] });

    await testDb.delete(payment).where(eq(payment.orderId, target.id));
    const broken = await reconcileCron(request(process.env.CRON_SECRET));
    const body = (await broken.json()) as { clean: boolean; mismatches: { orderId: string }[] };
    expect(body.clean).toBe(false);
    expect(body.mismatches).toHaveLength(1);
    expect(body.mismatches[0]?.orderId).toBe(target.id);
  });

  it("asks Mercado Pago for the recent payments", async () => {
    await reconcileCron(request(process.env.CRON_SECRET));
    expect(mp.search).toHaveBeenCalledWith(
      expect.objectContaining({
        options: expect.objectContaining({ range: "date_last_updated", end_date: "NOW" }),
      }),
    );
  });

  it("responds 401 and performs no work without the correct bearer token", async () => {
    await paidOnline();

    for (const bad of [request(), request("wrong"), request("")]) {
      const response = await reconcileCron(bad);
      expect(response.status).toBe(401);
    }
    expect(mp.search).not.toHaveBeenCalled();
  });
});
