import { sql } from "drizzle-orm";
import {
  check,
  date,
  index,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { directoryProgramEnum, directoryRoleEnum } from "./enums.js";
import { directoryPeople } from "./people.js";
import { directorySchools } from "./schools.js";

/**
 * One membership of one person in one school.
 *
 * The row gives one role for one program, or for all programs when the
 * program is null (MEM-2). An ended or revoked row never counts.
 *
 * ACC-7 date bounds: `ends_on` is null or on or after `starts_on`.
 *
 * Drizzle cannot express an exclusion constraint. Two SQL rules belong to the
 * migration of track 3 and the domain writer of MEM-5:
 *
 * REL-5, equal person, school, program key and role never overlap:
 *   ALTER TABLE memberships ADD CONSTRAINT memberships_live_no_overlap
 *     EXCLUDE USING gist (
 *       person_id WITH =,
 *       school_id WITH =,
 *       COALESCE(program::text, '*') WITH =,
 *       role WITH =,
 *       daterange(starts_on, ends_on, '[]') WITH &&
 *     ) WHERE (revoked_at IS NULL);
 *
 * REL-6, a person never holds a live STUDENT row in two schools:
 *   ALTER TABLE memberships ADD CONSTRAINT memberships_student_one_school
 *     EXCLUDE USING gist (
 *       person_id WITH =,
 *       daterange(starts_on, ends_on, '[]') WITH &&
 *     ) WHERE (role = 'STUDENT' AND revoked_at IS NULL);
 *
 * REL-6 also forbids a live STUDENT row beside a TEACHER or ADMIN row. A gist
 * exclusion cannot compare the role of the other row, so the domain writer
 * enforces that part under the person lock (LCK-1).
 *
 * Both constraints need `CREATE EXTENSION IF NOT EXISTS btree_gist`. A row
 * with a future `revoked_at` is still live under ACC-7; the domain writer
 * checks that case because SQL cannot compare against the clock.
 */
export const directoryMemberships = pgTable(
  "memberships",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    personId: text("person_id")
      .notNull()
      .references(() => directoryPeople.id, { onDelete: "cascade" }),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => directorySchools.id),
    program: directoryProgramEnum("program"),
    role: directoryRoleEnum("role").notNull(),
    startsOn: date("starts_on").notNull(),
    endsOn: date("ends_on"),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("directory_memberships_person_id_idx").on(table.personId),
    index("directory_memberships_school_id_idx").on(table.schoolId),
    index("directory_memberships_active_idx").on(
      table.personId,
      table.schoolId,
      table.program,
    ),
    // ACC-7: a membership ends on or after its start day.
    check(
      "directory_memberships_date_bounds_check",
      sql`${table.endsOn} is null or ${table.endsOn} >= ${table.startsOn}`,
    ),
  ],
);
