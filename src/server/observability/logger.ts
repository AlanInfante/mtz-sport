import { AsyncLocalStorage } from "node:async_hooks";
import { randomUUID } from "node:crypto";
import { reportError } from "./errors.ts";

// Structured logging: one JSON object per line (never a free-text sentence), always carrying
// `request_id` and `event`, and `duration_ms` for a finished operation. Vercel collects stdout, so
// the lines are searchable by any field. Secrets are redacted before they can be written.

type Level = "info" | "warn" | "error";
type Fields = Record<string, unknown>;

type RequestContext = { requestId: string; extra: Fields };

const storage = new AsyncLocalStorage<RequestContext>();

let sink: (line: string) => void = (line) => {
  process.stdout.write(`${line}\n`);
};

/** Test hook: capture log lines instead of writing them to stdout. */
export function setLogSink(next: ((line: string) => void) | null) {
  sink = next ?? ((line) => process.stdout.write(`${line}\n`));
}

const SENSITIVE_KEY =
  /pass(word)?|token|secret|authorization|cookie|api[-_]?key|card|signature|dsn|credential/i;
const MAX_DEPTH = 5;

/** Replaces the value of any sensitive-looking key with a marker, at any depth. */
export function redact(value: unknown, depth = 0): unknown {
  if (value === null || typeof value !== "object") return value;
  if (depth >= MAX_DEPTH) return "[truncated]";
  if (Array.isArray(value)) return value.map((item) => redact(item, depth + 1));
  if (value instanceof Date) return value.toISOString();
  const out: Fields = {};
  for (const [key, inner] of Object.entries(value)) {
    out[key] = SENSITIVE_KEY.test(key) ? "[redacted]" : redact(inner, depth + 1);
  }
  return out;
}

export function currentRequestId(): string | undefined {
  return storage.getStore()?.requestId;
}

export function newRequestId(): string {
  return randomUUID();
}

function write(level: Level, event: string, fields: Fields) {
  const context = storage.getStore();
  const line = {
    level,
    ts: new Date().toISOString(),
    event,
    request_id: context?.requestId ?? "none",
    ...(redact({ ...context?.extra, ...fields }) as Fields),
  };
  sink(JSON.stringify(line));
}

function describeError(error: unknown): Fields {
  if (error instanceof Error) return { error_name: error.name, error_message: error.message };
  return { error_message: String(error) };
}

export const logger = {
  info: (event: string, fields: Fields = {}) => write("info", event, fields),
  warn: (event: string, fields: Fields = {}) => write("warn", event, fields),
  error: (event: string, error?: unknown, fields: Fields = {}) =>
    write("error", event, { ...(error === undefined ? {} : describeError(error)), ...fields }),
  /** Adds fields to the completion log line of the request currently being handled. */
  annotate(fields: Fields) {
    const context = storage.getStore();
    if (context) Object.assign(context.extra, fields);
  },
};

function summarize(result: unknown): Fields {
  if (result instanceof Response) return { status: result.status };
  if (result && typeof result === "object" && "ok" in result) {
    const typed = result as { ok: boolean; error?: { code?: string } };
    return typed.ok
      ? { outcome: "ok" }
      : { outcome: "error_result", error_code: typed.error?.code };
  }
  return {};
}

/**
 * Runs a Server Action / Route Handler body with a request id in scope and logs exactly one line
 * when it finishes: event, request_id, duration_ms and the outcome. Thrown errors are logged at
 * error level, reported to the error tracker with the same request id, and re-thrown.
 */
export async function withRequestLogging<T>(
  event: string,
  handler: () => Promise<T>,
  options: { requestId?: string | null } = {},
): Promise<T> {
  const context: RequestContext = {
    requestId: options.requestId?.trim() || randomUUID(),
    extra: {},
  };
  const startedAt = performance.now();

  return storage.run(context, async () => {
    try {
      const result = await handler();
      logger.info(event, {
        duration_ms: Math.round(performance.now() - startedAt),
        ...summarize(result),
      });
      return result;
    } catch (error) {
      logger.error(event, error, {
        duration_ms: Math.round(performance.now() - startedAt),
        outcome: "exception",
      });
      reportError(error, { requestId: context.requestId, event });
      throw error;
    }
  });
}
