import type { db, Tx } from "../db";
import { auditLogs } from "../db/schema";

export interface AuditEntry {
  actorId?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  details?: Record<string, unknown>;
  ip?: string;
}

type DbOrTx = typeof db | Tx;

export async function recordAudit(executor: DbOrTx, entry: AuditEntry) {
  await executor.insert(auditLogs).values({
    actorId: entry.actorId ?? null,
    action: entry.action,
    entityType: entry.entityType,
    entityId: entry.entityId ?? "",
    details: entry.details ?? {},
    ip: entry.ip ?? "",
  });
}
