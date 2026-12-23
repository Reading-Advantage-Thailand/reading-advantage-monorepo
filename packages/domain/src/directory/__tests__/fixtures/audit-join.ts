import { eq } from "drizzle-orm";
import type { PgliteDatabase } from "drizzle-orm/pglite";
import * as directorySchema from "@reading-advantage/db/directory/schema";
import { directoryAuditEvents } from "@reading-advantage/db/directory/schema";

/**
 * Rig of a real audit writer that joins the port transaction.
 *
 * The audit contract of `chooseSchool` (SEC-4, ACC-5):
 * - `deps.audit.record(event, handle)` stays the only writer of an audit row.
 * - The adapter passes the port of the open transaction as `handle`.
 * - That port has the member `appendAuditEvent(entry)`. It inserts one row into
 *   `directory_audit_events` on the same transaction, so a rollback or a commit
 *   failure removes the row.
 * - A handle with no such member cannot join. A real writer then writes outside
 *   the transaction and keeps its event whatever the outcome.
 *
 * An earlier rig counted any defined handle as joined. This rig never does: it joins
 * only when the handle holds the member, and it writes the row through the
 * member on the same PGlite transaction.
 */

/** The row that a joined writer appends on the port transaction. */
export interface AuditAppendEntry {
  action: string;
  actorPersonId: string | null;
  actorStaffId: string | null;
  targetType: string;
  targetId: string | null;
  schoolId: string | null;
  reason?: string | null;
  metadata?: Record<string, unknown>;
}

/** The member of the port handle that a joined writer calls. */
export interface AuditJoinHandle {
  appendAuditEvent(entry: AuditAppendEntry): Promise<void>;
}

/** One audit event as the tests read it. */
export interface ReadAudit {
  action: string;
  actorPersonId?: string | null;
  actorRole?: string | null;
  schoolId?: string | null;
  targetType?: string | null;
  targetId?: string | null;
}

/** The event that the adapter hands to its audit writer. */
interface AdapterAuditEvent {
  action: string;
  actorPersonId?: string | null;
  actorStaffId?: string | null;
  actorRole?: string | null;
  schoolId?: string | null;
  targetType?: string | null;
  targetId?: string | null;
}

/**
 * Tells whether a handle can write an audit row on its transaction.
 * @param handle The second argument that the adapter gave to the audit writer.
 * @returns The handle typed with its member, or null when the handle cannot join.
 */
export function joinedAuditHandle(handle: unknown): AuditJoinHandle | null {
  if (handle === null || typeof handle !== "object") return null;
  const member = (handle as { appendAuditEvent?: unknown }).appendAuditEvent;
  return typeof member === "function" ? (handle as AuditJoinHandle) : null;
}

/**
 * Maps the adapter event to the row of the member. The actor role goes into the metadata.
 * @param event The event of the adapter.
 * @returns The entry for `appendAuditEvent`.
 */
export function auditEntryOf(event: AdapterAuditEvent): AuditAppendEntry {
  return {
    action: event.action,
    actorPersonId: event.actorPersonId ?? null,
    actorStaffId: event.actorStaffId ?? null,
    targetType: event.targetType ?? "unknown",
    targetId: event.targetId ?? null,
    schoolId: event.schoolId ?? null,
    metadata: { actorRole: event.actorRole ?? null },
  };
}

/**
 * Reads the committed audit rows of one action from PGlite.
 * @param db The Drizzle handle of the PGlite instance.
 * @param action The audit action.
 * @returns The rows in the shape of `ReadAudit`.
 */
export async function committedAuditRows(
  db: PgliteDatabase<typeof directorySchema>,
  action: string,
): Promise<ReadAudit[]> {
  const rows = await db
    .select()
    .from(directoryAuditEvents)
    .where(eq(directoryAuditEvents.action, action));
  return rows.map((row) => ({
    action: row.action,
    actorPersonId: row.actorPersonId,
    actorRole: ((row.metadata ?? {}) as { actorRole?: string | null }).actorRole ?? null,
    schoolId: row.schoolId,
    targetType: row.targetType,
    targetId: row.targetId,
  }));
}
