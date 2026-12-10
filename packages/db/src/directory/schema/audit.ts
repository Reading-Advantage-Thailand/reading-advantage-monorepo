import { sql } from "drizzle-orm";
import {
  check,
  index,
  jsonb,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

/**
 * One audit event of the directory.
 *
 * The row is append-only. The role grants of track 3 give no update and no
 * delete right on this table. The event names one actor, one action, and one
 * target. A system event, such as the daily count check of SYN-7, names no
 * actor. The reason is required for a staff support view (PRV-3).
 *
 * PRV-5, PRV-8: the purge role holds DELETE on this table and nothing else on
 * it. Every other directory role holds INSERT only. The purge deletes rows
 * older than the audit retention period only. This is the shape of the SQL of
 * track 3, with example role names:
 *
 *   GRANT INSERT ON directory_audit_events TO directory_app;
 *   GRANT INSERT ON directory_audit_events TO directory_console;
 *   REVOKE ALL ON directory_audit_events FROM directory_audit_purge;
 *   GRANT DELETE ON directory_audit_events TO directory_audit_purge;
 *
 * The purge job is `audit:retention_purge`. A deleted person leaves a
 * pseudonymous id until that job removes the row (PRV-5). No row holds a name,
 * an e-mail, a username, a canonical name, a token, or a password.
 */
export const directoryAuditEvents = pgTable(
  "directory_audit_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    at: timestamp("at", { withTimezone: true }).defaultNow().notNull(),
    actorPersonId: text("actor_person_id"),
    actorStaffId: text("actor_staff_id"),
    action: text("action").notNull(),
    targetType: text("target_type").notNull(),
    targetId: text("target_id"),
    schoolId: uuid("school_id"),
    reason: text("reason"),
    metadata: jsonb("metadata")
      .$type<Record<string, unknown>>()
      .default(sql`'{}'::jsonb`)
      .notNull(),
  },
  (table) => [
    check(
      "directory_audit_events_actor_check",
      sql`${table.actorPersonId} is null or ${table.actorStaffId} is null`,
    ),
    check(
      "directory_audit_events_action_length_check",
      sql`char_length(${table.action}) between 1 and 128`,
    ),
    index("directory_audit_events_at_idx").on(table.at),
    index("directory_audit_events_school_id_idx").on(table.schoolId),
  ],
);
