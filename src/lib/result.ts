// Typed result used by every Server Action: errors are values, never raw thrown strings.
export type AppError = { code: string; message: string };

export type Result<T = undefined> = { ok: true; data: T } | { ok: false; error: AppError };

export function ok<T>(data: T): Result<T>;
export function ok(): Result<undefined>;
export function ok<T>(data?: T): Result<T | undefined> {
  return { ok: true, data };
}

export function fail(code: string, message: string): { ok: false; error: AppError } {
  return { ok: false, error: { code, message } };
}
