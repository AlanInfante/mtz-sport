import { fail, type Result } from "@/lib/result";
import { withActionLogging } from "@/server/observability/actions";
import { type AdminSession, getAdminSession } from "./session.ts";

/** Thrown by requireAdmin(); carries the same `{ ok: false, error }` shape Server Actions return. */
export class UnauthorizedError extends Error {
  readonly ok = false as const;
  readonly error = {
    code: "unauthorized",
    message: "Necesitás iniciar sesión como administrador.",
  };

  constructor() {
    super("unauthorized");
    this.name = "UnauthorizedError";
  }
}

export async function requireAdmin(): Promise<AdminSession> {
  const admin = await getAdminSession();
  if (!admin) throw new UnauthorizedError();
  return admin;
}

/**
 * Wraps an admin Server Action body: runs requireAdmin() BEFORE any work, turns the thrown
 * UnauthorizedError into the typed `{ ok: false, error: { code: 'unauthorized' } }` result, and
 * writes one structured log line (`event`, request_id, duration_ms, outcome) for the call.
 */
export async function withAdmin<T>(
  event: string,
  action: (admin: AdminSession) => Promise<Result<T>>,
): Promise<Result<T>> {
  return withActionLogging(event, async () => {
    let admin: AdminSession;
    try {
      admin = await requireAdmin();
    } catch (error) {
      if (error instanceof UnauthorizedError) return fail(error.error.code, error.error.message);
      throw error;
    }
    return action(admin);
  });
}
