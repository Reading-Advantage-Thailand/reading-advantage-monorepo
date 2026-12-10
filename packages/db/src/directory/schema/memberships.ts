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
 * Drizzle cannot express an exclusion constraint. Three SQL rules belong to
 * the migration of track 3. The domain writer of MEM-5 and REL-6 checks the
 * same rules under the person lock.
 *
 * X1, REL-5: two live rows with equal person, school, program key and role
 * never overlap. The writer never stores a `revoked_at` later than the write
 * instant, so the rule ignores revoked rows:
 *   ALTER TABLE memberships ADD CONSTRAINT memberships_live_no_overlap
 *     EXCLUDE USING gist (
 *       person_id WITH =,
 *       school_id WITH =,
 *       COALESCE(program::text, '*') WITH =,
 *       role WITH =,
 *       daterange(starts_on, ends_on, '[]') WITH &&
 *     ) WHERE (revoked_at IS NULL);
 *
 * X2, REL-6: a live STUDENT row never overlaps a live STUDENT row of another
 * school. Equal person, different school, overlapping days. Two STUDENT rows
 * of one school pass, because the school comparison is `<>`:
 *   ALTER TABLE memberships ADD CONSTRAINT memberships_student_one_school
 *     EXCLUDE USING gist (
 *       person_id WITH =,
 *       school_id WITH <>,
 *       daterange(starts_on, ends_on, '[]') WITH &&
 *     ) WHERE (role = 'STUDENT' AND revoked_at IS NULL);
 *
 * X3, REL-6: a live STUDENT row never overlaps a live TEACHER or ADMIN row.
 * Equal person, a different value of the CASE, overlapping days. Two staff
 * rows pass, and parallel STUDENT rows of one school pass:
 *   ALTER TABLE memberships ADD CONSTRAINT memberships_student_not_staff
 *     EXCLUDE USING gist (
 *       person_id WITH =,
 *       (CASE WHEN role = 'STUDENT' THEN 1 ELSE 0 END) WITH <>,
 *       daterange(starts_on, ends_on, '[]') WITH &&
 *     ) WHERE (revoked_at IS NULL);
 *
 * All three constraints need `CREATE EXTENSION IF NOT EXISTS btree_gist` with
 * its `<>` operator. A row with a future `revoked_at` is still live under
 * ACC-7. The domain writer checks that clock case, because SQL cannot compare
 * against the clock.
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
