import { fail, type Result } from "@/lib/result";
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
 * Wraps an admin Server Action body: runs requireAdmin() BEFORE any work and turns the thrown
 * UnauthorizedError into the typed `{ ok: false, error: { code: 'unauthorized' } }` result.
 */
export async function withAdmin<T>(
  action: (admin: AdminSession) => Promise<Result<T>>,
): Promise<Result<T>> {
  let admin: AdminSession;
  try {
    admin = await requireAdmin();
  } catch (error) {
    if (error instanceof UnauthorizedError) return fail(error.error.code, error.error.message);
    throw error;
  }
  return action(admin);
}
