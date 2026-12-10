import { sql } from "drizzle-orm";
import {
  check,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { directoryOutboxStateEnum, directoryProgramEnum } from "./enums.js";
import { directoryPeople } from "./people.js";
import { directorySchools } from "./schools.js";

/**
 * One local write that waits for its replay (STG-2).
 *
 * In stage S1 the directory is the commit point. Each credential change and
 * each new local row writes this row in the same transaction. The row holds
 * ids and a kind, never a hash or a password. A failed local write leaves the
 * row `pending`.
 */
export const directoryOutbox = pgTable(
  "directory_outbox",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => directorySchools.id),
    program: directoryProgramEnum("program").notNull(),
    kind: text("kind").notNull(),
    personId: text("person_id").references(() => directoryPeople.id, {
      onDelete: "cascade",
    }),
    state: directoryOutboxStateEnum("state").default("pending").notNull(),
    attempts: integer("attempts").default(0).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    doneAt: timestamp("done_at", { withTimezone: true }),
    lastErrorCode: text("last_error_code"),
  },
  (table) => [
    index("directory_outbox_school_id_idx").on(table.schoolId),
    index("directory_outbox_state_idx").on(table.state),
    index("directory_outbox_person_id_idx").on(table.personId),
    check("directory_outbox_attempts_check", sql`${table.attempts} >= 0`),
    check(
      "directory_outbox_kind_length_check",
      sql`char_length(${table.kind}) between 1 and 64`,
    ),
  ],
);
