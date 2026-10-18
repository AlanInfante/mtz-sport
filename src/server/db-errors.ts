type PgErrorShape = { code?: string; constraint_name?: string; cause?: PgErrorShape };

function pgError(error: unknown): PgErrorShape | undefined {
  let current = error as PgErrorShape | undefined;
  // Drizzle wraps the driver error in `cause`.
  for (let depth = 0; current && depth < 4; depth++) {
    if (current.code && /^[0-9A-Z]{5}$/.test(current.code)) return current;
    current = current.cause;
  }
  return undefined;
}

/** True when a write failed on a UNIQUE constraint (optionally a specific one). */
export function isUniqueViolation(error: unknown, constraint?: string): boolean {
  const pg = pgError(error);
  if (pg?.code !== "23505") return false;
  return constraint ? pg.constraint_name === constraint : true;
}

/** True when a write failed on a foreign-key constraint (RESTRICT deletes, bad references). */
export function isForeignKeyViolation(error: unknown): boolean {
  return pgError(error)?.code === "23503";
}

/** True when a write failed on a CHECK constraint (optionally a specific one). */
export function isCheckViolation(error: unknown, constraint?: string): boolean {
  const pg = pgError(error);
  if (pg?.code !== "23514") return false;
  return constraint ? pg.constraint_name === constraint : true;
}
