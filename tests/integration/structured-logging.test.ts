import * as Sentry from "@sentry/nextjs";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { addToCartAction } from "../../src/app/(storefront)/cart-actions.ts";
import { GET as releaseCron } from "../../src/app/api/cron/release-reservations/route.ts";
import { GET as healthGet } from "../../src/app/api/health/route.ts";
import { POST as webhookPost } from "../../src/app/api/webhooks/mercadopago/route.ts";
import {
  currentRequestId,
  logger,
  redact,
  setLogSink,
  withRequestLogging,
} from "../../src/server/observability/logger.ts";
import { resetDb, testSql } from "../support/db.ts";

vi.mock("@sentry/nextjs", () => ({
  captureException: vi.fn(() => "event-id-1"),
  captureRequestError: vi.fn(),
  init: vi.fn(),
}));
vi.mock("next/headers", () => import("../support/mock-next-headers.ts"));
vi.mock("next/cache", () => ({
  revalidateTag: vi.fn(),
  updateTag: vi.fn(),
  revalidatePath: vi.fn(),
  cacheTag: vi.fn(),
  cacheLife: vi.fn(),
}));
vi.mock("next/server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/server")>()),
  connection: async () => {},
}));

type Line = Record<string, unknown>;
let lines: string[] = [];

const parsed = (): Line[] => lines.map((line) => JSON.parse(line) as Line);

beforeEach(async () => {
  lines = [];
  setLogSink((line) => lines.push(line));
  vi.mocked(Sentry.captureException).mockClear();
  vi.mocked(Sentry.init).mockClear();
  await resetDb();
});

afterEach(() => {
  // Every line written during a test must be machine-readable and carry the three core fields.
  for (const line of lines) {
    const entry = JSON.parse(line) as Line;
    expect(entry).toHaveProperty("event");
    expect(entry).toHaveProperty("request_id");
    expect(entry).toHaveProperty("level");
    expect(line.startsWith("{")).toBe(true);
  }
  setLogSink(null);
});

afterAll(async () => {
  await testSql.end();
});

describe("structured request logging", () => {
  it("logs one JSON object with request_id, event and duration_ms when an operation finishes", async () => {
    await withRequestLogging("demo.operation", async () => ({ ok: true as const, data: 1 }));

    const [entry, ...rest] = parsed();
    expect(rest).toHaveLength(0);
    expect(entry).toMatchObject({ level: "info", event: "demo.operation", outcome: "ok" });
    expect(typeof entry?.request_id).toBe("string");
    expect(entry?.request_id).toMatch(/^[0-9a-f-]{36}$/);
    expect(typeof entry?.duration_ms).toBe("number");
    expect(entry?.duration_ms as number).toBeGreaterThanOrEqual(0);
    expect(typeof entry?.ts).toBe("string");
  });

  it("honours an incoming request id and shares it with every log line inside the operation", async () => {
    await withRequestLogging(
      "demo.nested",
      async () => {
        logger.info("demo.step", { step: 1 });
        logger.warn("demo.warning", { reason: "something odd" });
        expect(currentRequestId()).toBe("req-from-platform");
      },
      { requestId: "req-from-platform" },
    );

    const entries = parsed();
    expect(entries.map((e) => e.event)).toEqual(["demo.step", "demo.warning", "demo.nested"]);
    expect(new Set(entries.map((e) => e.request_id))).toEqual(new Set(["req-from-platform"]));
  });

  it("annotate() adds fields to the completion line, and results are summarised", async () => {
    await withRequestLogging("demo.annotated", async () => {
      logger.annotate({ released: 3 });
      return { ok: false as const, error: { code: "out_of_stock", message: "x" } };
    });

    expect(parsed()[0]).toMatchObject({
      released: 3,
      outcome: "error_result",
      error_code: "out_of_stock",
    });
  });

  it("logs exceptions at error level without a free-text message, reports them, and re-throws", async () => {
    await expect(
      withRequestLogging(
        "demo.failure",
        async () => {
          throw new Error("boom");
        },
        { requestId: "req-boom" },
      ),
    ).rejects.toThrow("boom");

    const [entry] = parsed();
    expect(entry).toMatchObject({
      level: "error",
      event: "demo.failure",
      request_id: "req-boom",
      outcome: "exception",
      error_name: "Error",
      error_message: "boom",
    });
    expect(Sentry.captureException).toHaveBeenCalledWith(
      expect.objectContaining({ message: "boom" }),
      expect.objectContaining({
        tags: { event: "demo.failure" },
        extra: { request_id: "req-boom" },
      }),
    );
  });

  it("redacts secrets at any depth before writing", async () => {
    logger.info("demo.sensitive", {
      password: "hunter2",
      nested: {
        access_token: "abc",
        Authorization: "Bearer x",
        safe: "ok",
        list: [{ cookie: "c" }],
      },
      mp_signature: "ts=1,v1=deadbeef",
      amount: 100,
    });

    const [entry] = parsed();
    const text = lines[0] ?? "";
    expect(entry).toMatchObject({
      password: "[redacted]",
      mp_signature: "[redacted]",
      amount: 100,
      nested: { access_token: "[redacted]", Authorization: "[redacted]", safe: "ok" },
    });
    for (const secret of ["hunter2", "Bearer x", "deadbeef"]) expect(text).not.toContain(secret);
    expect(redact({ card_number: "4111", ok: 1 })).toEqual({ card_number: "[redacted]", ok: 1 });
  });
});

describe("every Route Handler and Server Action logs", () => {
  it("health check", async () => {
    const response = await healthGet(
      new Request("http://localhost/api/health", { headers: { "x-request-id": "req-health" } }),
    );

    expect(response.status).toBe(200);
    expect(parsed()[0]).toMatchObject({
      event: "health.check",
      request_id: "req-health",
      status: 200,
    });
  });

  it("cron endpoints, including the 401 path (and never the secret)", async () => {
    const denied = await releaseCron(new Request("http://localhost/api/cron/release-reservations"));
    const allowed = await releaseCron(
      new Request("http://localhost/api/cron/release-reservations", {
        headers: { authorization: `Bearer ${process.env.CRON_SECRET}` },
      }),
    );

    expect([denied.status, allowed.status]).toEqual([401, 200]);
    const entries = parsed();
    expect(entries.map((e) => [e.event, e.status])).toEqual([
      ["cron.release_reservations", 401],
      ["cron.release_reservations", 200],
    ]);
    expect(allowed.status === 200 && entries[1]).toMatchObject({ released: 0 });
    expect(lines.join("\n")).not.toContain(process.env.CRON_SECRET ?? "never-empty");
  });

  it("the Mercado Pago webhook, without ever logging the payload", async () => {
    const response = await webhookPost(
      new Request("http://localhost/api/webhooks/mercadopago?data.id=555", {
        method: "POST",
        headers: { "x-signature": "ts=1,v1=bad", "x-request-id": "req-wh" },
        body: JSON.stringify({
          id: 1,
          type: "payment",
          data: { id: "555" },
          secretish: "do-not-log",
        }),
      }),
    );

    expect(response.status).toBe(400);
    expect(parsed()[0]).toMatchObject({
      event: "mercadopago.webhook",
      request_id: "req-wh",
      status: 400,
      rejected: "invalid_signature",
    });
    expect(lines.join("\n")).not.toContain("do-not-log");
  });

  it("admin Server Actions (via withAdmin) and storefront Server Actions", async () => {
    const { createCategory } = await import("../../src/server/catalog/mutations.ts");

    await createCategory({ name: "X", slug: "x" });
    await addToCartAction({
      itemType: "variant",
      itemId: "77777777-7777-4777-8777-777777777777",
      quantity: 1,
    });

    const entries = parsed();
    expect(entries[0]).toMatchObject({
      event: "catalog.createCategory",
      outcome: "error_result",
      error_code: "unauthorized",
    });
    expect(entries[1]).toMatchObject({ event: "cart.add", outcome: "error_result" });
    for (const entry of entries) {
      expect(typeof entry.duration_ms).toBe("number");
      expect(typeof entry.request_id).toBe("string");
    }
  });
});

describe("error tracking wiring", () => {
  // getEnv() memoises, so each case loads fresh copies of the modules under the stubbed env.
  async function load(env: Record<string, string>) {
    vi.resetModules();
    for (const [key, value] of Object.entries(env)) vi.stubEnv(key, value);
    const config = await import("../../src/sentry.server.config.ts");
    const sentry = await import("@sentry/nextjs");
    return { config, sentry };
  }

  afterEach(() => vi.unstubAllEnvs());

  it("tags every event with the build's release and collects no visitor data", async () => {
    const { config } = await load({ SENTRY_RELEASE: "abc123def" });

    const options = config.sentryOptions();

    expect(options.release).toBe("abc123def");
    expect(options.tracesSampleRate).toBe(0);
    expect(options.dataCollection).toMatchObject({
      userInfo: false,
      cookies: false,
      httpHeaders: false,
      httpBodies: [],
      urlQueryParams: false,
    });
  });

  it("falls back to the platform's commit SHA when no release is set explicitly", async () => {
    const { config } = await load({ SENTRY_RELEASE: "", VERCEL_GIT_COMMIT_SHA: "vercel-sha-1" });
    expect(config.sentryOptions().release).toBe("vercel-sha-1");
  });

  it("stays off without a DSN", async () => {
    const { config, sentry } = await load({ SENTRY_DSN: "" });

    expect(config.initSentry()).toBe(false);
    expect(sentry.init).not.toHaveBeenCalled();
  });

  it("initialises with the DSN and the release when configured", async () => {
    const { config, sentry } = await load({
      SENTRY_DSN: "https://publickey@o0.ingest.sentry.io/1",
      SENTRY_RELEASE: "release-sha",
    });

    expect(config.initSentry()).toBe(true);
    expect(sentry.init).toHaveBeenCalledWith(
      expect.objectContaining({
        dsn: "https://publickey@o0.ingest.sentry.io/1",
        release: "release-sha",
      }),
    );
  });
});
