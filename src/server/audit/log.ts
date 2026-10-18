import { getDb } from "@/db/client";
import { auditLog } from "@/db/schema";

export type AuditEntry = {
  actorId: string;
  action: string;
  targetType: string;
  targetId: string;
  metadata?: unknown;
};

// Anything that can run an insert: the pooled client or the transaction handle passed to
// db.transaction(), so an audit row commits (or rolls back) together with the mutation it records.
type Executor = Pick<ReturnType<typeof getDb>, "insert">;

/** Append-only record of an administrative action. Never updated or deleted. */
export async function writeAuditLog(
  entry: AuditEntry,
  executor: Executor = getDb(),
): Promise<void> {
  await executor.insert(auditLog).values({
    actorId: entry.actorId,
    action: entry.action,
    targetType: entry.targetType,
    targetId: entry.targetId,
    metadata: entry.metadata ?? null,
  });
}
